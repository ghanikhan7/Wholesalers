import "dotenv/config";
import bcrypt from "bcryptjs";
import { getDb } from "../src/lib/db";

const demoPassword = "MeridianDemo!2026";
const sampleLeadIds = ["lead-1", "lead-2", "lead-3", "lead-4", "lead-5", "lead-6"];
const sampleCustomerIds = ["customer-rawabi", "customer-northgate", "customer-summit", "customer-horizon"];

async function clearSeededCrmRows(prisma: Awaited<ReturnType<typeof getDb>>) {
  if (!prisma) throw new Error("Database is unavailable.");
  await prisma.$transaction(async (tx) => {
    const testLeads = await tx.lead.findMany({ where: { companyName: "QA Wholesale Check 20261214" }, select: { id: true } });
    const leadIds = [...sampleLeadIds, ...testLeads.map((lead) => lead.id)];
    await tx.websiteEnquiry.deleteMany({ where: { leadId: { in: leadIds } } });
    await tx.activity.deleteMany({ where: { OR: [{ id: { in: ["activity-1", "activity-2", "activity-3"] } }, { details: { contains: "QA Wholesale Check 20261214" } }] } });
    await tx.task.deleteMany({ where: { id: { in: ["task-1", "task-2", "task-3", "task-4"] } } });
    await tx.order.deleteMany({ where: { reference: { in: ["SO-2026-001", "SO-2026-002"] } } });
    await tx.quotation.deleteMany({ where: { reference: { in: ["QT-2026-001", "QT-2026-002"] } } });
    await tx.stockMovement.deleteMany({ where: { id: { in: ["movement-1", "movement-2", "movement-3"] } } });
    await tx.lead.deleteMany({ where: { OR: [{ id: { in: leadIds } }, { companyName: "QA Wholesale Check 20261214" }] } });
    await tx.customer.deleteMany({ where: { id: { in: sampleCustomerIds } } });
  });
}

