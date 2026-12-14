import { NextResponse } from "next/server";
import { authorize, audit, errorResponse, getError } from "@/src/lib/crm-api";
import { leadSchema, customerSchema, productSchema } from "@/src/lib/validation";

type Context = { params: Promise<{ resource: string; id: string }> };

export async function GET(_request: Request, context: Context) {
  const { resource, id } = await context.params;
  const auth = await authorize(resource);
  if (auth.response) return auth.response;
  const prisma = auth.prisma!;
  try {
    if (resource === "quotations" && id === "config") {
      const [tax, currency] = await Promise.all([
        prisma.appSetting.findUnique({ where: { key: "taxRate" } }),
        prisma.appSetting.findUnique({ where: { key: "currency" } }),
      ]);
      return NextResponse.json({ taxRate: tax?.value ?? "15", currency: currency?.value ?? "SAR" });
    }
    let result: unknown = null;
    if (resource === "leads") result = await prisma.lead.findFirst({ where: { id, deletedAt: null }, include: { assignedTo: { select: { id: true, name: true } }, customer: true } });
    if (resource === "customers") result = await prisma.customer.findUnique({ where: { id }, include: { leads: { where: { deletedAt: null }, orderBy: { createdAt: "desc" } }, quotations: { orderBy: { createdAt: "desc" }, include: { items: true } }, orders: { orderBy: { createdAt: "desc" }, include: { items: true, history: true } }, activities: { orderBy: { createdAt: "desc" }, take: 50, include: { user: { select: { name: true } } } } } });
    if (resource === "products") result = await prisma.product.findUnique({ where: { id }, include: { category: true, stockMovements: { orderBy: { createdAt: "desc" }, take: 50 } } });
    if (resource === "quotations") result = await prisma.quotation.findUnique({ where: { id }, include: { customer: true, items: true, order: true } });
    if (resource === "orders") result = await prisma.order.findUnique({ where: { id }, include: { customer: true, items: true, history: { orderBy: { createdAt: "desc" } }, quotation: true } });
    if (resource === "tasks") result = await prisma.task.findUnique({ where: { id }, include: { assignedTo: { select: { id: true, name: true } }, customer: true } });
    if (!result) return errorResponse("Record not found.", 404);
    return NextResponse.json(result);
  } catch (error) {
    return errorResponse(getError(error), 500);
  }
}

