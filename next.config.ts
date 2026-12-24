import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  serverExternalPackages: ["manifold-3d", "@electric-sql/pglite", "pg"],
};

export default nextConfig;
