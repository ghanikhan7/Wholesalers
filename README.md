# Meridian Trading & Distribution

A bilingual (English & Arabic RTL) B2B wholesale website with a role-aware CRM built on Next.js, Prisma, and PostgreSQL. The public storefront catalogue and internal CRM share the same database records for products, categories, website enquiries, leads, and customers.

---

## Tech Stack

- **Framework**: Next.js 15 (App Router), React 19, TypeScript 5
- **Database & ORM**: Prisma 7 with embedded PGlite (`@electric-sql/pglite` + `pglite-prisma-adapter`) for zero-config local development and `pg` (`@prisma/adapter-pg`) for hosted PostgreSQL
- **Authentication & Validation**: Database-backed `HttpOnly` cookie sessions (`meridian_session`), `bcryptjs` password hashing, and Zod request validation
- **UI & Visualization**: Tailwind CSS, Lucide React icons, Recharts (sales & pipeline charts), full English/Arabic RTL support

---

## Architecture & Project Structure

```text
app/
  page.tsx                              Public bilingual marketing site & live catalogue
  api/
    auth/{login,logout,me}/route.ts     Session authentication endpoints
    enquiries/route.ts                  Public enquiry form -> Lead + WebsiteEnquiry + Activity
    crm/[resource]/route.ts             CRM list & create API across all modules
    crm/[resource]/[id]/route.ts        CRM detail, update, status transition & archive API
  crm/
    login/page.tsx                      CRM sign-in page
    (app)/                              Protected CRM routes (dashboard, modules, print views)
      orders/[id]/print/page.tsx        Printable EN/AR sales order
      quotations/[id]/print/page.tsx    Printable EN/AR quotation
components/
  public-site.tsx                       Public storefront, search, filters, modal & enquiry form
  crm-shell.tsx                         Protected CRM layout, navigation & locale switcher
  crm-dashboard.tsx                     Live metrics, 6-month trend chart, activity & follow-ups
  crm-module.tsx                        CRUD tables, pipeline board, modals, reports & settings
  print-button.tsx                      Browser Print / Save PDF trigger
prisma/
  schema.prisma                         PostgreSQL relational schema
  migrations/                           SQL migrations
  local-migrate.ts                      Embedded PGlite migration runner
  seed.ts                               Idempotent demo accounts, catalogue & sample CRM seed
scripts/
  prepare-production-database.mjs       Production build migration & seed helper
src/lib/
  db.ts                                 Prisma client factory (PostgreSQL or local PGlite)
  database-url.ts                       Connection string resolver for PostgreSQL / Vercel Postgres
  auth.ts                               Session management & role-based access control (RBAC)
  crm-api.ts                            Route authorization & audit/activity logging helpers
  validation.ts                         Zod schemas for enquiries, leads, customers & products
  i18n.ts / crm-i18n.ts                 English & Arabic translations
```

---

## Database Schema

Defined in `prisma/schema.prisma` with the following core models:

- **Auth & Audit**: `User`, `Session`, `AuditLog`, `AppSetting`
- **Sales Pipeline**: `WebsiteEnquiry`, `Lead`, `Customer`, `Task`, `Activity`
- **Catalogue & Stock**: `Category`, `Product`, `StockMovement`
- **Commercial Transactions**: `Quotation`, `QuotationItem`, `Order`, `OrderItem`, `OrderHistory`

---

## Authentication & Role-Based Access Control (RBAC)

- **Sessions**: 32-byte random tokens stored as SHA-256 hashes in the `Session` table (14-day expiry) and issued via `HttpOnly`, `SameSite=Lax` cookies (`meridian_session`).
- **Demo Accounts**: All seeded accounts use the password **`MeridianDemo!2026`** (change before production deployment):

| Email | Role | Permissions |
| --- | --- | --- |
| `admin@meridian.test` | `SUPER_ADMIN` | Full access to all CRM modules, team management, and settings |
| `manager@meridian.test` | `SALES_MANAGER` | Dashboard, leads, customers, products, quotations, orders, inventory, tasks, reports, and read-only team |
| `sales@meridian.test` | `SALES_REPRESENTATIVE` | Dashboard, leads, customers, quotations, orders, and tasks |
| `ops@meridian.test` | `OPERATIONS_STAFF` | Dashboard, products, inventory, tasks, and read-only customers & orders |