export async function PATCH(request: Request, context: Context) {
  const { resource, id } = await context.params;
  const auth = await authorize(resource, true);
  if (auth.response) return auth.response;
  const prisma = auth.prisma!;
  const user = auth.user!;
  try {
    const body = await request.json() as Record<string, unknown>;
    switch (resource) {
      case "leads": {
        if (body.convertToCustomer === true) {
          const converted = await prisma.$transaction(async (tx) => {
            const before = await tx.lead.findFirst({ where: { id, deletedAt: null } });
            if (!before) throw new Error("Lead was not found.");
            if (before.customerId) return tx.lead.findUnique({ where: { id }, include: { customer: true, assignedTo: { select: { id: true, name: true } } } });
            const customer = await tx.customer.create({ data: { companyName: before.companyName, contactName: before.contactName, email: before.email, phone: before.phone, country: before.country, city: before.city, notes: before.notes } });
            return tx.lead.update({ where: { id }, data: { customerId: customer.id, status: "WON" }, include: { customer: true, assignedTo: { select: { id: true, name: true } } } });
          });
          if (!converted) return errorResponse("Lead was not found.", 404);
          await audit(user.id, "converted", "lead", converted.id, converted.companyName, converted.customerId ?? undefined);
          return NextResponse.json(converted);
        }
        const parsed = leadSchema.partial().safeParse(body);
        if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
        const input = parsed.data;
        const lead = await prisma.lead.update({ where: { id }, data: { ...input, email: input.email === "" ? null : input.email, phone: input.phone === "" ? null : input.phone, city: input.city === "" ? null : input.city, notes: input.notes === "" ? null : input.notes, assignedToId: input.assignedToId === "" ? null : input.assignedToId, followUpAt: input.followUpAt === "" ? null : input.followUpAt ? new Date(input.followUpAt) : undefined } });
        await audit(user.id, "updated", "lead", lead.id, lead.companyName);
        return NextResponse.json(lead);
      }
      case "customers": {
        const parsed = customerSchema.partial().safeParse(body);
        if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
        const input = parsed.data;
        const customer = await prisma.customer.update({ where: { id }, data: { ...input, email: input.email === "" ? null : input.email, phone: input.phone === "" ? null : input.phone, whatsapp: input.whatsapp === "" ? null : input.whatsapp, city: input.city === "" ? null : input.city, businessType: input.businessType === "" ? null : input.businessType, taxRegistration: input.taxRegistration === "" ? null : input.taxRegistration, address: input.address === "" ? null : input.address, notes: input.notes === "" ? null : input.notes } });
        await audit(user.id, "updated", "customer", customer.id, customer.companyName, customer.id);
        return NextResponse.json(customer);
      }
      case "products": {
        const parsed = productSchema.partial().safeParse(body);
        if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
        const product = await prisma.product.update({ where: { id }, data: parsed.data });
        await audit(user.id, "updated", "product", product.id, product.sku);
        return NextResponse.json(product);
      }
      case "quotations": {
        const status = String(body.status ?? "");
        if (!["DRAFT", "SENT", "ACCEPTED", "REJECTED", "EXPIRED"].includes(status)) return errorResponse("Choose a valid quotation status.");
        const before = await prisma.quotation.findUnique({ where: { id } });
        if (!before) return errorResponse("Quotation was not found.", 404);
        const allowedNext: Record<string, string[]> = { DRAFT: ["DRAFT", "SENT"], SENT: ["SENT", "ACCEPTED", "REJECTED", "EXPIRED"], ACCEPTED: ["ACCEPTED"], REJECTED: ["REJECTED"], EXPIRED: ["EXPIRED"] };
        if (!allowedNext[before.status].includes(status)) return errorResponse("This quotation has reached a final status.");
        const quote = await prisma.quotation.update({ where: { id }, data: { status: status as never, ...(typeof body.notes === "string" ? { notes: body.notes.slice(0, 2000) } : {}) } });
        await audit(user.id, "updated", "quotation", quote.id, `${quote.reference} · ${quote.status}`, quote.customerId);
        return NextResponse.json(quote);
      }
      case "orders": {
        const status = String(body.status ?? "");
        if (!["PENDING", "CONFIRMED", "PROCESSING", "DISPATCHED", "DELIVERED", "CANCELLED"].includes(status)) return errorResponse("Choose a valid order status.");
        const order = await prisma.$transaction(async (tx) => {
          const before = await tx.order.findUnique({ where: { id }, include: { items: true } });
          if (!before) throw new Error("Order was not found.");
          const allowedNext: Record<string, string[]> = { PENDING: ["PENDING", "CONFIRMED", "CANCELLED"], CONFIRMED: ["CONFIRMED", "PROCESSING", "CANCELLED"], PROCESSING: ["PROCESSING", "DISPATCHED", "CANCELLED"], DISPATCHED: ["DISPATCHED", "DELIVERED"], DELIVERED: ["DELIVERED"], CANCELLED: ["CANCELLED"] };
          if (!allowedNext[before.status].includes(status)) throw new Error("This order cannot move to the selected status.");
          if (status === "DISPATCHED" && before.status !== "DISPATCHED") {
            for (const item of before.items) {
              const product = await tx.product.findUnique({ where: { id: item.productId } });
              if (!product || product.stockQuantity < item.quantity) throw new Error(`Insufficient stock for ${item.name}.`);
            }
            for (const item of before.items) {
              await tx.product.update({ where: { id: item.productId }, data: { stockQuantity: { decrement: item.quantity } } });
              await tx.stockMovement.create({ data: { productId: item.productId, quantity: -item.quantity, reason: "Order dispatch", reference: before.reference } });
            }
          }
          const updated = await tx.order.update({ where: { id }, data: { status: status as never } });
          await tx.orderHistory.create({ data: { orderId: id, status: status as never, note: typeof body.note === "string" ? body.note.slice(0, 240) : null } });
          return updated;
        });
        await audit(user.id, "updated", "order", order.id, `${order.reference} · ${order.status}`, order.customerId);
        return NextResponse.json(order);
      }
      case "tasks": {
        const allowedStatus = ["TODO", "IN_PROGRESS", "DONE"];
        const status = body.status === undefined ? undefined : String(body.status);
        if (status && !allowedStatus.includes(status)) return errorResponse("Choose a valid task status.");
        const task = await prisma.task.update({ where: { id }, data: { ...(status ? { status: status as never } : {}), ...(typeof body.title === "string" ? { title: body.title.trim().slice(0, 160) } : {}), ...(body.priority === "LOW" || body.priority === "MEDIUM" || body.priority === "HIGH" ? { priority: body.priority } : {}), ...(typeof body.dueAt === "string" ? { dueAt: new Date(body.dueAt) } : {}), ...(typeof body.assignedToId === "string" ? { assignedToId: body.assignedToId || null } : {}), ...(typeof body.description === "string" ? { description: body.description.slice(0, 1500) } : {}) } });
        await audit(user.id, "updated", "task", task.id, task.title, task.customerId ?? undefined);
        return NextResponse.json(task);
      }
      case "categories": {
        const category = await prisma.category.update({ where: { id }, data: { ...(typeof body.name === "string" ? { name: body.name.trim().slice(0, 80) } : {}), ...(typeof body.nameAr === "string" ? { nameAr: body.nameAr.trim().slice(0, 100) } : {}), ...(typeof body.description === "string" ? { description: body.description.slice(0, 240) } : {}), ...(typeof body.image === "string" ? { image: body.image.slice(0, 240) } : {}), ...(typeof body.active === "boolean" ? { active: body.active } : {}), ...(Number.isFinite(Number(body.sortOrder)) ? { sortOrder: Number(body.sortOrder) } : {}) } });
        await audit(user.id, "updated", "category", category.id, category.name);
        return NextResponse.json(category);
      }
      case "team": {
        const active = Boolean(body.active);
        const role = String(body.role ?? "");
        if (role && !["SUPER_ADMIN", "SALES_MANAGER", "SALES_REPRESENTATIVE", "OPERATIONS_STAFF"].includes(role)) return errorResponse("Choose a valid role.");
        if (id === user.id && !active) return errorResponse("You cannot deactivate your own account.");
        const member = await prisma.user.update({ where: { id }, data: { ...(typeof body.active === "boolean" ? { active } : {}), ...(role ? { role: role as never } : {}) }, select: { id: true, name: true, email: true, role: true, active: true } });
        await audit(user.id, "updated", "user", member.id, member.email);
        return NextResponse.json(member);
      }
      default: return errorResponse("This module does not support editing.", 405);
    }
  } catch (error) {
    return errorResponse(getError(error), 400);
  }
}

export async function DELETE(_request: Request, context: Context) {
  const { resource, id } = await context.params;
  const auth = await authorize(resource, true);
  if (auth.response) return auth.response;
  const prisma = auth.prisma!;
  const user = auth.user!;
  try {
    if (resource !== "leads") return errorResponse("Only leads can be removed from this view.", 405);
    const lead = await prisma.lead.update({ where: { id }, data: { deletedAt: new Date() } });
    await audit(user.id, "archived", "lead", lead.id, lead.companyName);
    return NextResponse.json({ ok: true });
  } catch (error) {
    return errorResponse(getError(error), 400);
  }
}
