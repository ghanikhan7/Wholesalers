import { join } from "node:path";
import { mkdir, readFile } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaPGlite } from "pglite-prisma-adapter";
import { PrismaClient } from "@/src/generated/prisma/client";
import { getDatabaseUrl } from "@/src/lib/database-url";

const globalForPrisma = globalThis as typeof globalThis & {
  meridianPrisma?: PrismaClient;
  meridianPrismaPromise?: Promise<PrismaClient>;
};

async function createClient() {
  if (globalForPrisma.meridianPrisma) return globalForPrisma.meridianPrisma;

  let adapter;
  const databaseUrl = getDatabaseUrl();
  if (databaseUrl) {
    adapter = new PrismaPg({ connectionString: databaseUrl });
  } else {
    if (process.env.VERCEL || process.env.NODE_ENV === "production") {
      throw new Error(
        "A persistent PostgreSQL database is required in production. Set DATABASE_URL or a Vercel Postgres URL before deploying.",
      );
    }
    const dataDirectory = join(process.cwd(), ".data");
    await mkdir(dataDirectory, { recursive: true });
    const pg = new PGlite(join(dataDirectory, "postgres"));
    await pg.waitReady;
    await pg.exec('CREATE TABLE IF NOT EXISTS "_MeridianMigration" ("name" text PRIMARY KEY, "appliedAt" timestamptz NOT NULL DEFAULT now())');
    const applied = await pg.query<{ name: string }>('SELECT "name" FROM "_MeridianMigration" WHERE "name" = $1', ["20261213000000_initial"]);
    if (applied.rows.length === 0) {
      const migration = await readFile(join(process.cwd(), "prisma", "migrations", "20261213000000_initial", "migration.sql"), "utf8");
      await pg.exec(migration);
      await pg.query('INSERT INTO "_MeridianMigration" ("name") VALUES ($1)', ["20261213000000_initial"]);
    }
    adapter = new PrismaPGlite(pg);
  }

  const client = new PrismaClient({ adapter });
  if (process.env.NODE_ENV !== "production") globalForPrisma.meridianPrisma = client;
  return client;
}

export function getDb() {
  globalForPrisma.meridianPrismaPromise ??= createClient();
  return globalForPrisma.meridianPrismaPromise;
}
