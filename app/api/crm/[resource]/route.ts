import { randomInt } from "node:crypto";
import { NextResponse } from "next/server";
import { authorize, audit, errorResponse, getError } from "@/src/lib/crm-api";
import { leadSchema, customerSchema, productSchema } from "@/src/lib/validation";

type Context = { params: Promise<{ resource: string }> };

async function dashboard(prisma: Awaited<ReturnType<typeof import("@/src/lib/db").getDb>>, from?: Date, to?: Date) {
  const createdAt = from || to ? { ...(from ? { gte: from } : {}), ...(to ? { lte: to } : {}) } : undefined;
  const leadWhere = { deletedAt: null, ...(createdAt ? { createdAt } : {}) };
  const [totalLeads, newLeads, qualifiedLeads, wonLeads, customers, pendingQuotes, confirmedOrders, sales, activities, tasks] = await Promise.all([
    prisma.lead.count({ where: leadWhere }),
    prisma.lead.count({ where: { ...leadWhere, status: "NEW" } }),
    prisma.lead.count({ where: { ...leadWhere, status: { in: ["QUALIFIED", "PROPOSAL_SENT", "NEGOTIATION"] } } }),
    prisma.lead.count({ where: { ...leadWhere, status: "WON" } }),
    prisma.customer.count({ where: createdAt ? { createdAt } : undefined }),
    prisma.quotation.count({ where: { ...(createdAt ? { createdAt } : {}), status: { in: ["DRAFT", "SENT"] } } }),
    prisma.order.count({ where: { ...(createdAt ? { createdAt } : {}), status: { in: ["CONFIRMED", "PROCESSING", "DISPATCHED", "DELIVERED"] } } }),
    prisma.order.aggregate({ where: { ...(createdAt ? { createdAt } : {}), status: { not: "CANCELLED" } }, _sum: { total: true } }),
    prisma.activity.findMany({ take: 7, orderBy: { createdAt: "desc" }, include: { user: { select: { name: true } }, customer: { select: { companyName: true } } } }),
    prisma.task.findMany({ where: { status: { not: "DONE" } }, take: 7, orderBy: { dueAt: "asc" }, include: { assignedTo: { select: { name: true } }, customer: { select: { companyName: true } } } }),
  ]);
  const months = Array.from({ length: 6 }, (_, index) => {
    const date = new Date();
    date.setMonth(date.getMonth() - (5 - index), 1);
    date.setHours(0, 0, 0, 0);
    const next = new Date(date);
    next.setMonth(next.getMonth() + 1);
    return { start: date, next, label: date.toLocaleDateString("en", { month: "short" }) };
  });
  const chart = await Promise.all(months.map(async (month) => {
    const [orderTotal, leadCount] = await Promise.all([
      prisma.order.aggregate({ where: { createdAt: { gte: month.start, lt: month.next }, status: { not: "CANCELLED" } }, _sum: { total: true } }),
      prisma.lead.count({ where: { createdAt: { gte: month.start, lt: month.next }, deletedAt: null } }),
    ]);
    return { month: month.label, sales: Number(orderTotal._sum.total ?? 0), leads: leadCount };
  }));
  return {
    metrics: {
      totalLeads, newLeads, qualifiedLeads, activeCustomers: customers, pendingQuotes, confirmedOrders,
      totalSales: Number(sales._sum.total ?? 0), conversionRate: totalLeads ? Math.round((wonLeads / totalLeads) * 1000) / 10 : 0,
    },
    chart,
    activities,
    tasks,
  };
}