async function seedSampleCrmRecords(prisma: NonNullable<Awaited<ReturnType<typeof getDb>>>) {
  const customers = [
    { id: "customer-rawabi", companyName: "Rawabi Hospitality Supply", contactName: "Noura Al-Qahtani", email: "noura@rawabi.example", phone: "+966 11 555 0184", whatsapp: "+966 55 555 0184", city: "Riyadh", businessType: "Hospitality", address: "Olaya District, Riyadh", notes: "Sample CRM record." },
    { id: "customer-northgate", companyName: "Northgate Facility Services", contactName: "Khalid Saleh", email: "khalid@northgate.example", phone: "+966 12 555 0132", city: "Jeddah", businessType: "Facilities", address: "Al Khalidiyah, Jeddah", notes: "Sample CRM record." },
    { id: "customer-summit", companyName: "Summit Build Projects", contactName: "Hana Al-Mutairi", email: "hana@summit.example", phone: "+966 13 555 0167", city: "Dammam", businessType: "Construction", address: "Al Faisaliyah, Dammam", notes: "Sample CRM record." },
    { id: "customer-horizon", companyName: "Horizon Market Group", contactName: "Yousef Mahmoud", email: "yousef@horizon.example", phone: "+966 11 555 0119", city: "Riyadh", businessType: "Retail", address: "Exit 7, Riyadh", notes: "Sample CRM record." },
  ];
  for (const customer of customers) await prisma.customer.upsert({ where: { id: customer.id }, update: customer, create: customer });

  const leads = [
    { id: "lead-1", companyName: "Rawabi Hospitality Supply", contactName: "Noura Al-Qahtani", email: "noura@rawabi.example", phone: "+966 11 555 0184", city: "Riyadh", source: "Website", status: "QUALIFIED" as const, priority: "HIGH" as const, customerId: "customer-rawabi", assignedToId: "user-rep", notes: "Sample lead. Interested in pantry staples and packaging.", followUpAt: new Date(Date.now() + 2 * 86400000) },
    { id: "lead-2", companyName: "Afaq Property Care", contactName: "Salma Idris", email: "salma@afaq.example", phone: "+966 12 555 0201", city: "Jeddah", source: "Referral", status: "NEW" as const, priority: "MEDIUM" as const, assignedToId: "user-manager", notes: "Sample lead. Asked about cleaning supplies.", followUpAt: new Date(Date.now() + 86400000) },
    { id: "lead-3", companyName: "Sahil Electrical Trading", contactName: "Tariq Osman", email: "tariq@sahil.example", phone: "+966 13 555 0128", city: "Dammam", source: "Trade Show", status: "PROPOSAL_SENT" as const, priority: "HIGH" as const, assignedToId: "user-rep", notes: "Sample lead. Quote prepared for cable and electrical items.", followUpAt: new Date(Date.now() + 3 * 86400000) },
    { id: "lead-4", companyName: "Madar Industrial Services", contactName: "Reem Hassan", email: "reem@madar.example", phone: "+966 11 555 0156", city: "Riyadh", source: "Manual", status: "CONTACTED" as const, priority: "LOW" as const, assignedToId: "user-manager", notes: "Sample lead. Initial call completed." },
    { id: "lead-5", companyName: "Najd Project Supplies", contactName: "Omar Farouq", email: "omar@najd.example", phone: "+966 11 555 0141", city: "Riyadh", source: "Website", status: "NEGOTIATION" as const, priority: "MEDIUM" as const, assignedToId: "user-rep", notes: "Sample lead. Reviewing delivery schedule and quantities." },
    { id: "lead-6", companyName: "Coastline Food Services", contactName: "Mariam Sami", email: "mariam@coastline.example", phone: "+966 12 555 0198", city: "Jeddah", source: "Manual", status: "WON" as const, priority: "MEDIUM" as const, customerId: "customer-horizon", assignedToId: "user-manager", notes: "Sample lead converted to a customer." },
  ];
  for (const lead of leads) await prisma.lead.upsert({ where: { id: lead.id }, update: lead, create: lead });
  await prisma.websiteEnquiry.upsert({
    where: { leadId: "lead-1" },
    update: {},
    create: { id: "enquiry-demo", leadId: "lead-1", customerId: "customer-rawabi", companyName: "Rawabi Hospitality Supply", contactName: "Noura Al-Qahtani", email: "noura@rawabi.example", phone: "+966 11 555 0184", city: "Riyadh", category: "Food & Beverages", message: "Sample enquiry. Please share product ranges and minimum order quantities.", ipHash: "demo" },
  });

  const riceAndCartons = [
    { productId: "product-rice", name: "Premium Basmati Rice", sku: "FNB-001", quantity: 20, unitPrice: "86.00", lineTotal: "1720.00" },
    { productId: "product-carton", name: "Double-Wall Shipping Carton", sku: "PKG-021", quantity: 24, unitPrice: "72.00", lineTotal: "1728.00" },
  ];
  await prisma.quotation.upsert({
    where: { reference: "QT-2026-001" },
    update: { status: "SENT", subtotal: "3448.00", discount: "100.00", taxRate: "15.00", taxAmount: "502.20", total: "3850.20", items: { deleteMany: {}, create: riceAndCartons } },
    create: { id: "quote-1", reference: "QT-2026-001", customerId: "customer-rawabi", status: "SENT", currency: "SAR", subtotal: "3448.00", discount: "100.00", taxRate: "15.00", taxAmount: "502.20", total: "3850.20", expiresAt: new Date(Date.now() + 14 * 86400000), notes: "Sample quotation. VAT is set to 15%.", items: { create: riceAndCartons } },
  });
  const cementAndCable = [
    { productId: "product-cement", name: "General Purpose Cement", sku: "CON-002", quantity: 80, unitPrice: "18.75", lineTotal: "1500.00" },
    { productId: "product-cable", name: "Copper Cable 2.5 mm²", sku: "ELC-005", quantity: 12, unitPrice: "188.00", lineTotal: "2256.00" },
  ];
  await prisma.quotation.upsert({
    where: { reference: "QT-2026-002" },
    update: { status: "ACCEPTED", subtotal: "3756.00", taxRate: "15.00", taxAmount: "563.40", total: "4319.40", items: { deleteMany: {}, create: cementAndCable } },
    create: { id: "quote-2", reference: "QT-2026-002", customerId: "customer-summit", status: "ACCEPTED", currency: "SAR", subtotal: "3756.00", discount: "0.00", taxRate: "15.00", taxAmount: "563.40", total: "4319.40", expiresAt: new Date(Date.now() + 12 * 86400000), notes: "Sample accepted quotation.", items: { create: cementAndCable } },
  });

  await prisma.order.upsert({
    where: { reference: "SO-2026-001" },
    update: {},
    create: { id: "order-1", reference: "SO-2026-001", customerId: "customer-horizon", status: "PROCESSING", currency: "SAR", subtotal: "270.00", total: "270.00", items: { create: [{ productId: "product-water", name: "Still Water Case", sku: "FNB-014", quantity: 20, unitPrice: "13.50", lineTotal: "270.00" }] }, history: { create: [{ status: "PENDING", note: "Sample order created." }, { status: "CONFIRMED", note: "Sample order confirmed." }, { status: "PROCESSING", note: "Sample order being prepared." }] } },
  });
  await prisma.order.upsert({
    where: { reference: "SO-2026-002" },
    update: {},
    create: { id: "order-2", reference: "SO-2026-002", customerId: "customer-rawabi", status: "DELIVERED", currency: "SAR", subtotal: "1720.00", total: "1720.00", items: { create: [{ productId: "product-rice", name: "Premium Basmati Rice", sku: "FNB-001", quantity: 20, unitPrice: "86.00", lineTotal: "1720.00" }] }, history: { create: [{ status: "PENDING", note: "Sample order created." }, { status: "CONFIRMED", note: "Sample order confirmed." }, { status: "DELIVERED", note: "Sample delivery completed." }] } },
  });

  const tasks = [
    { id: "task-1", title: "Call Rawabi about case quantities", status: "TODO" as const, priority: "HIGH" as const, dueAt: new Date(Date.now() + 2 * 3600000), assignedToId: "user-rep", customerId: "customer-rawabi" },
    { id: "task-2", title: "Confirm site delivery window", status: "IN_PROGRESS" as const, priority: "MEDIUM" as const, dueAt: new Date(Date.now() + 86400000), assignedToId: "user-ops", customerId: "customer-summit" },
    { id: "task-3", title: "Share revised electrical catalogue", status: "TODO" as const, priority: "MEDIUM" as const, dueAt: new Date(Date.now() + 3 * 86400000), assignedToId: "user-manager" },
    { id: "task-4", title: "Review low-stock packaging items", status: "TODO" as const, priority: "HIGH" as const, dueAt: new Date(Date.now() - 86400000), assignedToId: "user-ops" },
  ];
  for (const task of tasks) await prisma.task.upsert({ where: { id: task.id }, update: task, create: task });

  const activities = [
    { id: "activity-1", kind: "enquiry", title: "Website enquiry received", details: "Sample food and beverage catalogue request", userId: "user-rep", customerId: "customer-rawabi" },
    { id: "activity-2", kind: "quotation", title: "Quotation QT-2026-001 sent", details: "Sample quotation", userId: "user-manager", customerId: "customer-rawabi" },
    { id: "activity-3", kind: "order", title: "Order SO-2026-002 delivered", details: "Sample delivery", userId: "user-ops", customerId: "customer-rawabi" },
  ];
  for (const activity of activities) await prisma.activity.upsert({ where: { id: activity.id }, update: activity, create: activity });
}

