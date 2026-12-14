import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  images: { unoptimized: true },
  serverExternalPackages: ["prisma-pglite", "@electric-sql/pglite", "pglite-prisma-adapter"],
  outputFileTracingIncludes: {
    "/*": ["./prisma/migrations/**/*"],
  },
};

export default nextConfig;
