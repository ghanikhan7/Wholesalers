import { tmpdir } from "node:os";
import { join } from "node:path";
import { mkdir, readFile } from "node:fs/promises";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@/src/generated/prisma/client";
import { getDatabaseUrl } from "@/src/lib/database-url";
import { seedDemoData } from "@/src/lib/seed-data";

const globalForPrisma = globalThis as typeof globalThis & {
  meridianPrisma?: PrismaClient;
  meridianPrismaPromise?: Promise<PrismaClient>;
};

export function isEphemeralDemoDb() {
  return Boolean((process.env.VERCEL || process.env.NODE_ENV === "production") && !getDatabaseUrl());
}

async function createClient() {
  if (globalForPrisma.meridianPrisma) return globalForPrisma.meridianPrisma;

  let adapter;
  let needsAutoSeed = false;
  const databaseUrl = getDatabaseUrl();
  if (databaseUrl) {
    adapter = new PrismaPg({ connectionString: databaseUrl });
  } else {
    const [{ PGlite }, { PrismaPGlite }] = await Promise.all([
      import("@electric-sql/pglite"),
      import("pglite-prisma-adapter"),
    ]);
    const ephemeral = isEphemeralDemoDb();
    const dataDirectory = ephemeral ? join(tmpdir(), "meridian-data") : join(process.cwd(), ".data");
    await mkdir(dataDirectory, { recursive: true });
    const pg = new PGlite(join(dataDirectory, "postgres"));
    await pg.waitReady;
    await pg.exec('CREATE TABLE IF NOT EXISTS "_MeridianMigration" ("name" text PRIMARY KEY, "appliedAt" timestamptz NOT NULL DEFAULT now())');
    const applied = await pg.query<{ name: string }>('SELECT "name" FROM "_MeridianMigration" WHERE "name" = $1', ["20261213000000_initial"]);
    if (applied.rows.length === 0) {
      const migration = await readFile(join(process.cwd(), "prisma", "migrations", "20261213000000_initial", "migration.sql"), "utf8");
      await pg.exec(migration);
      await pg.query('INSERT INTO "_MeridianMigration" ("name") VALUES ($1)', ["20261213000000_initial"]);
      if (ephemeral) needsAutoSeed = true;
    } else if (ephemeral) {
      const existingUsers = await pg.query<{ count: string }>('SELECT COUNT(*)::text AS count FROM "User"');
      if (Number(existingUsers.rows[0]?.count ?? 0) === 0) needsAutoSeed = true;
    }
    adapter = new PrismaPGlite(pg);
  }

  const client = new PrismaClient({ adapter });
  if (needsAutoSeed) {
    await seedDemoData(client, { clearExisting: false });
  }
  globalForPrisma.meridianPrisma = client;
  return client;
}

export function getDb() {
  if (!globalForPrisma.meridianPrismaPromise) {
    globalForPrisma.meridianPrismaPromise = createClient().catch((error) => {
      globalForPrisma.meridianPrismaPromise = undefined;
      throw error;
    });
  }
  return globalForPrisma.meridianPrismaPromise;
}
