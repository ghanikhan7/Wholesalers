import { spawnSync } from "node:child_process";

const connectionVariables = [
  "DATABASE_URL",
  "POSTGRES_URL_NON_POOLING",
  "POSTGRES_URL",
  "POSTGRES_PRISMA_URL",
];

if (!connectionVariables.some((name) => process.env[name]?.trim())) {
  console.warn(
    "No production PostgreSQL URL is configured. Skipping migration and seed; configure DATABASE_URL (or a Vercel Postgres URL) before using the deployed CRM.",
  );
  process.exit(0);
}

function run(args) {
  const result = spawnSync(process.execPath, ["node_modules/prisma/build/index.js", ...args], {
    stdio: "inherit",
    env: process.env,
  });
  if (result.error) throw result.error;
  if (result.status !== 0) process.exit(result.status ?? 1);
}

run(["migrate", "deploy"]);

// Seed is idempotent for the bundled demo records; user-created records remain intact.
const seed = spawnSync(process.execPath, ["node_modules/tsx/dist/cli.mjs", "prisma/seed.ts"], {
  stdio: "inherit",
  env: process.env,
});
if (seed.error) throw seed.error;
if (seed.status !== 0) process.exit(seed.status ?? 1);
