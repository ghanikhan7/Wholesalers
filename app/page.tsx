import { getDb } from "@/src/lib/db";
import { PublicSite } from "@/components/public-site";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const prisma = await getDb();
  const [categories, products] = await Promise.all([
    prisma.category.findMany({ where: { active: true }, orderBy: { sortOrder: "asc" } }),
    prisma.product.findMany({ where: { active: true }, include: { category: true }, orderBy: { sku: "asc" } }),
  ]);
  const catalog = products.map((product) => ({
    id: product.id,
    sku: product.sku,
    name: product.name,
    nameAr: product.nameAr,
    description: product.description,
    descriptionAr: product.descriptionAr,
    image: product.image ?? "/images/product-boxes.jpg",
    unit: product.unit,
    price: Number(product.wholesalePrice),
    moq: product.moq,
    category: product.category.name,
    categoryAr: product.category.nameAr,
  }));
  return <PublicSite categories={categories} products={catalog} whatsappNumber={process.env.NEXT_PUBLIC_WHATSAPP_NUMBER ?? ""} />;
}
