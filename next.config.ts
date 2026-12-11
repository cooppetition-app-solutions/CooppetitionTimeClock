import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // The public sales page is a static file in public/sales/.
  async rewrites() {
    return [{ source: "/sales", destination: "/sales/index.html" }];
  },
};

export default nextConfig;
