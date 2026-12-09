import { Prisma } from '@prisma/client';
import referencia from '../prisma/referencia/subfuncoes.json';
import { classificar, NOME_GRUPO } from '../src/lib/classificacao';
import { prisma } from '../src/lib/db';
import { credorDaPlanilha, parseData } from '../src/lib/importacao';
import { MUNICIPIO } from '../src/lib/municipio';
import { FONTE_PORTAL, PORTAL_CAICO } from '../src/lib/fontes';

const API = 'https://transparencia.e-publica.net/epublica-portal/rest/caico/api/v1';
const ORGAOS = [
  { portal: 2, id: 355, nome: 'Prefeitura Municipal de Caicó' },
  { portal: 3, id: 697, nome: 'Fundo Municipal de Saúde de Caicó' },
  { portal: 4, id: 1030, nome: 'Fundo Municipal de Assistência Social de Caicó' },
];
const ANO_INICIAL = 2024;

type Classificacao = { codigo: number; denominacao: string };
type Registro = {
  empenho?: { emissao: string; numero: number; objetoResumido: string | null; especie: string | null; licitacao: string | null } | null;
  despesa: { funcao?: Classificacao; subfuncao?: Classificacao; programa?: Classificacao; acao?: Classificacao } | null;
  naturezaDespesa: { grupo: Classificacao; elemento: Classificacao } | null;
  unidadeOrcamentaria: Classificacao & { unidadeGestora: Classificacao };
  fornecedor?: { pessoa?: { cpfCnpj: string | null; nome: string | null } } | null;
  listMovimentos: { tipoMovimento: string; valorMovimento: number }[];
};

type Unidade = Prisma.UnidadeOrcamentariaCreateManyInput;
type Credor = Prisma.CredorCreateManyInput;
type Empenho = Omit<Prisma.EmpenhoCreateManyInput, 'unidadeId' | 'credorId'> & {
  unidade: Unidade;
  credor: Credor;
};

async function baixar(recurso: 'despesa' | 'despesaOrcamentaria', unidade: number, ano: number, ate: number) {
  const url = new URL(`${API}/${recurso}`);
  url.search = new URLSearchParams({
    periodo_inicial: `01/${ano}`,
    periodo_final: `${String(ate).padStart(2, '0')}/${ano}`,
    codigo_unidade: String(unidade),
  }).toString();
  const resposta = await fetch(url, { signal: AbortSignal.timeout(90_000) });
  if (!resposta.ok) throw new Error(`Portal de Caicó: HTTP ${resposta.status} em ${recurso}, unidade ${unidade}, ${ano}.`);
  const dados = await resposta.json() as { totalRegistros: number; registros: { registro: Registro }[] };
  if (!Array.isArray(dados.registros) || dados.totalRegistros !== dados.registros.length) {
    throw new Error(`Resposta incompleta do Portal de Caicó em ${recurso}, unidade ${unidade}, ${ano}.`);
  }
  return dados.registros.map(({ registro }) => registro);
}

function valores(registro: Registro) {
  const totais = { dotacao: 0, empenhado: 0, liquidado: 0, pago: 0 };
  for (const mov of registro.listMovimentos) {
    const valor = Math.round(mov.valorMovimento * 100);
    switch (mov.tipoMovimento.toLowerCase()) {
      case 'fixação de despesa':
      case 'suplementação de despesa': totais.dotacao += valor; break;
      case 'redução de despesa': totais.dotacao -= valor; break;
      case 'emissão de empenho':
      case 'reforço de empenho': totais.empenhado += valor; break;
      case 'anulação de empenho': totais.empenhado -= valor; break;
      case 'liquidação de empenho': totais.liquidado += valor; break;
      case 'estorno de liquidação de empenho': totais.liquidado -= valor; break;
      case 'pagamento de empenho': totais.pago += valor; break;
      case 'estorno de pagamento de empenho': totais.pago -= valor; break;
    }
  }
  return totais;
}