export async function GET(request: Request, context: Context) {
  const { resource } = await context.params;
  const permission = resource === "dashboard" ? "dashboard" : resource === "categories" ? "products" : resource;
  const auth = await authorize(permission);
  if (auth.response) return auth.response;
  const prisma = auth.prisma!;
  try {
    const url = new URL(request.url);
    const search = url.searchParams.get("search")?.trim();
    const status = url.searchParams.get("status") ?? undefined;
    const from = url.searchParams.get("from") ? new Date(url.searchParams.get("from")!) : undefined;
    const to = url.searchParams.get("to") ? new Date(url.searchParams.get("to")!) : undefined;
    switch (resource) {
      case "dashboard": return NextResponse.json(await dashboard(prisma, from, to));
      case "leads": return NextResponse.json(await prisma.lead.findMany({ where: { deletedAt: null, ...(search ? { OR: [{ companyName: { contains: search, mode: "insensitive" } }, { contactName: { contains: search, mode: "insensitive" } }, { email: { contains: search, mode: "insensitive" } }] } : {}), ...(status ? { status: status as never } : {}), ...(url.searchParams.get("source") ? { source: url.searchParams.get("source")! } : {}), ...(url.searchParams.get("priority") ? { priority: url.searchParams.get("priority") as never } : {}) }, orderBy: { updatedAt: "desc" }, take: 200, include: { assignedTo: { select: { id: true, name: true } }, customer: { select: { id: true, companyName: true } } } }));
      case "customers": return NextResponse.json(await prisma.customer.findMany({ where: search ? { OR: [{ companyName: { contains: search, mode: "insensitive" } }, { contactName: { contains: search, mode: "insensitive" } }, { email: { contains: search, mode: "insensitive" } }] } : {}, orderBy: { updatedAt: "desc" }, take: 200, include: { _count: { select: { leads: true, quotations: true, orders: true } } } }));
      case "products": return NextResponse.json(await prisma.product.findMany({ where: { ...(search ? { OR: [{ name: { contains: search, mode: "insensitive" } }, { sku: { contains: search, mode: "insensitive" } }] } : {}), ...(url.searchParams.get("category") ? { categoryId: url.searchParams.get("category")! } : {}) }, orderBy: { name: "asc" }, take: 300, include: { category: true } }));
      case "categories": return NextResponse.json(await prisma.category.findMany({ orderBy: { sortOrder: "asc" }, include: { _count: { select: { products: true } } } }));
      case "quotations": return NextResponse.json(await prisma.quotation.findMany({ where: { ...(status ? { status: status as never } : {}), ...(search ? { OR: [{ reference: { contains: search, mode: "insensitive" } }, { customer: { companyName: { contains: search, mode: "insensitive" } } }] } : {}) }, orderBy: { createdAt: "desc" }, take: 200, include: { customer: { select: { id: true, companyName: true, contactName: true, email: true, address: true } }, items: true, order: { select: { id: true, reference: true } } } }));
      case "orders": return NextResponse.json(await prisma.order.findMany({ where: { ...(status ? { status: status as never } : {}), ...(search ? { OR: [{ reference: { contains: search, mode: "insensitive" } }, { customer: { companyName: { contains: search, mode: "insensitive" } } }] } : {}) }, orderBy: { createdAt: "desc" }, take: 200, include: { customer: { select: { id: true, companyName: true, contactName: true, email: true, address: true } }, items: true, history: { orderBy: { createdAt: "desc" } }, quotation: { select: { reference: true } } } }));
      case "inventory": return NextResponse.json(await prisma.product.findMany({ orderBy: { name: "asc" }, include: { category: true, stockMovements: { orderBy: { createdAt: "desc" }, take: 4 } } }));
      case "tasks": return NextResponse.json(await prisma.task.findMany({ where: { ...(status ? { status: status as never } : {}), ...(search ? { title: { contains: search, mode: "insensitive" } } : {}) }, orderBy: [{ status: "asc" }, { dueAt: "asc" }], take: 200, include: { assignedTo: { select: { id: true, name: true } }, customer: { select: { id: true, companyName: true } } } }));
      case "reports": {
        const [leadStatuses, sources, orders] = await Promise.all([
          prisma.lead.groupBy({ by: ["status"], where: { deletedAt: null }, _count: true }),
          prisma.lead.groupBy({ by: ["source"], where: { deletedAt: null }, _count: true }),
          prisma.order.findMany({ where: { status: { not: "CANCELLED" } }, select: { createdAt: true, total: true, status: true } }),
        ]);
        return NextResponse.json({ leadStatuses, sources, orderCount: orders.length, sales: orders.reduce((sum, order) => sum + Number(order.total), 0) });
      }
      case "team": return NextResponse.json(await prisma.user.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true, email: true, role: true, active: true, createdAt: true, _count: { select: { leads: true, tasks: true } } } }));
      case "settings": {
        const [settings, categories] = await Promise.all([prisma.appSetting.findMany(), prisma.category.findMany({ orderBy: { sortOrder: "asc" } })]);
        return NextResponse.json({ settings: Object.fromEntries(settings.map((item) => [item.key, item.value])), categories });
      }
      default: return errorResponse("Unknown CRM module.", 404);
    }
  } catch (error) {
    return errorResponse(getError(error), 500);
  }
}

