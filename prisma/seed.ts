import "dotenv/config";
import { getDb } from "../src/lib/db";
import { DEMO_PASSWORD, seedDemoData } from "../src/lib/seed-data";

async function main() {
  const prisma = await getDb();
  await seedDemoData(prisma, { clearExisting: true });
  console.log(`Seeded demo accounts, catalogue and sample CRM records. Demo password: ${DEMO_PASSWORD}`);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
