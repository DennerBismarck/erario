import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  devIndicators: false,
  async redirects() {
    return [{ source: '/contratacao/:caminho*', destination: '/apoio-a-decisao/:caminho*', permanent: false }];
  },
};

export default nextConfig;