async function createQuotation(prisma: NonNullable<Awaited<ReturnType<typeof import("@/src/lib/db").getDb>>>, body: Record<string, unknown>) {
  const items = Array.isArray(body.items) ? body.items : [];
  if (!body.customerId || items.length < 1 || items.length > 30) throw new Error("Choose a customer and at least one product.");
  const customer = await prisma.customer.findUnique({ where: { id: String(body.customerId) } });
  if (!customer) throw new Error("Customer was not found.");
  const productIds = items.map((item) => String((item as { productId?: unknown }).productId ?? ""));
  const products = await prisma.product.findMany({ where: { id: { in: productIds }, active: true } });
  if (products.length !== new Set(productIds).size) throw new Error("One or more products are unavailable.");
  const quoteItems = items.map((item) => {
    const row = item as { productId?: unknown; quantity?: unknown };
    const product = products.find((candidate) => candidate.id === String(row.productId));
    const quantity = Number(row.quantity);
    if (!product || !Number.isInteger(quantity) || quantity < product.moq || quantity > 100000) throw new Error(`Quantity must be at least the minimum for ${product?.name ?? "the selected product"}.`);
    const unitPrice = Number(product.wholesalePrice);
    return { productId: product.id, name: product.name, sku: product.sku, quantity, unitPrice: unitPrice.toFixed(2), lineTotal: (unitPrice * quantity).toFixed(2) };
  });
  const subtotal = quoteItems.reduce((sum, item) => sum + Number(item.lineTotal), 0);
  const discount = Math.max(0, Number(body.discount ?? 0));
  if (!Number.isFinite(discount) || discount > subtotal) throw new Error("Discount must be between zero and the subtotal.");
  const [setting, currencySetting] = await Promise.all([
    prisma.appSetting.findUnique({ where: { key: "taxRate" } }),
    prisma.appSetting.findUnique({ where: { key: "currency" } }),
  ]);
  const taxRate = Number(setting?.value ?? 0);
  const taxAmount = ((subtotal - discount) * taxRate) / 100;
  const reference = `QT-${new Date().getFullYear()}-${String(randomInt(1, 999999)).padStart(6, "0")}`;
  const expiry = body.expiresAt ? new Date(String(body.expiresAt)) : new Date(Date.now() + 14 * 86400000);
  return prisma.quotation.create({ data: { reference, customerId: customer.id, status: "DRAFT", currency: currencySetting?.value ?? "SAR", subtotal: subtotal.toFixed(2), discount: discount.toFixed(2), taxRate: taxRate.toFixed(2), taxAmount: taxAmount.toFixed(2), total: (subtotal - discount + taxAmount).toFixed(2), expiresAt: expiry, notes: typeof body.notes === "string" ? body.notes.slice(0, 2000) : null, items: { create: quoteItems } }, include: { customer: true, items: true } });
}