async function main() {
  const prisma = await getDb();
  await clearSeededCrmRows(prisma);
  const passwordHash = await bcrypt.hash(demoPassword, 12);
  const users = [
    { id: "user-admin", name: "Maya Al-Farsi", email: "admin@meridian.test", role: "SUPER_ADMIN" as const },
    { id: "user-manager", name: "Omar Nasser", email: "manager@meridian.test", role: "SALES_MANAGER" as const },
    { id: "user-rep", name: "Lina Haddad", email: "sales@meridian.test", role: "SALES_REPRESENTATIVE" as const },
    { id: "user-ops", name: "Faisal Rahman", email: "ops@meridian.test", role: "OPERATIONS_STAFF" as const },
  ];
  for (const user of users) {
    await prisma.user.upsert({ where: { email: user.email }, update: { name: user.name, role: user.role, active: true }, create: { ...user, passwordHash } });
  }

  const categories = [
    { id: "cat-food", name: "Food & Beverages", nameAr: "الأغذية والمشروبات", description: "Pantry staples, ambient goods and refreshments", image: "/images/fresh-produce.jpg", sortOrder: 1 },
    { id: "cat-packaging", name: "Packaging Materials", nameAr: "مواد التعبئة والتغليف", description: "Cartons, wrap and everyday packing essentials", image: "/images/product-boxes.jpg", sortOrder: 2 },
    { id: "cat-cleaning", name: "Cleaning Supplies", nameAr: "مستلزمات التنظيف", description: "Facility care and hygiene essentials", image: "/images/cleaning-supplies.jpg", sortOrder: 3 },
    { id: "cat-industrial", name: "Industrial Supplies", nameAr: "المستلزمات الصناعية", description: "Workshop essentials and maintenance supplies", image: "/images/industrial-workshop.jpg", sortOrder: 4 },
    { id: "cat-construction", name: "Construction Materials", nameAr: "مواد البناء", description: "Building and project materials", image: "/images/construction-materials.jpg", sortOrder: 5 },
    { id: "cat-electrical", name: "Electrical Supplies", nameAr: "المستلزمات الكهربائية", description: "Cables, connectors and electrical essentials", image: "/images/electrical-cables.jpg", sortOrder: 6 },
  ];
  for (const category of categories) await prisma.category.upsert({ where: { name: category.name }, update: category, create: category });

  const products = [
    { id: "product-rice", sku: "FNB-001", name: "Premium Basmati Rice", nameAr: "أرز بسمتي فاخر", description: "Long-grain pantry staple, 10 kg bag.", descriptionAr: "أرز طويل الحبة، كيس 10 كجم.", image: "/images/rice-sack.jpg", unit: "bag", wholesalePrice: "86.00", moq: 10, stockQuantity: 160, lowStockAt: 28, categoryId: "cat-food" },
    { id: "product-water", sku: "FNB-014", name: "Still Water Case", nameAr: "كرتون مياه شرب", description: "Pack of 24 × 500 ml bottles.", descriptionAr: "عبوة من 24 زجاجة × 500 مل.", image: "/images/water-bottles.jpg", unit: "case", wholesalePrice: "13.50", moq: 20, stockQuantity: 240, lowStockAt: 40, categoryId: "cat-food" },
    { id: "product-carton", sku: "PKG-021", name: "Double-Wall Shipping Carton", nameAr: "كرتون شحن مزدوج الجدار", description: "A 40 × 30 × 25 cm corrugated carton.", descriptionAr: "كرتون مموج مقاس 40 × 30 × 25 سم.", image: "/images/carton-stock.jpg", unit: "bundle", wholesalePrice: "72.00", moq: 12, stockQuantity: 85, lowStockAt: 20, categoryId: "cat-packaging" },
    { id: "product-wrap", sku: "PKG-032", name: "Protective Bubble Wrap Roll", nameAr: "لفة تغليف فقاعي واقٍ", description: "Clear cushioning wrap for packing and shipping.", descriptionAr: "غلاف تبطين شفاف للتعبئة والشحن.", image: "/images/bubble-wrap.jpg", unit: "roll", wholesalePrice: "31.00", moq: 24, stockQuantity: 20, lowStockAt: 18, categoryId: "cat-packaging" },
    { id: "product-detergent", sku: "CLN-004", name: "Neutral Surface Cleaner", nameAr: "منظف أسطح متعادل", description: "Concentrated 5 L facility-care cleaner.", descriptionAr: "منظف مركز للعناية بالمرافق، 5 لتر.", image: "/images/cleaning-bottles.jpg", unit: "canister", wholesalePrice: "42.00", moq: 6, stockQuantity: 54, lowStockAt: 12, categoryId: "cat-cleaning" },
    { id: "product-gloves", sku: "CLN-016", name: "Nitrile Work Gloves", nameAr: "قفازات عمل من النتريل", description: "Powder-free, medium duty, box of 100.", descriptionAr: "خالية من البودرة، للاستخدام المتوسط، علبة من 100.", image: "/images/cleaning-gloves.jpg", unit: "box", wholesalePrice: "29.00", moq: 10, stockQuantity: 78, lowStockAt: 15, categoryId: "cat-cleaning" },
    { id: "product-drill", sku: "IND-008", name: "Workshop Drill Bit Set", nameAr: "طقم لقم حفر للورشة", description: "HSS set of 25 sizes for workshop use.", descriptionAr: "طقم HSS من 25 مقاساً للاستخدام في الورش.", image: "/images/drill-bits.jpg", unit: "set", wholesalePrice: "64.00", moq: 5, stockQuantity: 10, lowStockAt: 10, categoryId: "cat-industrial" },
    { id: "product-cement", sku: "CON-002", name: "General Purpose Cement", nameAr: "أسمنت متعدد الاستخدامات", description: "Standard 50 kg bag for general construction.", descriptionAr: "كيس 50 كجم لأعمال البناء العامة.", image: "/images/cement-bags.jpg", unit: "bag", wholesalePrice: "18.75", moq: 40, stockQuantity: 320, lowStockAt: 60, categoryId: "cat-construction" },
    { id: "product-cable", sku: "ELC-005", name: "Copper Cable 2.5 mm²", nameAr: "كابل نحاسي 2.5 مم²", description: "Single-core copper cable, 100 m reel.", descriptionAr: "كابل نحاسي أحادي النواة، بكرة 100 م.", image: "/images/cable-coil.jpg", unit: "reel", wholesalePrice: "188.00", moq: 3, stockQuantity: 24, lowStockAt: 8, categoryId: "cat-electrical" },
  ];
  for (const product of products) {
    const { id, ...data } = product;
    await prisma.product.upsert({ where: { sku: product.sku }, update: { ...data, wholesalePrice: product.wholesalePrice }, create: { id, ...data, wholesalePrice: product.wholesalePrice } });
  }

  const settings = [
    { key: "taxRate", value: "15" },
    { key: "currency", value: "SAR" },
    { key: "companyName", value: "Meridian Trading & Distribution" },
  ];
  for (const setting of settings) await prisma.appSetting.upsert({ where: { key: setting.key }, update: { value: setting.value }, create: setting });
  await seedSampleCrmRecords(prisma);
  console.log(`Seeded demo accounts, catalogue and sample CRM records. Demo password: ${demoPassword}`);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
