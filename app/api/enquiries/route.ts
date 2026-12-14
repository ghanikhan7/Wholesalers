import { createHash } from "node:crypto";
import { NextResponse } from "next/server";
import { getDb } from "@/src/lib/db";
import { enquirySchema } from "@/src/lib/validation";

const limit = 5;
const windowMs = 15 * 60 * 1000;
const attempts = new Map<string, { count: number; expiresAt: number }>();

export async function POST(request: Request) {
  const forwarded = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  const ip = forwarded || request.headers.get("x-real-ip") || "unknown";
  const now = Date.now();
  const current = attempts.get(ip);
  if (current && current.expiresAt > now && current.count >= limit) {
    return NextResponse.json({ error: "Please wait before sending another enquiry." }, { status: 429 });
  }
  const next = current && current.expiresAt > now ? { count: current.count + 1, expiresAt: current.expiresAt } : { count: 1, expiresAt: now + windowMs };
  attempts.set(ip, next);

  try {
    const parsed = enquirySchema.safeParse(await request.json());
    if (!parsed.success) return NextResponse.json({ error: "Please check the enquiry details.", details: parsed.error.flatten() }, { status: 400 });
    const { companyName, contactName, email, phone, city, category, message, website } = parsed.data;
    if (website) return NextResponse.json({ ok: true });
    const prisma = await getDb();
    const result = await prisma.$transaction(async (tx) => {
      const lead = await tx.lead.create({ data: { companyName, contactName, email, phone, city: city || null, country: "Saudi Arabia", source: "Website", status: "NEW", priority: "MEDIUM", notes: `Website enquiry: ${category || "General"}\n${message}` } });
      const enquiry = await tx.websiteEnquiry.create({ data: { leadId: lead.id, companyName, contactName, email, phone, city: city || null, category: category || null, message, ipHash: createHash("sha256").update(ip).digest("hex") } });
      await tx.activity.create({ data: { kind: "enquiry", title: "New website enquiry", details: `${companyName} · ${category || "General"}`, customerId: null } });
      return { lead, enquiry };
    });
    return NextResponse.json({ ok: true, enquiryId: result.enquiry.id }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Unable to save this enquiry right now." }, { status: 500 });
  }
}
