import { notFound, redirect } from "next/navigation";
import { PrintButton } from "@/components/print-button";
import { canAccess, getSessionUser } from "@/src/lib/auth";
import { getDb } from "@/src/lib/db";

type Context = { params: Promise<{ id: string }>; searchParams: Promise<{ lang?: string }> };

function money(value: unknown, currency: string, locale: string) {
  return new Intl.NumberFormat(locale === "ar" ? "ar-SA" : "en-SA", { style: "currency", currency, maximumFractionDigits: 2 }).format(Number(value));
}

export default async function QuotationPrintPage({ params, searchParams }: Context) {
  const { id } = await params;
  const { lang } = await searchParams;
  const user = await getSessionUser();
  if (!user) redirect("/crm/login");
  if (!canAccess(user.role, "quotations")) redirect("/crm");
  const prisma = await getDb();
  const quote = await prisma.quotation.findUnique({ where: { id }, include: { customer: true, items: { orderBy: { name: "asc" } } } });
  if (!quote) notFound();
  const locale = lang === "ar" ? "ar" : "en";
  const t = locale === "ar" ? { label: "عرض سعر", issue: "تاريخ الإصدار", expiry: "صالح حتى", billTo: "إلى العميل", product: "المنتج", sku: "رمز المنتج", quantity: "الكمية", unitPrice: "سعر الوحدة", amount: "المبلغ", subtotal: "المجموع الفرعي", discount: "الخصم", tax: "ضريبة القيمة المضافة", total: "الإجمالي", status: "الحالة", note: "ملاحظات", print: "طباعة / حفظ PDF" } : { label: "Quotation", issue: "Issue date", expiry: "Valid until", billTo: "Prepared for", product: "Product", sku: "SKU", quantity: "Quantity", unitPrice: "Unit price", amount: "Amount", subtotal: "Subtotal", discount: "Discount", tax: "VAT", total: "Total", status: "Status", note: "Notes", print: "Print / Save PDF" };
  const date = (value: Date) => new Intl.DateTimeFormat(locale === "ar" ? "ar-SA" : "en-SA", { dateStyle: "medium" }).format(value);
  return <main className="print-page" dir={locale === "ar" ? "rtl" : "ltr"}>
    <div className="print-actions"><a href="/crm/quotations">{locale === "ar" ? "العودة إلى عروض الأسعار" : "Back to quotations"}</a><PrintButton label={t.print} /></div>
    <article className="print-document">
      <header className="print-header"><div><span className="print-brand-mark">M</span><strong>Meridian</strong><small>TRADING &amp; DISTRIBUTION</small></div><div className="print-title"><span>{t.label}</span><h1>{quote.reference}</h1><span className={`crm-badge badge-${quote.status === "ACCEPTED" ? "green" : quote.status === "REJECTED" || quote.status === "EXPIRED" ? "red" : "blue"}`}>{t.status}: {quote.status}</span></div></header>
      <section className="print-parties"><div><span>{t.billTo}</span><strong>{quote.customer.companyName}</strong><p>{quote.customer.contactName}</p>{quote.customer.email && <p>{quote.customer.email}</p>}{quote.customer.address && <p>{quote.customer.address}</p>}</div><div className="print-dates"><div><span>{t.issue}</span><strong>{date(quote.createdAt)}</strong></div><div><span>{t.expiry}</span><strong>{date(quote.expiresAt)}</strong></div></div></section>
      <table className="print-items"><thead><tr><th>{t.product}</th><th>{t.sku}</th><th>{t.quantity}</th><th>{t.unitPrice}</th><th>{t.amount}</th></tr></thead><tbody>{quote.items.map((item) => <tr key={item.id}><td>{item.name}</td><td>{item.sku}</td><td>{item.quantity}</td><td>{money(item.unitPrice, quote.currency, locale)}</td><td>{money(item.lineTotal, quote.currency, locale)}</td></tr>)}</tbody></table>
      <section className="print-totals"><div><span>{t.subtotal}</span><strong>{money(quote.subtotal, quote.currency, locale)}</strong></div>{Number(quote.discount) > 0 && <div><span>{t.discount}</span><strong>−{money(quote.discount, quote.currency, locale)}</strong></div>}<div><span>{t.tax} ({Number(quote.taxRate)}%)</span><strong>{money(quote.taxAmount, quote.currency, locale)}</strong></div><div className="print-grand-total"><span>{t.total}</span><strong>{money(quote.total, quote.currency, locale)}</strong></div></section>
      {quote.notes && <section className="print-note"><span>{t.note}</span><p>{quote.notes}</p></section>}
      <footer className="print-footer">Meridian Trading &amp; Distribution <span> · </span>{quote.reference}</footer>
    </article>
  </main>;
}