async function createOrder(prisma: NonNullable<Awaited<ReturnType<typeof import("@/src/lib/db").getDb>>>, body: Record<string, unknown>) {
  if (body.quotationId) {
    const quote = await prisma.quotation.findUnique({ where: { id: String(body.quotationId) }, include: { items: true, order: true } });
    if (!quote || quote.status !== "ACCEPTED") throw new Error("Only accepted quotations can be converted to an order.");
    if (quote.order) throw new Error("This quotation already has an order.");
    const reference = `SO-${new Date().getFullYear()}-${String(randomInt(1, 999999)).padStart(6, "0")}`;
    const order = await prisma.order.create({ data: { reference, customerId: quote.customerId, quotationId: quote.id, status: "PENDING", currency: quote.currency, subtotal: quote.subtotal, total: quote.total, items: { create: quote.items.map((item) => ({ productId: item.productId, name: item.name, sku: item.sku, quantity: item.quantity, unitPrice: item.unitPrice, lineTotal: item.lineTotal })) }, history: { create: { status: "PENDING", note: `Converted from ${quote.reference}` } } }, include: { customer: true, items: true } });
    return order;
  }
  const items = Array.isArray(body.items) ? body.items : [];
  if (!body.customerId || items.length < 1 || items.length > 30) throw new Error("Choose a customer and at least one product.");
  const products = await prisma.product.findMany({ where: { id: { in: items.map((item) => String((item as { productId?: unknown }).productId ?? "")), }, active: true } });
  const orderItems = items.map((item) => {
    const row = item as { productId?: unknown; quantity?: unknown };
    const product = products.find((candidate) => candidate.id === String(row.productId));
    const quantity = Number(row.quantity);
    if (!product || !Number.isInteger(quantity) || quantity < product.moq) throw new Error("Check product availability and minimum quantities.");
    const unitPrice = Number(product.wholesalePrice);
    return { productId: product.id, name: product.name, sku: product.sku, quantity, unitPrice: unitPrice.toFixed(2), lineTotal: (unitPrice * quantity).toFixed(2) };
  });
  const subtotal = orderItems.reduce((sum, item) => sum + Number(item.lineTotal), 0);
  const reference = `SO-${new Date().getFullYear()}-${String(randomInt(1, 999999)).padStart(6, "0")}`;
  return prisma.order.create({ data: { reference, customerId: String(body.customerId), status: "PENDING", currency: "SAR", subtotal: subtotal.toFixed(2), total: subtotal.toFixed(2), items: { create: orderItems }, history: { create: { status: "PENDING", note: "Manually created order" } } }, include: { customer: true, items: true } });
}

