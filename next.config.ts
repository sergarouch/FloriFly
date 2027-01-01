import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  serverExternalPackages: ["manifold-3d", "@electric-sql/pglite", "pg", "occt-import-js"],
  async redirects() {
    return [{ source: "/contact", destination: "/", permanent: true }];
  },
};

export default nextConfig;
