import { z } from "zod";

export const enquirySchema = z.object({
  companyName: z.string().trim().min(2).max(120),
  contactName: z.string().trim().min(2).max(100),
  email: z.string().trim().email().max(160),
  phone: z.string().trim().min(7).max(32),
  city: z.string().trim().max(80).optional().default(""),
  category: z.string().trim().max(80).optional().default(""),
  message: z.string().trim().min(10).max(1500),
  website: z.string().max(0).optional().default(""),
});

export const leadSchema = z.object({
  companyName: z.string().trim().min(2).max(120),
  contactName: z.string().trim().min(2).max(100),
  email: z.string().trim().email().optional().or(z.literal("")),
  phone: z.string().trim().max(32).optional().or(z.literal("")),
  city: z.string().trim().max(80).optional().or(z.literal("")),
  country: z.string().trim().max(80).optional().default("Saudi Arabia"),
  source: z.string().trim().max(60).optional().default("Manual"),
  status: z.enum(["NEW", "CONTACTED", "QUALIFIED", "PROPOSAL_SENT", "NEGOTIATION", "WON", "LOST"]).optional(),
  priority: z.enum(["LOW", "MEDIUM", "HIGH"]).optional(),
  followUpAt: z.string().datetime().optional().or(z.literal("")),
  notes: z.string().trim().max(2000).optional().or(z.literal("")),
  assignedToId: z.string().optional().or(z.literal("")),
});

export const customerSchema = z.object({
  companyName: z.string().trim().min(2).max(120),
  contactName: z.string().trim().min(2).max(100),
  email: z.string().trim().email().optional().or(z.literal("")),
  phone: z.string().trim().max(32).optional().or(z.literal("")),
  whatsapp: z.string().trim().max(32).optional().or(z.literal("")),
  country: z.string().trim().max(80).optional().default("Saudi Arabia"),
  city: z.string().trim().max(80).optional().or(z.literal("")),
  businessType: z.string().trim().max(100).optional().or(z.literal("")),
  taxRegistration: z.string().trim().max(80).optional().or(z.literal("")),
  address: z.string().trim().max(240).optional().or(z.literal("")),
  notes: z.string().trim().max(2000).optional().or(z.literal("")),
});

export const productSchema = z.object({
  sku: z.string().trim().min(2).max(40),
  name: z.string().trim().min(2).max(120),
  nameAr: z.string().trim().min(2).max(120),
  description: z.string().trim().max(1000),
  descriptionAr: z.string().trim().max(1000),
  image: z.string().trim().max(240).optional().or(z.literal("")),
  unit: z.string().trim().min(1).max(30).default("case"),
  wholesalePrice: z.coerce.number().min(0).max(1000000),
  moq: z.coerce.number().int().min(1).max(100000),
  stockQuantity: z.coerce.number().int().min(0).max(10000000),
  lowStockAt: z.coerce.number().int().min(0).max(1000000).default(10),
  categoryId: z.string().min(1),
  active: z.coerce.boolean().optional().default(true),
});

export function parseBody<T>(schema: z.ZodType<T>, input: unknown) {
  const result = schema.safeParse(input);
  return result.success ? { data: result.data, error: null } : { data: null, error: result.error.flatten() };
}
