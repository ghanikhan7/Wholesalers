import { getDb } from "../src/lib/db";

async function main() {
  if (process.env.DATABASE_URL) {
    throw new Error("Local migrations use the embedded PostgreSQL database. For PostgreSQL, run `npm run db:migrate:postgres`.");
  }
  const prisma = await getDb();
  await prisma.$queryRaw`SELECT 1`;
  await prisma.$disconnect();
  console.log("Embedded PostgreSQL schema is up to date.");
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
