/**
 * Resolve the common database variable names used by Vercel Postgres and
 * hosted PostgreSQL providers. Prefer a direct connection for schema changes.
 */
export function getDatabaseUrl(options: { direct?: boolean } = {}) {
  const variables = options.direct
    ? ["DATABASE_URL", "POSTGRES_URL_NON_POOLING", "POSTGRES_URL", "POSTGRES_PRISMA_URL"]
    : ["DATABASE_URL", "POSTGRES_PRISMA_URL", "POSTGRES_URL", "POSTGRES_URL_NON_POOLING"];

  for (const variable of variables) {
    const value = process.env[variable]?.trim();
    if (value) return value;
  }

  return undefined;
}