---

## Included Workflows

- **Bilingual Public Storefront & Catalogue**: English and Arabic RTL layout, live category tabs, SKU/product search, product detail modal, and optional WhatsApp enquiry links.
- **Website Enquiry to CRM**: Public enquiries are validated with Zod, protected by a honeypot field and in-memory IP rate limiting (5 requests per 15 minutes), and atomically create a `Lead`, `WebsiteEnquiry`, and `Activity` record.
- **Live CRM Dashboard**: Date-range filtering (7 / 30 / 90 days / all time), live KPIs, 6-month sales & leads area chart, recent activity feed, and upcoming/overdue follow-up tasks.
- **Lead Pipeline & Conversion**: Table and stage-based Kanban board (`NEW` -> `CONTACTED` -> `QUALIFIED` -> `PROPOSAL_SENT` -> `NEGOTIATION` -> `WON` / `LOST`), soft-delete archiving, and one-click conversion of leads into customer accounts.
- **Quotations & Orders**: Server-side calculation from database wholesale prices, MOQ validation, and configurable VAT (`AppSetting`). Accepted quotations convert directly into sales orders.
- **Order Fulfilment & Inventory**: Enforced status transitions (`PENDING` -> `CONFIRMED` -> `PROCESSING` -> `DISPATCHED` -> `DELIVERED` or `CANCELLED`), stock availability checks and automatic stock deduction with `StockMovement` logs on dispatch, and full `OrderHistory`.
- **Printable Documents & Reports**: Bilingual print/PDF pages for quotations and sales orders, plus CRM reports (lead status mix, lead sources, total order sales) with CSV export.

---

## Run Locally

**Requirements**: Node.js 20.9+ and npm.

```powershell
npm install
Copy-Item .env.example .env.local
npm run db:setup
npm run dev
```

- **Public website**: `http://localhost:3000`
- **CRM login**: `http://localhost:3000/crm/login`

Leave `DATABASE_URL` unset in `.env.local` to use the embedded local PostgreSQL database (stored in `.data/postgres`). `npm run db:setup` generates the Prisma client, applies the local schema, and seeds the demo accounts, catalogue, and sample CRM records. Re-running setup refreshes only the known seeded records while keeping user-created data intact.

### Using an External PostgreSQL Server

Set `DATABASE_URL` in `.env.local`, then run:

```powershell
npm run db:generate
npm run db:migrate:postgres
npm run db:seed
```

---

## Environment Variables

See `.env.example`:

- `DATABASE_URL` *(optional locally, required in production)*: PostgreSQL connection string. Vercel Postgres variables (`POSTGRES_PRISMA_URL`, `POSTGRES_URL`, `POSTGRES_URL_NON_POOLING`) are also supported.
- `NEXT_PUBLIC_WHATSAPP_NUMBER` *(optional)*: International phone digits without `+` (e.g., `9665XXXXXXXX`) for WhatsApp enquiry links.
- `SESSION_COOKIE_SECURE` *(default `"true"` in production)*: Set to `"false"` only when testing a production build over local HTTP.

---

## Vercel Deployment

- **Zero-config demo mode**: Without `DATABASE_URL`, Vercel deployments automatically run an auto-seeded ephemeral PGlite database in `/tmp` with signed JWT session cookies (`jose`), so the public site and CRM work immediately out of the box (data resets on serverless cold starts).
- **Persistent production mode**: Attach a PostgreSQL provider and configure `DATABASE_URL` (or Vercel Postgres variables `POSTGRES_PRISMA_URL`, `POSTGRES_URL`, `POSTGRES_URL_NON_POOLING`). During `npm run build`, `scripts/prepare-production-database.mjs` automatically applies pending Prisma migrations and runs the idempotent demo seed, and sessions switch to database-backed storage.

---

## Useful Commands

```powershell
npm run dev                 # Generate Prisma client and start Next.js dev server
npm run build               # Generate Prisma client, migrate/seed production DB, and build
npm run start               # Start production server
npm run typecheck           # Run TypeScript type checking
npm run db:setup            # Generate client, migrate embedded PGlite DB, and seed demo data
npm run db:seed             # Refresh seeded demo accounts and sample records
```
