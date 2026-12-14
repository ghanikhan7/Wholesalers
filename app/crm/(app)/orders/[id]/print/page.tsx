import { notFound, redirect } from "next/navigation";
import { PrintButton } from "@/components/print-button";
import { canAccess, getSessionUser } from "@/src/lib/auth";
import { getDb } from "@/src/lib/db";

type Context = { params: Promise<{ id: string }>; searchParams: Promise<{ lang?: string }> };

function money(value: unknown, currency: string, locale: string) {
  return new Intl.NumberFormat(locale === "ar" ? "ar-SA" : "en-SA", { style: "currency", currency, maximumFractionDigits: 2 }).format(Number(value));
}

export default async function OrderPrintPage({ params, searchParams }: Context) {
  const { id } = await params;
  const { lang } = await searchParams;
  const user = await getSessionUser();
  if (!user) redirect("/crm/login");
  if (!canAccess(user.role, "orders")) redirect("/crm");
  const prisma = await getDb();
  const order = await prisma.order.findUnique({ where: { id }, include: { customer: true, items: { orderBy: { name: "asc" } }, quotation: true, history: { orderBy: { createdAt: "desc" } } } });
  if (!order) notFound();
  const locale = lang === "ar" ? "ar" : "en";
  const t = locale === "ar" ? { label: "أمر بيع", issue: "تاريخ الطلب", billTo: "العميل", product: "المنتج", sku: "رمز المنتج", quantity: "الكمية", unitPrice: "سعر الوحدة", amount: "المبلغ", subtotal: "المجموع الفرعي", total: "الإجمالي", status: "الحالة", quote: "عرض السعر", print: "طباعة / حفظ PDF" } : { label: "Sales order", issue: "Order date", billTo: "Customer", product: "Product", sku: "SKU", quantity: "Quantity", unitPrice: "Unit price", amount: "Amount", subtotal: "Subtotal", total: "Total", status: "Status", quote: "Quotation", print: "Print / Save PDF" };
  const date = (value: Date) => new Intl.DateTimeFormat(locale === "ar" ? "ar-SA" : "en-SA", { dateStyle: "medium" }).format(value);
  return <main className="print-page" dir={locale === "ar" ? "rtl" : "ltr"}>
    <div className="print-actions"><a href="/crm/orders">{locale === "ar" ? "العودة إلى الطلبات" : "Back to orders"}</a><PrintButton label={t.print} /></div>
    <article className="print-document">
      <header className="print-header"><div><span className="print-brand-mark">M</span><strong>Meridian</strong><small>TRADING &amp; DISTRIBUTION</small></div><div className="print-title"><span>{t.label}</span><h1>{order.reference}</h1><span className={`crm-badge badge-${order.status === "DELIVERED" ? "green" : order.status === "CANCELLED" ? "red" : "blue"}`}>{t.status}: {order.status}</span></div></header>
      <section className="print-parties"><div><span>{t.billTo}</span><strong>{order.customer.companyName}</strong><p>{order.customer.contactName}</p>{order.customer.email && <p>{order.customer.email}</p>}{order.customer.address && <p>{order.customer.address}</p>}</div><div className="print-dates"><div><span>{t.issue}</span><strong>{date(order.createdAt)}</strong></div>{order.quotation && <div><span>{t.quote}</span><strong>{order.quotation.reference}</strong></div>}</div></section>
      <table className="print-items"><thead><tr><th>{t.product}</th><th>{t.sku}</th><th>{t.quantity}</th><th>{t.unitPrice}</th><th>{t.amount}</th></tr></thead><tbody>{order.items.map((item) => <tr key={item.id}><td>{item.name}</td><td>{item.sku}</td><td>{item.quantity}</td><td>{money(item.unitPrice, order.currency, locale)}</td><td>{money(item.lineTotal, order.currency, locale)}</td></tr>)}</tbody></table>
      <section className="print-totals"><div><span>{t.subtotal}</span><strong>{money(order.subtotal, order.currency, locale)}</strong></div><div className="print-grand-total"><span>{t.total}</span><strong>{money(order.total, order.currency, locale)}</strong></div></section>
      <footer className="print-footer">Meridian Trading &amp; Distribution <span> · </span>{order.reference}</footer>
    </article>
  </main>;
}