function empenhos(registros: Registro[], orgao: typeof ORGAOS[number], ano: number): Empenho[] {
  const linhas: Empenho[] = [];
  for (const registro of registros) {
    const e = registro.empenho;
    if (!e?.emissao?.startsWith(`${ano}-`)) continue;
    const data = parseData(e.emissao);
    const uo = registro.unidadeOrcamentaria;
    if (!data || uo.unidadeGestora.codigo !== orgao.portal) throw new Error(`Registro inválido no Portal de Caicó, unidade ${orgao.portal}, ${ano}.`);
    const pessoa = registro.fornecedor?.pessoa;
    const documento = credorDaPlanilha(pessoa?.cpfCnpj);
    const objeto = e.objetoResumido?.trim() ?? '';
    const natureza = registro.naturezaDespesa?.grupo.codigo;
    const classificacao = natureza === 1 ? { grupo: 'pessoal', categoria: NOME_GRUPO.pessoal }
      : natureza === 2 || natureza === 6 ? { grupo: 'divida_outros', categoria: NOME_GRUPO.divida_outros }
      : classificar(objeto);
    const especie = /^(global|estimativa)$/i.test(e.especie ?? '') ? `Empenho ${e.especie?.toLowerCase()}. ` : '';
    const programa = registro.despesa?.programa?.codigo;
    const acao = registro.despesa?.acao?.codigo;
    const saldo = valores(registro);
    linhas.push({
      jurisdicionadoId: orgao.id,
      numero: String(e.numero),
      data: new Date(`${data}T00:00:00Z`),
      ano,
      mes: data.slice(0, 7),
      valor: saldo.empenhado / 100,
      valorLiquidado: saldo.liquidado / 100,
      valorPago: saldo.pago / 100,
      processo: e.licitacao,
      justificativa: documento.tipo === 'PJ' ? especie + objeto : '',
      programatica: programa != null && acao != null ? `${programa}.${acao}` : null,
      ...classificacao,
      subfuncaoCodigo: String(registro.despesa?.subfuncao?.codigo ?? 0).padStart(3, '0'),
      fonte: FONTE_PORTAL,
      unidade: { jurisdicionadoId: orgao.id, codigo: String(uo.codigo).padStart(5, '0'), nome: uo.denominacao.trim(), nomeInferido: false },
      credor: {
        ...documento,
        ...(documento.tipo === 'PJ' && pessoa?.nome ? { nome: pessoa.nome.trim(), nomeFonte: PORTAL_CAICO } : {}),
      },
    });
  }
  if (linhas.length === 0) throw new Error(`O Portal de Caicó não retornou empenhos da unidade ${orgao.portal} em ${ano}.`);
  return linhas;
}

function balanco(registros: Registro[], ano: number): Prisma.DotacaoCreateManyInput[] {
  const grupos = new Map<string, ReturnType<typeof valores>>();
  for (const registro of registros) {
    const grupo = registro.naturezaDespesa?.grupo.denominacao;
    if (!grupo) continue;
    const saldo = valores(registro);
    const total = grupos.get(grupo) ?? { dotacao: 0, empenhado: 0, liquidado: 0, pago: 0 };
    total.dotacao += saldo.dotacao;
    total.empenhado += saldo.empenhado;
    total.liquidado += saldo.liquidado;
    total.pago += saldo.pago;
    grupos.set(grupo, total);
  }
  return Array.from(grupos, ([grupo, valor]) => ({
    jurisdicionadoId: MUNICIPIO.prefeitura,
    ano,
    bimestre: 6,
    grupo,
    elemento: grupo,
    dotacaoAtualizada: valor.dotacao / 100,
    empenhadoAte: valor.empenhado / 100,
    liquidadoAte: valor.liquidado / 100,
    pagoAte: valor.pago / 100,
  }));
}

