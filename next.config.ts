import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  images: { unoptimized: true },
  serverExternalPackages: ["prisma-pglite", "@electric-sql/pglite", "pglite-prisma-adapter"],
};

export default nextConfig;
