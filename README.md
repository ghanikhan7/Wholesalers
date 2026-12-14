# Meridian Trading & Distribution

A responsive English and Arabic wholesale website with a role-aware CRM. The public catalogue and the CRM use the same product, lead and customer records. The app is configured for a quick local demo and can also connect to PostgreSQL.

## Run locally

Requirements: Node.js 20.9 or newer and npm.

```powershell
npm install
Copy-Item .env.example .env.local
npm run db:setup
npm run dev
```

Open `http://localhost:3000` for the public site and `http://localhost:3000/crm/login` for the CRM. Leave `DATABASE_URL` unset for the local embedded PostgreSQL database; it stores its data under `.data/postgres` in this project folder. `npm run db:setup` generates the Prisma client, applies the local schema and adds demo sign-ins, categories, sample catalogue products and clearly marked sample CRM records. The dashboard calculates its metrics from those database records. Running setup again refreshes only the known seeded examples and keeps user-created records.

To use a PostgreSQL server, set `DATABASE_URL` in `.env.local`, then run:

```powershell
npm run db:generate
npm run db:migrate:postgres
npm run db:seed
```

## Vercel deployment

The production app requires a persistent PostgreSQL database; Vercel's serverless filesystem cannot store the local `.data` database. Attach a PostgreSQL provider to the Vercel project and set `DATABASE_URL` for Production (and Preview if needed). The URL must allow schema migrations during the build. Vercel Postgres connection variables (`POSTGRES_PRISMA_URL`, `POSTGRES_URL`, and `POSTGRES_URL_NON_POOLING`) are also recognized; the non-pooling URL is preferred for migrations. On each build, the app applies pending migrations and inserts/refreshes the documented demo records. Without a database URL the build warns and skips setup, and database-backed routes cannot run.

Local development uses PGlite, an embedded PostgreSQL engine. The PostgreSQL adapter is used when `DATABASE_URL` is set. Product images are stored locally in `public/images`; see [image credits](public/image-credits.md).

## Demo sign-ins

All sample accounts use `MeridianDemo!2026`:

| Email | Role | Access |
| --- | --- | --- |
| `admin@meridian.test` | Super admin | All CRM modules |
| `manager@meridian.test` | Sales manager | Sales and reports |
| `sales@meridian.test` | Sales representative | Leads, customers, quotations, orders and tasks |
| `ops@meridian.test` | Operations staff | Read-only customers and orders; product and task updates |

These accounts and catalogue records are for the demo. Replace sample credentials before deployment. Set `NEXT_PUBLIC_WHATSAPP_NUMBER` to the intended international phone digits so the WhatsApp link reaches the business.

The dashboard uses live database queries over the sample records. Submitting the public enquiry form adds a new lead and activity record to the same database.

## Included workflows

- Bilingual marketing site with Arabic RTL layout, catalogue search and category filters, product details, responsive navigation and an enquiry form.
- Website enquiries create CRM leads and activity records. The form includes server validation, a honeypot field and an in-memory rate limit.
- CRM sign-in with hashed passwords, database-backed sessions, `HttpOnly` cookies and role checks on server routes.
- Lead pipeline, follow-up assignments, customers, products and tasks, quotations, orders and database-backed reports.
- Quotations calculate totals from database product prices, minimum order quantities and the editable VAT setting. Accepted quotations can be converted into orders.
- Order dispatch checks product stock and records status history.
- Printable quotation and sales-order pages include an Arabic print layout and a browser Print / Save PDF action.
- Seeded records are visibly marked as sample data in the CRM.

## Project map

```text
app/                  Next.js pages and API routes
components/           Public site, CRM, dashboard and print UI
prisma/               Relational schema, migration and sample seed
public/images/         Local website photography
src/lib/               Database, auth, validation and locale helpers
```

Useful commands:

```powershell
npm run dev
npm run build
npm run typecheck
npm run db:setup
npm run db:seed
```

The local database and generated Prisma client are ignored by Git. Keep `DATABASE_URL` unset to return to the embedded local demo database.