export async function POST(request: Request, context: Context) {
  const { resource } = await context.params;
  const auth = await authorize(resource, true);
  if (auth.response) return auth.response;
  const prisma = auth.prisma!;
  const user = auth.user!;
  try {
    const body = await request.json() as Record<string, unknown>;
    switch (resource) {
      case "leads": {
        const parsed = leadSchema.safeParse(body);
        if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
        const input = parsed.data;
        const lead = await prisma.lead.create({ data: { ...input, email: input.email || null, phone: input.phone || null, city: input.city || null, notes: input.notes || null, assignedToId: input.assignedToId || null, followUpAt: input.followUpAt ? new Date(input.followUpAt) : null } });
        await audit(user.id, "created", "lead", lead.id, lead.companyName);
        return NextResponse.json(lead, { status: 201 });
      }
      case "customers": {
        const parsed = customerSchema.safeParse(body);
        if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
        const input = parsed.data;
        const customer = await prisma.customer.create({ data: { ...input, email: input.email || null, phone: input.phone || null, whatsapp: input.whatsapp || null, city: input.city || null, businessType: input.businessType || null, taxRegistration: input.taxRegistration || null, address: input.address || null, notes: input.notes || null } });
        await audit(user.id, "created", "customer", customer.id, customer.companyName, customer.id);
        return NextResponse.json(customer, { status: 201 });
      }
      case "products": {
        const parsed = productSchema.safeParse(body);
        if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
        const product = await prisma.product.create({ data: parsed.data });
        await audit(user.id, "created", "product", product.id, product.sku);
        return NextResponse.json(product, { status: 201 });
      }
      case "quotations": {
        const quote = await createQuotation(prisma, body);
        await audit(user.id, "created", "quotation", quote.id, quote.reference, quote.customerId);
        return NextResponse.json(quote, { status: 201 });
      }
      case "orders": {
        const order = await createOrder(prisma, body);
        await audit(user.id, "created", "order", order.id, order.reference, order.customerId);
        return NextResponse.json(order, { status: 201 });
      }
      case "tasks": {
        if (typeof body.title !== "string" || body.title.trim().length < 2 || !body.dueAt) return errorResponse("Add a task title and due date.");
        const task = await prisma.task.create({ data: { title: body.title.trim().slice(0, 160), description: typeof body.description === "string" ? body.description.slice(0, 1500) : null, dueAt: new Date(String(body.dueAt)), priority: body.priority === "HIGH" || body.priority === "LOW" ? body.priority : "MEDIUM", assignedToId: typeof body.assignedToId === "string" && body.assignedToId ? body.assignedToId : user.id, customerId: typeof body.customerId === "string" && body.customerId ? body.customerId : null } });
        await audit(user.id, "created", "task", task.id, task.title, task.customerId ?? undefined);
        return NextResponse.json(task, { status: 201 });
      }
      case "inventory": {
        const productId = String(body.productId ?? "");
        const delta = Number(body.quantity);
        const reason = String(body.reason ?? "").trim().slice(0, 160);
        if (!productId || !Number.isInteger(delta) || delta === 0 || !reason) return errorResponse("Provide a product, a non-zero quantity adjustment and a reason.");
        const movement = await prisma.$transaction(async (tx) => {
          const product = await tx.product.findUnique({ where: { id: productId } });
          if (!product || product.stockQuantity + delta < 0) throw new Error("The adjustment would make stock negative.");
          await tx.product.update({ where: { id: productId }, data: { stockQuantity: { increment: delta } } });
          return tx.stockMovement.create({ data: { productId, quantity: delta, reason, reference: typeof body.reference === "string" ? body.reference.slice(0, 80) : null } });
        });
        await audit(user.id, "adjusted", "inventory", productId, `${delta > 0 ? "+" : ""}${delta}: ${reason}`);
        return NextResponse.json(movement, { status: 201 });
      }
      case "categories": {
        const name = String(body.name ?? "").trim();
        const nameAr = String(body.nameAr ?? "").trim();
        if (name.length < 2 || name.length > 80 || nameAr.length < 2 || nameAr.length > 100) return errorResponse("Provide an English and Arabic category name.");
        const category = await prisma.category.create({ data: { name, nameAr, description: typeof body.description === "string" ? body.description.slice(0, 240) : null, image: typeof body.image === "string" ? body.image.slice(0, 240) : null, sortOrder: Number(body.sortOrder) || 0 } });
        await audit(user.id, "created", "category", category.id, name);
        return NextResponse.json(category, { status: 201 });
      }
      case "settings": {
        const taxRate = Number(body.taxRate);
        if (!Number.isFinite(taxRate) || taxRate < 0 || taxRate > 100) return errorResponse("Tax rate must be between 0 and 100.");
        await prisma.appSetting.upsert({ where: { key: "taxRate" }, update: { value: String(taxRate) }, create: { key: "taxRate", value: String(taxRate) } });
        await audit(user.id, "updated", "settings", "taxRate", `Tax rate set to ${taxRate}%`);
        return NextResponse.json({ ok: true, taxRate });
      }
      case "team": {
        const name = String(body.name ?? "").trim();
        const email = String(body.email ?? "").trim().toLowerCase();
        const password = String(body.password ?? "");
        const role = String(body.role ?? "SALES_REPRESENTATIVE");
        if (name.length < 2 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || password.length < 12 || password.length > 200 || !["SALES_MANAGER", "SALES_REPRESENTATIVE", "OPERATIONS_STAFF"].includes(role)) return errorResponse("Enter a name, valid email, 12-character password, and permitted role.");
        const bcrypt = await import("bcryptjs");
        const created = await prisma.user.create({ data: { name, email, passwordHash: await bcrypt.hash(password, 12), role: role as never } });
        await audit(user.id, "created", "user", created.id, email);
        return NextResponse.json({ id: created.id, name: created.name, email: created.email, role: created.role, active: created.active }, { status: 201 });
      }
      default: return errorResponse("This module does not support creation.", 405);
    }
  } catch (error) {
    return errorResponse(getError(error), 400);
  }
}
