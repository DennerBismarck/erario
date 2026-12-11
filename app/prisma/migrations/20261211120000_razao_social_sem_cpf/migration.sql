-- O Portal da Transparência publica a razão social do microempreendedor individual com o CPF do titular no fim.
-- As cargas novas já descartam o número; aqui saem os que foram gravados antes.
UPDATE "Credor"
SET "nome" = NULLIF(btrim(regexp_replace("nome", '[\s-]*\m\d{3}\.?\d{3}\.?\d{3}-?\d{2}\M', '', 'g')), '')
WHERE "nome" ~ '\m\d{3}\.?\d{3}\.?\d{3}-?\d{2}\M';