async function carregar() {
  if (MUNICIPIO.codigoIbge !== 2402006) throw new Error('A carga do portal é exclusiva de Caicó/RN.');
  const outroMunicipio = await prisma.jurisdicionado.findFirst({ where: { municipio: { not: MUNICIPIO.nome } }, select: { id: true } });
  if (outroMunicipio) throw new Error('Use um banco de dados dedicado a Caicó para executar esta carga.');
  const hoje = new Date();
  const fim = new Date(hoje.getFullYear(), hoje.getMonth(), 0);
  const ultimoAno = fim.getFullYear();
  const linhas: Empenho[] = [];
  for (let ano = ANO_INICIAL; ano <= ultimoAno; ano++) {
    const mes = ano === ultimoAno ? fim.getMonth() + 1 : 12;
    for (const orgao of ORGAOS) {
      const dados = await baixar('despesa', orgao.portal, ano, mes);
      const registros = empenhos(dados, orgao, ano);
      linhas.push(...registros);
      console.log(`${orgao.nome} / ${ano}: ${registros.length} empenhos`);
    }
  }
  const anoBalanco = ultimoAno - 1;
  const dotacoes = balanco(await baixar('despesaOrcamentaria', 2, anoBalanco, 12), anoBalanco);
  const chaveUnidade = (u: Unidade) => `${u.jurisdicionadoId}/${u.codigo}`;
  const unidades = new Map(linhas.map(({ unidade }) => [chaveUnidade(unidade), unidade]));
  const credores = new Map(linhas.map(({ credor }) => [credor.chave, credor]));
  const chaves = new Set(linhas.map((e) => `${e.jurisdicionadoId}/${e.numero}/${e.data}`));
  if (chaves.size !== linhas.length) throw new Error('O Portal de Caicó retornou empenhos com o mesmo órgão, número e data.');

  return prisma.$transaction(async (tx) => {
    const orgaos = ORGAOS.map((o) => o.id);
    const conflito = await tx.empenho.findFirst({ where: { fonte: 'tce', jurisdicionadoId: { in: orgaos }, ano: { gte: ANO_INICIAL } }, select: { id: true } });
    if (conflito) throw new Error('Já existem empenhos do TCE-RN nesse período. Use um banco separado para a carga do portal.');
    for (const orgao of ORGAOS) {
      await tx.jurisdicionado.upsert({
        where: { id: orgao.id },
        update: {},
        create: { id: orgao.id, codigo: String(orgao.id), nome: orgao.nome, municipio: MUNICIPIO.nome },
      });
    }
    const subfuncoes = new Map(referencia.subfuncoes.map((s) => [s.codigo, s]));
    for (const { subfuncaoCodigo: codigo } of linhas) {
      if (!subfuncoes.has(codigo)) subfuncoes.set(codigo, { codigo, nome: 'Não informada', funcao: '00', funcaoNome: 'Não informada' });
    }
    await tx.subfuncao.createMany({ data: [...subfuncoes.values()], skipDuplicates: true });
    await tx.credor.createMany({ data: [...credores.values()], skipDuplicates: true });
    for (const unidade of unidades.values()) {
      const { jurisdicionadoId, codigo, nome } = unidade;
      await tx.unidadeOrcamentaria.upsert({
        where: { jurisdicionadoId_codigo: { jurisdicionadoId, codigo } },
        create: unidade,
        update: { nome, nomeInferido: false },
      });
    }
    const idsUnidades = new Map((await tx.unidadeOrcamentaria.findMany({ where: { jurisdicionadoId: { in: orgaos } } })).map((u) => [chaveUnidade(u), u.id]));
    const idsCredores = new Map((await tx.credor.findMany({ select: { chave: true, id: true } })).map((c) => [c.chave, c.id]));
    await tx.empenho.deleteMany({ where: { fonte: FONTE_PORTAL, jurisdicionadoId: { in: orgaos }, ano: { gte: ANO_INICIAL } } });
    let total = 0;
    for (let i = 0; i < linhas.length; i += 1000) {
      const data = linhas.slice(i, i + 1000).map(({ unidade, credor, ...linha }) => ({
        ...linha,
        unidadeId: idsUnidades.get(chaveUnidade(unidade))!,
        credorId: idsCredores.get(credor.chave)!,
      }));
      total += (await tx.empenho.createMany({ data, skipDuplicates: true })).count;
    }
    if (dotacoes.length) {
      await tx.dotacao.deleteMany({ where: { jurisdicionadoId: MUNICIPIO.prefeitura, ano: anoBalanco } });
      await tx.dotacao.createMany({ data: dotacoes });
    }
    return total;
  }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable, timeout: 120_000 });
}

async function main() {
  const carga = await prisma.carga.create({ data: { status: 'executando' } });
  try {
    const total = await carregar();
    const resumo = `${total.toLocaleString('pt-BR')} empenhos do ${PORTAL_CAICO}`;
    await prisma.carga.update({ where: { id: carga.id }, data: { status: 'concluida', fim: new Date(), resumo } });
    console.log(resumo);
  } catch (erro) {
    await prisma.carga.update({ where: { id: carga.id }, data: { status: 'erro', fim: new Date(), resumo: (erro as Error).message.slice(0, 300) } });
    throw erro;
  }
}

main().catch((erro) => { console.error(erro); process.exitCode = 1; }).finally(() => prisma.$disconnect());
