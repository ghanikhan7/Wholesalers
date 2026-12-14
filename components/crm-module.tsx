"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { ArrowDownToLine, ArrowDownUp, ArrowUpRight, Check, ChevronDown, CirclePlus, Eye, FilePlus2, FileText, LayoutGrid, List, LoaderCircle, PackageCheck, Plus, Printer, Search, SlidersHorizontal, Trash2, X } from "lucide-react";
import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { useCrmLocale, useCrmUser } from "@/components/crm-shell";
import { crmMessages } from "@/src/lib/crm-i18n";
import type { Locale } from "@/src/lib/i18n";

type Row = Record<string, any>;
type Field = { name: string; type?: "text" | "email" | "tel" | "number" | "datetime-local" | "select" | "textarea" | "checkbox" | "password"; required?: boolean; options?: [string, string][]; wide?: boolean; min?: number; placeholder?: string };
const stages = ["NEW", "CONTACTED", "QUALIFIED", "PROPOSAL_SENT", "NEGOTIATION", "WON", "LOST"];
const leadSources = [["Website", "Website"], ["Referral", "Referral"], ["Trade Show", "Trade show"], ["Manual", "Manual"], ["WhatsApp", "WhatsApp"], ["Email", "Email"]] as [string, string][];
const priorities = [["LOW", "LOW"], ["MEDIUM", "MEDIUM"], ["HIGH", "HIGH"]] as [string, string][];
const quoteStatuses = ["DRAFT", "SENT", "ACCEPTED", "REJECTED", "EXPIRED"];
const orderStatuses = ["PENDING", "CONFIRMED", "PROCESSING", "DISPATCHED", "DELIVERED", "CANCELLED"];
const taskStatuses = ["TODO", "IN_PROGRESS", "DONE"];
const statusFilters: Record<string, string[]> = { leads: stages, quotations: quoteStatuses, orders: orderStatuses, tasks: taskStatuses };
const statusColor: Record<string, string> = { NEW: "blue", CONTACTED: "slate", QUALIFIED: "green", PROPOSAL_SENT: "violet", NEGOTIATION: "amber", WON: "green", LOST: "red", DRAFT: "slate", SENT: "blue", ACCEPTED: "green", REJECTED: "red", EXPIRED: "amber", PENDING: "amber", CONFIRMED: "blue", PROCESSING: "violet", DISPATCHED: "blue", DELIVERED: "green", CANCELLED: "red", TODO: "slate", IN_PROGRESS: "blue", DONE: "green", LOW: "slate", MEDIUM: "amber", HIGH: "red" };

const fieldSpecs: Record<string, Field[]> = {
  leads: [
    { name: "companyName", required: true }, { name: "contactName", required: true }, { name: "email", type: "email" }, { name: "phone", type: "tel" }, { name: "city" }, { name: "source", type: "select", options: leadSources }, { name: "status", type: "select", options: stages.map((value) => [value, value] as [string, string]) }, { name: "priority", type: "select", options: priorities }, { name: "assignedToId", type: "select" }, { name: "followUpAt", type: "datetime-local" }, { name: "notes", type: "textarea", wide: true },
  ],
  customers: [
    { name: "companyName", required: true }, { name: "contactName", required: true }, { name: "email", type: "email" }, { name: "phone", type: "tel" }, { name: "whatsapp", type: "tel" }, { name: "country" }, { name: "city" }, { name: "businessType" }, { name: "taxRegistration" }, { name: "address", type: "textarea", wide: true }, { name: "notes", type: "textarea", wide: true },
  ],
  products: [
    { name: "sku", required: true }, { name: "name", required: true }, { name: "nameAr", required: true }, { name: "categoryId", type: "select", required: true }, { name: "description", type: "textarea", wide: true }, { name: "descriptionAr", type: "textarea", wide: true }, { name: "image" }, { name: "unit", required: true }, { name: "wholesalePrice", type: "number", min: 0, required: true }, { name: "moq", type: "number", min: 1, required: true }, { name: "stockQuantity", type: "number", min: 0, required: true }, { name: "lowStockAt", type: "number", min: 0 }, { name: "active", type: "checkbox" },
  ],
  tasks: [
    { name: "title", required: true, wide: true }, { name: "dueAt", type: "datetime-local", required: true }, { name: "priority", type: "select", options: priorities }, { name: "assignedToId", type: "select" }, { name: "customerId", type: "select" }, { name: "description", type: "textarea", wide: true },
  ],
  team: [
    { name: "name", required: true }, { name: "email", type: "email", required: true }, { name: "password", type: "password", required: true, placeholder: "At least 12 characters" }, { name: "role", type: "select", options: [["SALES_MANAGER", "SALES_MANAGER"], ["SALES_REPRESENTATIVE", "SALES_REPRESENTATIVE"], ["OPERATIONS_STAFF", "OPERATIONS_STAFF"]] },
  ],
};

const sectionConfig = {
  leads: { title: "leads", subtitle: "leads", add: "new", columns: ["companyName", "contactName", "status", "priority", "assignedTo", "source", "followUpAt"] },
  customers: { title: "customers", subtitle: "customers", add: "new", columns: ["companyName", "contactName", "email", "city", "_count"] },
  products: { title: "products", subtitle: "products", add: "new", columns: ["sku", "name", "category", "wholesalePrice", "stockQuantity", "active"] },
  quotations: { title: "quotations", subtitle: "quotations", add: "new", columns: ["reference", "customer", "status", "total", "expiresAt", "order"] },
  orders: { title: "orders", subtitle: "orders", add: "new", columns: ["reference", "customer", "status", "total", "createdAt", "quotation"] },
  inventory: { title: "inventory", subtitle: "inventory", add: "adjust", columns: ["sku", "name", "category", "stockQuantity", "lowStockAt", "wholesalePrice"] },
  tasks: { title: "tasks", subtitle: "tasks", add: "new", columns: ["title", "customer", "assignedTo", "dueAt", "priority", "status"] },
  team: { title: "team", subtitle: "team", add: "new", columns: ["name", "email", "role", "active", "_count", "createdAt"] },
} as const;

function text(value: unknown) { return value === null || value === undefined || value === "" ? "—" : String(value); }
function localDateValue(value?: string | null) {
  if (!value) return "";
  const date = new Date(value);
  const adjusted = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
  return adjusted.toISOString().slice(0, 16);
}
function dateValue(value: unknown, locale: Locale, includeTime = false) {
  if (!value) return "—";
  const date = new Date(String(value));
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleString(locale === "ar" ? "ar-SA" : "en", includeTime ? { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" } : { month: "short", day: "numeric", year: "numeric" });
}
function sar(value: unknown, locale: Locale) {
  return new Intl.NumberFormat(locale === "ar" ? "ar-SA" : "en-SA", { style: "currency", currency: "SAR", maximumFractionDigits: 2 }).format(Number(value ?? 0));
}
function keyLabel(value: string, t: ReturnType<typeof crmMessages>, locale: Locale) {
  const translated = (t.fields as Record<string, string>)[value];
  return translated || value.replace(/([A-Z])/g, " $1").replace(/^./, (letter) => letter.toUpperCase());
}
function statusLabel(value: string, t: ReturnType<typeof crmMessages>) {
  return (t.statuses as Record<string, string>)[value] ?? value.replaceAll("_", " ").toLowerCase();
}
function getOptions(name: string, lookup: { customers: Row[]; products: Row[]; categories: Row[]; team: Row[] }, locale: Locale, specOptions?: [string, string][]): [string, string][] {
  if (specOptions) return specOptions.map(([value]) => [value, statusLabel(value, crmMessages(locale))]);
  if (name === "categoryId") return lookup.categories.map((row) => [row.id, locale === "ar" ? row.nameAr : row.name]);
  if (name === "customerId") return lookup.customers.map((row) => [row.id, row.companyName]);
  if (name === "assignedToId") return [["", "—"], ...lookup.team.map((row) => [row.id, row.name] as [string, string])];
  return [];
}

export function CrmModule({ section }: { section: string }) {
  const user = useCrmUser();
  const { locale } = useCrmLocale();
  const [rows, setRows] = useState<Row[]>([]);
  const [lookups, setLookups] = useState({ customers: [] as Row[], products: [] as Row[], categories: [] as Row[], team: [] as Row[], quotations: [] as Row[] });
  const [settings, setSettings] = useState<Row>({});
  const [report, setReport] = useState<Row | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("all");
  const [sort, setSort] = useState("updated");
  const [page, setPage] = useState(1);
  const [view, setView] = useState<"table" | "board">("table");
  const [modal, setModal] = useState<"record" | "quote" | "order" | "inventory" | "detail" | null>(null);
  const [selected, setSelected] = useState<Row | null>(null);
  const [editing, setEditing] = useState(false);
  const [confirming, setConfirming] = useState<Row | null>(null);
  const [form, setForm] = useState<Record<string, string | boolean>>({});
  const [quoteLines, setQuoteLines] = useState([{ productId: "", quantity: "1" }]);
  const [quoteForm, setQuoteForm] = useState({ customerId: "", discount: "0", expiresAt: localDateValue(new Date(Date.now() + 14 * 86400000).toISOString()), notes: "" });
  const [orderForm, setOrderForm] = useState({ customerId: "", quotationId: "", mode: "convert" });
  const [inventoryForm, setInventoryForm] = useState({ productId: "", quantity: "", reason: "", reference: "" });
  const [detail, setDetail] = useState<Row | null>(null);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState("");
  const [settingsTax, setSettingsTax] = useState("15");
  const [categoryForm, setCategoryForm] = useState({ name: "", nameAr: "", description: "", image: "" });
  const [categorySaving, setCategorySaving] = useState(false);
  const [categoryEdit, setCategoryEdit] = useState<Row | null>(null);
  const rtl = locale === "ar";
  const t = crmMessages(locale);
  const isModule = Object.hasOwn(sectionConfig, section);
  const config = isModule ? sectionConfig[section as keyof typeof sectionConfig] : null;
  const textForSection = t[section as keyof typeof t] as { title?: string; subtitle?: string; new?: string; adjust?: string; convert?: string } | undefined;
  const allowWrite = user ? user.role !== "OPERATIONS_STAFF" || ["products", "inventory", "tasks"].includes(section) : false;
  const canEditTeam = user?.role === "SUPER_ADMIN";

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const response = await fetch(`/api/crm/${section}`, { cache: "no-store" });
      const payload = await response.json();
      if (!response.ok) throw new Error(typeof payload.error === "string" ? payload.error : "Unable to load this module.");
      if (section === "settings") {
        setSettings(payload.settings ?? {});
        setSettingsTax(String(payload.settings?.taxRate ?? "15"));
        setRows(payload.categories ?? []);
      } else if (section === "reports") setReport(payload);
      else setRows(Array.isArray(payload) ? payload : []);

      const needed = new Set<string>();
      if (["leads", "tasks"].includes(section)) needed.add("team");
      if (["products", "settings"].includes(section)) needed.add("categories");
      if (["quotations", "orders", "tasks"].includes(section)) needed.add("customers");
      if (["quotations", "orders", "inventory"].includes(section)) needed.add("products");
      if (section === "orders") needed.add("quotations");
      if (needed.size) {
        const pairs = await Promise.all([...needed].map(async (resource) => {
          const endpoint = resource === "quotations" ? "/api/crm/quotations?status=ACCEPTED" : `/api/crm/${resource}`;
          const result = await fetch(endpoint, { cache: "no-store" });
          const value = await result.json();
          if (!result.ok) return [resource, []] as const;
          if (resource === "categories") setRows(section === "settings" ? value : rows);
          return [resource, Array.isArray(value) ? value : []] as const;
        }));
        const values = Object.fromEntries(pairs);
        setLookups((previous) => ({ ...previous, ...values }));
      }
      if (section === "quotations") {
        const taxResponse = await fetch("/api/crm/quotations/config", { cache: "no-store" });
        if (taxResponse.ok) { const value = await taxResponse.json(); setSettingsTax(String(value.taxRate ?? 0)); }
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to load this module.");
    } finally {
      setLoading(false);
    }
  }, [section]);

  useEffect(() => { if (isModule || ["reports", "settings"].includes(section)) load(); else { setLoading(false); setError("Unknown CRM module."); } }, [load, isModule, section]);

  function notify(message: string) {
    setToast(message);
    window.setTimeout(() => setToast(""), 3000);
  }

  function openNew() {
    setSelected(null); setEditing(false); setModal(section === "quotations" ? "quote" : section === "orders" ? "order" : section === "inventory" ? "inventory" : "record");
    const defaults: Record<string, string | boolean> = { country: "Saudi Arabia", status: section === "leads" ? "NEW" : section === "tasks" ? "TODO" : "", priority: "MEDIUM", source: "Manual", unit: "case", moq: "1", stockQuantity: "0", lowStockAt: "10", active: true, role: "SALES_REPRESENTATIVE", assignedToId: user?.id ?? "" };
    setForm(defaults);
    setQuoteLines([{ productId: lookups.products[0]?.id ?? "", quantity: String(lookups.products[0]?.moq ?? 1) }]);
    setQuoteForm({ customerId: lookups.customers[0]?.id ?? "", discount: "0", expiresAt: localDateValue(new Date(Date.now() + 14 * 86400000).toISOString()), notes: "" });
    setOrderForm({ customerId: lookups.customers[0]?.id ?? "", quotationId: lookups.quotations[0]?.id ?? "", mode: "convert" });
    setInventoryForm({ productId: lookups.products[0]?.id ?? "", quantity: "", reason: "", reference: "" });
  }

  function openEdit(row: Row) {
    const next: Record<string, string | boolean> = {};
    for (const field of fieldSpecs[section] ?? []) {
      const value = row[field.name];
      if (field.type === "datetime-local") next[field.name] = localDateValue(value);
      else if (field.type === "checkbox") next[field.name] = Boolean(value);
      else next[field.name] = value === null || value === undefined ? "" : String(value);
    }
    if (section === "leads" && !next.status) next.status = "NEW";
    if (section === "products" && !next.categoryId) next.categoryId = row.categoryId ?? "";
    setForm(next); setSelected(row); setEditing(true); setModal("record");
  }

  async function openDetail(row: Row) {
    setSelected(row); setDetail(row); setModal("detail");
    try {
      const response = await fetch(`/api/crm/${section}/${row.id}`, { cache: "no-store" });
      if (response.ok) setDetail(await response.json());
    } catch { /* The list view remains available as a lightweight detail fallback. */ }
  }

  function onFormChange(name: string, value: string | boolean) { setForm((previous) => ({ ...previous, [name]: value })); }

  async function saveRecord(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); setSaving(true);
    const payload: Record<string, unknown> = { ...form };
    for (const field of fieldSpecs[section] ?? []) {
      const value = payload[field.name];
      if (field.type === "number" && value !== "") payload[field.name] = Number(value);
      if (field.type === "datetime-local" && value) payload[field.name] = new Date(String(value)).toISOString();
      if (field.type === "datetime-local" && !value) payload[field.name] = "";
    }
    if (section === "leads" && !payload.assignedToId) payload.assignedToId = "";
    try {
      const response = await fetch(editing && selected ? `/api/crm/${section}/${selected.id}` : `/api/crm/${section}`, { method: editing ? "PATCH" : "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
      const result = await response.json();
      if (!response.ok) throw new Error(typeof result.error === "string" ? result.error : "Check the form and try again.");
      setModal(null); notify(editing ? t.toast.updated : t.toast.created); await load();
    } catch (cause) { setError(cause instanceof Error ? cause.message : t.toast.failed); }
    finally { setSaving(false); }
  }

  async function saveQuote(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); setSaving(true);
    try {
      const response = await fetch("/api/crm/quotations", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...quoteForm, expiresAt: new Date(quoteForm.expiresAt).toISOString(), items: quoteLines.map((line) => ({ productId: line.productId, quantity: Number(line.quantity) })) }) });
      const result = await response.json();
      if (!response.ok) throw new Error(typeof result.error === "string" ? result.error : "Check the quotation details.");
      setModal(null); notify(t.toast.created); await load();
    } catch (cause) { setError(cause instanceof Error ? cause.message : t.toast.failed); }
    finally { setSaving(false); }
  }

  async function saveOrder(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); setSaving(true);
    try {
      const body = orderForm.mode === "convert" ? { quotationId: orderForm.quotationId } : { customerId: orderForm.customerId, items: quoteLines.map((line) => ({ productId: line.productId, quantity: Number(line.quantity) })) };
      const response = await fetch("/api/crm/orders", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      const result = await response.json();
      if (!response.ok) throw new Error(typeof result.error === "string" ? result.error : "Check the order details.");
      setModal(null); notify(orderForm.mode === "convert" ? t.toast.orderConverted : t.toast.created); await load();
    } catch (cause) { setError(cause instanceof Error ? cause.message : t.toast.failed); }
    finally { setSaving(false); }
  }

  async function saveInventory(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); setSaving(true);
    try {
      const response = await fetch("/api/crm/inventory", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...inventoryForm, quantity: Number(inventoryForm.quantity) }) });
      const result = await response.json();
      if (!response.ok) throw new Error(typeof result.error === "string" ? result.error : "Check the stock adjustment.");
      setModal(null); notify(t.toast.updated); await load();
    } catch (cause) { setError(cause instanceof Error ? cause.message : t.toast.failed); }
    finally { setSaving(false); }
  }

  async function updateStatus(row: Row, status: string) {
    try {
      const response = await fetch(`/api/crm/${section}/${row.id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ status }) });
      const result = await response.json();
      if (!response.ok) throw new Error(typeof result.error === "string" ? result.error : t.toast.failed);
      notify(t.toast.updated); await load();
    } catch (cause) { setError(cause instanceof Error ? cause.message : t.toast.failed); }
  }

  async function convertLead(row: Row) {
    setSaving(true);
    try {
      const response = await fetch(`/api/crm/leads/${row.id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ convertToCustomer: true }) });
      const result = await response.json();
      if (!response.ok) throw new Error(typeof result.error === "string" ? result.error : t.toast.failed);
      setDetail(result); setSelected(result); notify(rtl ? "تم تحويل العميل المحتمل إلى عميل." : "Lead converted to a customer."); await load();
    } catch (cause) { setError(cause instanceof Error ? cause.message : t.toast.failed); }
    finally { setSaving(false); }
  }

  async function archiveLead() {
    if (!confirming) return;
    try {
      const response = await fetch(`/api/crm/leads/${confirming.id}`, { method: "DELETE" });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || t.toast.failed);
      setConfirming(null); notify(t.toast.deleted); await load();
    } catch (cause) { setError(cause instanceof Error ? cause.message : t.toast.failed); }
  }

  async function saveTax(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); setCategorySaving(true);
    try {
      const response = await fetch("/api/crm/settings", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ taxRate: Number(settingsTax) }) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || t.toast.failed);
      setSettings((previous) => ({ ...previous, taxRate: String(result.taxRate) })); notify(t.toast.updated);
    } catch (cause) { setError(cause instanceof Error ? cause.message : t.toast.failed); }
    finally { setCategorySaving(false); }
  }

  async function saveCategory(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); setCategorySaving(true);
    const categoryId = categoryEdit?.id;
    try {
      const response = await fetch(categoryId ? `/api/crm/categories/${categoryId}` : "/api/crm/categories", { method: categoryId ? "PATCH" : "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(categoryForm) });
      const result = await response.json();
      if (!response.ok) throw new Error(typeof result.error === "string" ? result.error : t.toast.failed);
      setCategoryForm({ name: "", nameAr: "", description: "", image: "" }); setCategoryEdit(null); notify(t.toast.updated); await load();
    } catch (cause) { setError(cause instanceof Error ? cause.message : t.toast.failed); }
    finally { setCategorySaving(false); }
  }

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    let output = rows.filter((row) => {
      const matchesSearch = !q || JSON.stringify(row).toLowerCase().includes(q);
      const matchesFilter = filter === "all" || (section === "products" && filter !== "low" ? row.categoryId === filter : section === "inventory" && filter === "low" ? row.stockQuantity <= row.lowStockAt : row.status === filter);
      return matchesSearch && matchesFilter;
    });
    if (sort === "company" && section === "leads") output = [...output].sort((a, b) => a.companyName.localeCompare(b.companyName));
    else if (sort === "priority" && section === "leads") output = [...output].sort((a, b) => ["HIGH", "MEDIUM", "LOW"].indexOf(a.priority) - ["HIGH", "MEDIUM", "LOW"].indexOf(b.priority));
    else if (sort === "due" && ["leads", "tasks"].includes(section)) output = [...output].sort((a, b) => new Date(a.followUpAt ?? a.dueAt ?? 0).getTime() - new Date(b.followUpAt ?? b.dueAt ?? 0).getTime());
    else if (sort === "stock" && section === "inventory") output = [...output].sort((a, b) => a.stockQuantity - b.stockQuantity);
    return output;
  }, [rows, search, filter, sort, section]);

  const perPage = 12;
  const pages = Math.max(1, Math.ceil(filtered.length / perPage));
  const visibleRows = filtered.slice((page - 1) * perPage, page * perPage);
  useEffect(() => { setPage(1); }, [search, filter, section]);

  function formatCell(row: Row, column: string) {
    const value = column.includes(".") ? column.split(".").reduce((current, key) => current?.[key], row) : row[column];
    if (column === "companyName" || column === "contactName" || column === "email" || column === "phone" || column === "city" || column === "title" || column === "sku" || column === "reference" || column === "name") return text(value);
    if (["status", "priority", "active", "role", "source"].includes(column)) return value;
    if (["total", "wholesalePrice"].includes(column)) return sar(value, locale);
    if (["dueAt", "followUpAt", "expiresAt", "createdAt", "updatedAt"].includes(column)) return dateValue(value, locale, false);
    if (column === "stockQuantity") return text(value);
    if (column === "assignedTo") return row.assignedTo?.name;
    if (column === "customer") return row.customer?.companyName;
    if (column === "product") return row.product?.name;
    if (column === "category") return rtl ? row.category?.nameAr : row.category?.name;
    if (column === "quotation") return row.quotation?.reference;
    if (column === "order") return row.order?.reference;
    if (column === "_count") {
      if (section === "customers") return `${row._count?.orders ?? 0} ${locale === "ar" ? "طلبات" : "orders"}`;
      if (section === "team") return `${row._count?.leads ?? 0} ${locale === "ar" ? "عملاء محتملون" : "leads"}`;
    }
    return text(value);
  }

  function renderCell(row: Row, column: string) {
    if (column === "status" || column === "priority" || column === "role" || column === "active") {
      const value = row[column];
      const label = column === "active" ? (value ? t.team.active : t.team.inactive) : column === "role" ? (t.roles as Record<string, string>)[value] ?? value : statusLabel(value, t);
      return <span className={`crm-badge ${column === "status" || column === "priority" ? `badge-${statusColor[value] ?? "slate"}` : column === "active" ? value ? "badge-green" : "badge-slate" : "badge-slate"}`}>{label}</span>;
    }
    if (column === "stockQuantity") return <span className={row.stockQuantity <= row.lowStockAt ? "stock-low" : "stock-normal"}>{row.stockQuantity}{row.stockQuantity <= row.lowStockAt && <small>{t.inventory.low}</small>}</span>;
    if (column === "companyName") return <button className="table-primary-link" onClick={() => openDetail(row)}>{text(row.companyName)}</button>;
    if (column === "reference" || column === "title" || column === "sku" || column === "name") return <button className="table-primary-link" onClick={() => openDetail(row)}>{text(formatCell(row, column))}</button>;
    return text(formatCell(row, column));
  }

  function currentFields() {
    if (section === "leads") return fieldSpecs.leads.map((field) => field.name === "followUpAt" ? { ...field, type: "datetime-local" as const } : field);
    if (section === "tasks") return fieldSpecs.tasks;
    return fieldSpecs[section] ?? [];
  }

  function defaultQuoteLine() { return { productId: lookups.products[0]?.id ?? "", quantity: String(lookups.products[0]?.moq ?? 1) }; }
  function quoteSubtotal() { return quoteLines.reduce((sum, line) => { const product = lookups.products.find((item) => item.id === line.productId); return sum + Number(product?.wholesalePrice ?? 0) * Math.max(0, Number(line.quantity || 0)); }, 0); }
  function quoteTotal() { const subtotal = quoteSubtotal(); const discount = Math.min(subtotal, Math.max(0, Number(quoteForm.discount || 0))); return (subtotal - discount) * (1 + Number(settingsTax || 0) / 100); }

  function updateQuoteLine(index: number, name: "productId" | "quantity", value: string) { setQuoteLines((previous) => previous.map((line, i) => i === index ? { ...line, [name]: value } : line)); }

  function sectionTitle() {
    if (textForSection?.title) return textForSection.title;
    if (section === "reports") return t.reports.title;
    if (section === "settings") return t.settings.title;
    return t.common.overview;
  }

  function exportCSV() {
    const quote = (value: unknown) => `"${String(value ?? "").replaceAll('"', '""')}"`;
    const exportRows = section === "reports" ? (report ? [{ orderCount: report.orderCount, sales: report.sales }] : []) : filtered;
    if (!exportRows.length) return;
    const columns = Object.keys(exportRows[0]).filter((key) => !["items", "history", "passwordHash", "_count", "updatedAt"].includes(key));
    const csv = [columns.map(quote).join(","), ...exportRows.map((row) => columns.map((key) => quote(typeof row[key] === "object" ? JSON.stringify(row[key]) : row[key])).join(","))].join("\r\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const anchor = document.createElement("a"); anchor.href = url; anchor.download = `meridian-${section}.csv`; anchor.click(); URL.revokeObjectURL(url); notify(t.toast.copied);
  }

  async function setTeamActive(row: Row) {
    try {
      const response = await fetch(`/api/crm/team/${row.id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ active: !row.active }) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || t.toast.failed);
      await load(); notify(t.toast.updated);
    } catch (cause) { setError(cause instanceof Error ? cause.message : t.toast.failed); }
  }

  const allowedSections = ["leads", "customers", "products", "quotations", "orders", "tasks", "reports"];
  if (!allowedSections.includes(section)) return <div className="crm-empty-state"><span className="crm-eyebrow">404 / CRM</span><h1>{t.common.empty}</h1><a href="/crm">{t.nav.dashboard}<ArrowUpRight size={14} /></a></div>;

  return <div className={`crm-module ${rtl ? "crm-local-rtl" : ""}`}>
    {section === "reports" ? <div className="crm-page-heading"><div><span className="crm-eyebrow">REPORTS / DEMONSTRATION DATA</span><h1>{sectionTitle()}</h1><p>{t.reports.subtitle}</p></div><button className="crm-button crm-button-secondary" onClick={exportCSV}><ArrowDownToLine size={15} />{t.reports.export}</button></div>
      : <div className="crm-page-heading"><div><span className="crm-eyebrow">{section.toUpperCase()} / MERIDIAN CRM</span><h1>{sectionTitle()}</h1><p>{textForSection?.subtitle ?? t.common.overview}</p></div>{allowWrite && section !== "settings" && <div className="heading-actions">{section === "orders" && <button className="crm-button crm-button-secondary" onClick={() => { setOrderForm({ customerId: "", quotationId: lookups.quotations[0]?.id ?? "", mode: "convert" }); setModal("order"); }}><FilePlus2 size={15} />{textForSection?.convert}</button>}{section === "leads" && <div className="view-switch"><button className={view === "table" ? "selected" : ""} onClick={() => setView("table")} aria-label={t.common.overview}><List size={15} /></button><button className={view === "board" ? "selected" : ""} onClick={() => setView("board")} aria-label={t.leads.board}><LayoutGrid size={15} /></button></div>}<button className="crm-button crm-button-primary" onClick={openNew}>{section === "inventory" ? <ArrowDownUp size={15} /> : <Plus size={15} />}{section === "inventory" ? textForSection?.adjust : textForSection?.new}</button></div>}</div>}

    {section === "settings" ? <SettingsPanel t={t} categories={rows} settingsTax={settingsTax} setSettingsTax={setSettingsTax} saveTax={saveTax} categoryForm={categoryForm} setCategoryForm={setCategoryForm} categoryEdit={categoryEdit} setCategoryEdit={setCategoryEdit} saveCategory={saveCategory} categorySaving={categorySaving} loading={loading} /> : section === "reports" ? <ReportsPanel t={t} report={report} locale={locale} onExport={exportCSV} /> : <>
      <div className="module-toolbar"><div className="module-search"><Search size={15} /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder={t.common.search} aria-label={t.common.search} /></div><div className="toolbar-filters"><label><SlidersHorizontal size={14} /><select value={filter} onChange={(event) => setFilter(event.target.value)}><option value="all">{t.common.all} {section === "products" ? t.common.category : t.common.status}</option>{section === "products" ? lookups.categories.map((category) => <option value={category.id} key={category.id}>{rtl ? category.nameAr : category.name}</option>) : section === "inventory" ? <option value="low">{t.inventory.low}</option> : (statusFilters[section] ?? []).map((status) => <option value={status} key={status}>{statusLabel(status, t)}</option>)}</select><ChevronDown size={12} /></label><label><ArrowDownUp size={13} /><select value={sort} onChange={(event) => setSort(event.target.value)}><option value="updated">{rtl ? "الأحدث" : "Most recent"}</option>{section === "leads" && <><option value="company">{rtl ? "اسم الشركة" : "Company name"}</option><option value="priority">{rtl ? "الأولوية" : "Priority"}</option><option value="due">{rtl ? "المتابعة" : "Follow-up date"}</option></>}{section === "tasks" && <option value="due">{rtl ? "موعد الاستحقاق" : "Due date"}</option>}{section === "inventory" && <option value="stock">{rtl ? "أقل مخزون" : "Lowest stock"}</option>}</select><ChevronDown size={12} /></label></div><button className="toolbar-export" onClick={exportCSV}><ArrowDownToLine size={14} /><span>{rtl ? "تصدير" : "Export"}</span></button></div>
      {error && <div className="crm-alert"><span>{error}</span><button onClick={() => { setError(""); load(); }}>{t.common.retry}</button><button className="alert-close" onClick={() => setError("")} aria-label={t.common.close}><X size={14} /></button></div>}
      {loading ? <div className="crm-loading"><LoaderCircle size={20} />{t.common.loading}</div> : view === "board" && section === "leads" ? <PipelineBoard rows={filtered} t={t} locale={locale} onStatus={updateStatus} onOpen={openDetail} /> : <div className="crm-table-panel"><div className="table-topline"><div><strong>{filtered.length}</strong><span>{section === "products" ? t.nav.products : t.nav[section as keyof typeof t.nav]}</span></div>{section === "quotations" && <span className="table-hint">{t.quotations.accepted}</span>}{section === "inventory" && <span className="table-hint">{t.inventory.low}: {rows.filter((row) => row.stockQuantity <= row.lowStockAt).length}</span>}</div><div className="crm-table-scroll"><table className="crm-table"><thead><tr>{config?.columns.map((column) => <th key={column}>{keyLabel(column, t, locale)}</th>)}<th>{t.common.actions}</th></tr></thead><tbody>{visibleRows.map((row) => <tr key={row.id}>{config?.columns.map((column) => <td key={column}>{renderCell(row, column)}</td>)}<td><div className="row-actions"><button onClick={() => openDetail(row)} aria-label={t.common.view}><Eye size={15} /></button>{allowWrite && section !== "inventory" && (section !== "team" || canEditTeam) && <button onClick={() => section === "team" ? setTeamActive(row) : openEdit(row)} aria-label={section === "team" ? t.common.status : t.common.edit}>{section === "team" ? <Check size={15} /> : <SlidersHorizontal size={14} />}</button>}{allowWrite && section === "leads" && <button className="row-delete" onClick={() => setConfirming(row)} aria-label={t.common.delete}><Trash2 size={14} /></button>}{section === "quotations" && <a href={`/crm/quotations/${row.id}/print${rtl ? "?lang=ar" : ""}`} target="_blank" aria-label={t.common.print}><Printer size={14} /></a>}{section === "orders" && <a href={`/crm/orders/${row.id}/print${rtl ? "?lang=ar" : ""}`} target="_blank" aria-label={t.common.print}><Printer size={14} /></a>}</div></td></tr>)}{visibleRows.length === 0 && <tr><td colSpan={(config?.columns.length ?? 1) + 1} className="table-empty"><span className="empty-icon"><PackageCheck size={20} /></span><strong>{t.common.empty}</strong><small>{search ? t.common.search : t.common.overview}</small></td></tr>}</tbody></table></div><div className="table-pagination"><span>{t.common.page} {page} {t.common.of} {pages} · {filtered.length} {rtl ? "سجلاً" : "records"}</span><div><button onClick={() => setPage((value) => Math.max(1, value - 1))} disabled={page <= 1}>{rtl ? "التالي" : "Previous"}</button><button onClick={() => setPage((value) => Math.min(pages, value + 1))} disabled={page >= pages}>{rtl ? "السابق" : "Next"}</button></div></div></div>}
      {section === "inventory" && !loading && <StockMovements rows={rows} t={t} locale={locale} />}
    </>}

    {toast && <div className="crm-toast"><span><Check size={14} /></span>{toast}</div>}

    {modal === "record" && <Modal title={`${editing ? t.common.edit : t.common.create} ${section === "team" ? t.nav.team : t.nav[section as keyof typeof t.nav]}`} close={() => setModal(null)}><form className="crm-form" onSubmit={saveRecord}><div className="crm-form-grid">{currentFields().map((field) => <FormField key={field.name} field={field} value={form[field.name] ?? ""} onChange={(value) => onFormChange(field.name, value)} lookup={lookups} locale={locale} t={t} />)}</div><div className="modal-actions"><button type="button" className="crm-button crm-button-secondary" onClick={() => setModal(null)}>{t.common.cancel}</button><button type="submit" className="crm-button crm-button-primary" disabled={saving}>{saving ? <LoaderCircle size={15} /> : <Check size={15} />}{editing ? t.common.save : t.common.create}</button></div></form></Modal>}

    {modal === "quote" && <Modal title={t.quotations.new} close={() => setModal(null)}><form className="crm-form" onSubmit={saveQuote}><div className="crm-form-grid"><label className="crm-field"><span>{t.common.customer} *</span><select required value={quoteForm.customerId} onChange={(event) => setQuoteForm((old) => ({ ...old, customerId: event.target.value }))}><option value="">—</option>{lookups.customers.map((customer) => <option key={customer.id} value={customer.id}>{customer.companyName}</option>)}</select></label><label className="crm-field"><span>{t.fields.expiresAt} *</span><input type="datetime-local" required value={quoteForm.expiresAt} onChange={(event) => setQuoteForm((old) => ({ ...old, expiresAt: event.target.value }))} /></label><div className="quote-lines-field"><div className="quote-lines-head"><span>{t.common.product}</span><span>{t.common.quantity}</span></div>{quoteLines.map((line, index) => <div className="quote-line" key={index}><select required value={line.productId} onChange={(event) => updateQuoteLine(index, "productId", event.target.value)}><option value="">—</option>{lookups.products.map((product) => <option key={product.id} value={product.id}>{product.sku} · {product.name} ({sar(product.wholesalePrice, locale)})</option>)}</select><input type="number" min={1} required value={line.quantity} onChange={(event) => updateQuoteLine(index, "quantity", event.target.value)} /><button type="button" onClick={() => setQuoteLines((old) => old.filter((_, i) => i !== index))} disabled={quoteLines.length <= 1} aria-label={t.common.delete}><X size={14} /></button></div>)}<button className="inline-add" type="button" onClick={() => setQuoteLines((old) => [...old, defaultQuoteLine()])}><Plus size={14} />{rtl ? "إضافة منتج" : "Add product"}</button></div><label className="crm-field"><span>{t.fields.discount}</span><input type="number" min="0" step="0.01" value={quoteForm.discount} onChange={(event) => setQuoteForm((old) => ({ ...old, discount: event.target.value }))} /></label><label className="crm-field"><span>{t.common.status}</span><input value={`${settingsTax}% · ${rtl ? "ضريبة قابلة للإعداد" : "Configurable tax"}`} disabled /></label><label className="crm-field crm-field-wide"><span>{t.common.notes}</span><textarea rows={2} value={quoteForm.notes} onChange={(event) => setQuoteForm((old) => ({ ...old, notes: event.target.value }))} /></label><div className="quote-total-preview"><span>{rtl ? "المجموع التقديري" : "Estimated total"}<small>{t.common.sample}</small></span><strong>{sar(quoteTotal(), locale)}</strong></div></div><div className="modal-actions"><button type="button" className="crm-button crm-button-secondary" onClick={() => setModal(null)}>{t.common.cancel}</button><button type="submit" className="crm-button crm-button-primary" disabled={saving || !lookups.products.length || !lookups.customers.length}>{saving ? <LoaderCircle size={15} /> : <FileText size={15} />}{t.common.create}</button></div></form></Modal>}

    {modal === "order" && <Modal title={t.orders.new} close={() => setModal(null)}><form className="crm-form" onSubmit={saveOrder}><div className="order-mode"><button type="button" className={orderForm.mode === "convert" ? "selected" : ""} onClick={() => setOrderForm((old) => ({ ...old, mode: "convert" }))}>{t.orders.convert}</button><button type="button" className={orderForm.mode === "manual" ? "selected" : ""} onClick={() => setOrderForm((old) => ({ ...old, mode: "manual" }))}>{rtl ? "إنشاء يدوي" : "Manual order"}</button></div>{orderForm.mode === "convert" ? <label className="crm-field"><span>{t.nav.quotations}</span><select required value={orderForm.quotationId} onChange={(event) => setOrderForm((old) => ({ ...old, quotationId: event.target.value }))}><option value="">—</option>{lookups.quotations.filter((quote) => !quote.order).map((quote) => <option key={quote.id} value={quote.id}>{quote.reference} · {quote.customer?.companyName} · {sar(quote.total, locale)}</option>)}</select></label> : <div className="crm-form-grid"><label className="crm-field crm-field-wide"><span>{t.common.customer}</span><select required value={orderForm.customerId} onChange={(event) => setOrderForm((old) => ({ ...old, customerId: event.target.value }))}><option value="">—</option>{lookups.customers.map((customer) => <option key={customer.id} value={customer.id}>{customer.companyName}</option>)}</select></label><div className="quote-lines-field"><div className="quote-lines-head"><span>{t.common.product}</span><span>{t.common.quantity}</span></div>{quoteLines.map((line, index) => <div className="quote-line" key={index}><select required value={line.productId} onChange={(event) => updateQuoteLine(index, "productId", event.target.value)}><option value="">—</option>{lookups.products.map((product) => <option key={product.id} value={product.id}>{product.sku} · {product.name}</option>)}</select><input type="number" min={1} required value={line.quantity} onChange={(event) => updateQuoteLine(index, "quantity", event.target.value)} /><button type="button" onClick={() => setQuoteLines((old) => old.filter((_, i) => i !== index))} disabled={quoteLines.length <= 1}><X size={14} /></button></div>)}<button className="inline-add" type="button" onClick={() => setQuoteLines((old) => [...old, defaultQuoteLine()])}><Plus size={14} />{rtl ? "إضافة منتج" : "Add product"}</button></div></div>}<p className="form-helper">{orderForm.mode === "convert" ? t.quotations.accepted : t.common.sample}</p><div className="modal-actions"><button type="button" className="crm-button crm-button-secondary" onClick={() => setModal(null)}>{t.common.cancel}</button><button type="submit" className="crm-button crm-button-primary" disabled={saving}>{saving ? <LoaderCircle size={15} /> : <FilePlus2 size={15} />}{t.common.create}</button></div></form></Modal>}

    {modal === "inventory" && <Modal title={t.inventory.adjust} close={() => setModal(null)}><form className="crm-form" onSubmit={saveInventory}><div className="crm-form-grid"><label className="crm-field crm-field-wide"><span>{t.common.product}</span><select required value={inventoryForm.productId} onChange={(event) => setInventoryForm((old) => ({ ...old, productId: event.target.value }))}><option value="">—</option>{lookups.products.map((product) => <option key={product.id} value={product.id}>{product.sku} · {product.name} · {product.stockQuantity} {product.unit}</option>)}</select></label><label className="crm-field"><span>{rtl ? "الكمية (+ / −)" : "Quantity (+ / −)"}</span><input type="number" required step="1" value={inventoryForm.quantity} onChange={(event) => setInventoryForm((old) => ({ ...old, quantity: event.target.value }))} /></label><label className="crm-field"><span>{t.fields.reference}</span><input value={inventoryForm.reference} onChange={(event) => setInventoryForm((old) => ({ ...old, reference: event.target.value }))} /></label><label className="crm-field crm-field-wide"><span>{t.fields.reason}</span><input required value={inventoryForm.reason} onChange={(event) => setInventoryForm((old) => ({ ...old, reason: event.target.value }))} /></label></div><div className="modal-actions"><button type="button" className="crm-button crm-button-secondary" onClick={() => setModal(null)}>{t.common.cancel}</button><button type="submit" className="crm-button crm-button-primary" disabled={saving}>{saving ? <LoaderCircle size={15} /> : <ArrowDownUp size={15} />}{t.common.save}</button></div></form></Modal>}

    {modal === "detail" && detail && <Modal title={detail.companyName ?? detail.reference ?? detail.name ?? detail.title ?? detail.sku ?? t.common.view} close={() => setModal(null)}><DetailView section={section} row={detail} t={t} locale={locale} userRole={user?.role} onEdit={() => { setModal(null); openEdit(detail); }} onStatus={(value) => updateStatus(detail, value)} onConvert={() => convertLead(detail)} saving={saving} /></Modal>}

    {confirming && <Modal title={t.common.delete} close={() => setConfirming(null)} compact><div className="confirm-copy"><span className="confirm-icon"><Trash2 size={20} /></span><p>{t.common.confirmDelete}</p><strong>{confirming.companyName}</strong></div><div className="modal-actions"><button className="crm-button crm-button-secondary" onClick={() => setConfirming(null)}>{t.common.cancel}</button><button className="crm-button crm-button-danger" onClick={archiveLead}>{t.common.delete}<Trash2 size={14} /></button></div></Modal>}
  </div>;
}

function FormField({ field, value, onChange, lookup, locale, t }: { field: Field; value: string | boolean; onChange: (value: string | boolean) => void; lookup: { customers: Row[]; products: Row[]; categories: Row[]; team: Row[] }; locale: Locale; t: ReturnType<typeof crmMessages> }) {
  const label = keyLabel(field.name, t, locale);
  if (field.type === "checkbox") return <label className="crm-checkbox-field"><input type="checkbox" checked={Boolean(value)} onChange={(event) => onChange(event.target.checked)} /><span>{label}</span></label>;
  return <label className={`crm-field ${field.wide ? "crm-field-wide" : ""}`}><span>{label}{field.required && " *"}</span>{field.type === "select" ? <select required={field.required} value={String(value)} onChange={(event) => onChange(event.target.value)}><option value="">—</option>{getOptions(field.name, lookup, locale, field.options).map(([option, textValue]) => <option key={option} value={option}>{textValue}</option>)}</select> : field.type === "textarea" ? <textarea rows={3} required={field.required} value={String(value)} onChange={(event) => onChange(event.target.value)} /> : <input type={field.type ?? "text"} required={field.required} min={field.min} value={String(value)} onChange={(event) => onChange(event.target.value)} placeholder={field.placeholder} autoComplete={field.type === "password" ? "new-password" : "off"} />}</label>;
}

function Modal({ title, close, children, compact = false }: { title: string; close: () => void; children: React.ReactNode; compact?: boolean }) {
  return <div className="crm-modal-scrim" onMouseDown={(event) => { if (event.target === event.currentTarget) close(); }}><section className={`crm-modal ${compact ? "crm-modal-compact" : ""}`} role="dialog" aria-modal="true" aria-label={title}><header className="crm-modal-head"><div><span className="crm-eyebrow">MERIDIAN / CRM</span><h2>{title}</h2></div><button onClick={close} aria-label="Close"><X size={18} /></button></header><div className="crm-modal-body">{children}</div></section></div>;
}

function PipelineBoard({ rows, t, locale, onStatus, onOpen }: { rows: Row[]; t: ReturnType<typeof crmMessages>; locale: Locale; onStatus: (row: Row, status: string) => void; onOpen: (row: Row) => void }) {
  const groups = stages.slice(0, 6);
  return <div className="pipeline-wrap"><div className="pipeline-board">{groups.map((stage) => { const matching = rows.filter((row) => row.status === stage); return <section className="pipeline-column" key={stage}><header><span className={`pipeline-stage-dot dot-${statusColor[stage]}`} /><strong>{statusLabel(stage, t)}</strong><small>{matching.length}</small></header><div className="pipeline-cards">{matching.map((row) => <article className="pipeline-card" key={row.id}><button className="pipeline-card-title" onClick={() => onOpen(row)}>{row.companyName}</button><span>{row.contactName}</span><div className="pipeline-card-foot"><span className={`crm-badge badge-${statusColor[row.priority]}`}>{statusLabel(row.priority, t)}</span><select value={row.status} onChange={(event) => onStatus(row, event.target.value)} aria-label={t.common.status}>{stages.map((option) => <option value={option} key={option}>{statusLabel(option, t)}</option>)}</select></div>{row.assignedTo?.name && <small className="pipeline-assignee">{row.assignedTo.name}</small>}</article>)}{!matching.length && <div className="pipeline-empty">{locale === "ar" ? "لا يوجد عملاء في هذه المرحلة" : "No leads in this stage"}</div>}</div></section>; })}</div></div>;
}

function StockMovements({ rows, t, locale }: { rows: Row[]; t: ReturnType<typeof crmMessages>; locale: Locale }) {
  const movements = rows.flatMap((product) => (product.stockMovements ?? []).map((movement: Row) => ({ ...movement, productName: product.name, sku: product.sku }))).sort((a: Row, b: Row) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()).slice(0, 8);
  return <section className="crm-panel stock-movements"><div className="panel-heading"><div><span className="crm-eyebrow">INVENTORY / HISTORY</span><h2>{t.inventory.movements}</h2></div></div><div className="crm-table-scroll"><table className="crm-table"><thead><tr><th>{t.common.product}</th><th>{t.common.date}</th><th>{t.fields.reason}</th><th>{t.common.quantity}</th><th>{t.fields.reference}</th></tr></thead><tbody>{movements.map((movement: Row) => <tr key={movement.id}><td><strong>{movement.productName}</strong><small className="cell-subtext">{movement.sku}</small></td><td>{dateValue(movement.createdAt, locale, true)}</td><td>{movement.reason}</td><td><span className={movement.quantity > 0 ? "movement-positive" : "movement-negative"}>{movement.quantity > 0 ? "+" : ""}{movement.quantity}</span></td><td>{text(movement.reference)}</td></tr>)}{!movements.length && <tr><td colSpan={5} className="table-empty">{t.common.empty}</td></tr>}</tbody></table></div></section>;
}

function DetailView({ section, row, t, locale, userRole, onEdit, onStatus, onConvert, saving }: { section: string; row: Row; t: ReturnType<typeof crmMessages>; locale: Locale; userRole?: string; onEdit: () => void; onStatus: (status: string) => void; onConvert: () => void; saving: boolean }) {
  const infoFields: Record<string, string[]> = {
    leads: ["companyName", "contactName", "email", "phone", "city", "country", "source", "status", "priority", "followUpAt", "customer", "notes"],
    customers: ["companyName", "contactName", "email", "phone", "whatsapp", "country", "city", "businessType", "taxRegistration", "address", "notes"],
    products: ["sku", "name", "category", "unit", "wholesalePrice", "moq", "stockQuantity", "lowStockAt", "active"],
    quotations: ["reference", "customer", "status", "subtotal", "discount", "taxRate", "taxAmount", "total", "expiresAt", "notes"],
    orders: ["reference", "customer", "status", "subtotal", "total", "quotation", "createdAt"],
    tasks: ["title", "customer", "status", "priority", "assignedTo", "dueAt", "description"],
    team: ["name", "email", "role", "active", "createdAt"],
  };
  const fields = infoFields[section] ?? Object.keys(row).slice(0, 12);
  function fieldValue(key: string) {
    if (key === "category") return locale === "ar" ? row.category?.nameAr : row.category?.name;
    if (["customer", "assignedTo", "order", "quotation"].includes(key)) return row[key]?.companyName ?? row[key]?.name ?? row[key]?.reference ?? "—";
    if (key === "status" || key === "priority") return statusLabel(row[key], t);
    if (key === "role") return (t.roles as Record<string, string>)[row[key]] ?? row[key];
    if (["expiresAt", "followUpAt", "createdAt", "dueAt"].includes(key)) return dateValue(row[key], locale, key === "dueAt");
    if (["subtotal", "total", "discount", "taxAmount", "wholesalePrice"].includes(key)) return sar(row[key], locale);
    if (key === "taxRate") return `${text(row[key])}%`;
    if (key === "active") return row.active ? t.team.active : t.team.inactive;
    return text(row[key]);
  }
  const orderTransitions: Record<string, string[]> = { PENDING: ["PENDING", "CONFIRMED", "CANCELLED"], CONFIRMED: ["CONFIRMED", "PROCESSING", "CANCELLED"], PROCESSING: ["PROCESSING", "DISPATCHED", "CANCELLED"], DISPATCHED: ["DISPATCHED", "DELIVERED"], DELIVERED: ["DELIVERED"], CANCELLED: ["CANCELLED"] };
  const quoteTransitions: Record<string, string[]> = { DRAFT: ["DRAFT", "SENT"], SENT: ["SENT", "ACCEPTED", "REJECTED", "EXPIRED"], ACCEPTED: ["ACCEPTED"], REJECTED: ["REJECTED"], EXPIRED: ["EXPIRED"] };
  const statusOptions = section === "leads" ? stages : section === "quotations" ? quoteTransitions[row.status] ?? quoteStatuses : section === "orders" ? orderTransitions[row.status] ?? orderStatuses : section === "tasks" ? taskStatuses : [];
  return <div className="detail-view">
    <div className="detail-grid">{fields.map((field) => <div className="detail-field" key={field}><span>{keyLabel(field, t, locale)}</span><strong>{fieldValue(field)}</strong></div>)}</div>
    {row.items?.length > 0 && <div className="detail-subsection"><div className="detail-subhead"><span className="crm-eyebrow">{t.common.product}</span>{row.reference && <strong>{row.reference}</strong>}</div><div className="crm-table-scroll"><table className="crm-table detail-items-table"><thead><tr><th>{t.common.product}</th><th>{t.common.quantity}</th><th>{t.common.price}</th><th>{t.common.amount}</th></tr></thead><tbody>{row.items.map((item: Row) => <tr key={item.id}><td><strong>{item.name}</strong><small className="cell-subtext">{item.sku}</small></td><td>{item.quantity}</td><td>{sar(item.unitPrice, locale)}</td><td>{sar(item.lineTotal, locale)}</td></tr>)}</tbody></table></div></div>}
    {row.leads?.length > 0 && <div className="detail-subsection"><div className="crm-eyebrow">{t.nav.leads}</div>{row.leads.map((lead: Row) => <div className="history-row" key={lead.id}><span>{statusLabel(lead.status, t)}</span><strong>{lead.companyName}</strong><time>{dateValue(lead.createdAt, locale)}</time></div>)}</div>}
    {row.quotations?.length > 0 && <div className="detail-subsection"><div className="crm-eyebrow">{t.nav.quotations}</div>{row.quotations.map((quote: Row) => <div className="history-row" key={quote.id}><span className={`crm-badge badge-${statusColor[quote.status]}`}>{statusLabel(quote.status, t)}</span><strong>{quote.reference}</strong><time>{sar(quote.total, locale)}</time><a href={`/crm/quotations/${quote.id}/print${locale === "ar" ? "?lang=ar" : ""}`} target="_blank"><Printer size={13} /></a></div>)}</div>}
    {row.orders?.length > 0 && <div className="detail-subsection"><div className="crm-eyebrow">{t.nav.orders}</div>{row.orders.map((order: Row) => <div className="history-row" key={order.id}><span className={`crm-badge badge-${statusColor[order.status]}`}>{statusLabel(order.status, t)}</span><strong>{order.reference}</strong><time>{sar(order.total, locale)}</time></div>)}</div>}
    {row.history?.length > 0 && <div className="detail-subsection"><div className="crm-eyebrow">{t.nav.orders} / {locale === "ar" ? "سجل الحالة" : "STATUS HISTORY"}</div>{row.history.map((item: Row) => <div className="history-row" key={item.id}><span className={`crm-badge badge-${statusColor[item.status]}`}>{statusLabel(item.status, t)}</span><strong>{item.note || "—"}</strong><time>{dateValue(item.createdAt, locale, true)}</time></div>)}</div>}
    {row.activities?.length > 0 && <div className="detail-subsection"><div className="crm-eyebrow">{t.dashboard.recentActivity}</div>{row.activities.map((activity: Row) => <div className="history-row" key={activity.id}><span>{activity.user?.name || "Meridian"}</span><strong>{activity.title}</strong><time>{dateValue(activity.createdAt, locale, true)}</time></div>)}</div>}
    {row.stockMovements?.length > 0 && <div className="detail-subsection"><div className="crm-eyebrow">{t.inventory.movements}</div>{row.stockMovements.map((movement: Row) => <div className="history-row" key={movement.id}><span className={movement.quantity > 0 ? "movement-positive" : "movement-negative"}>{movement.quantity > 0 ? "+" : ""}{movement.quantity}</span><strong>{movement.reason}</strong><time>{dateValue(movement.createdAt, locale, true)}</time></div>)}</div>}
    <div className="detail-actions">{statusOptions.length > 0 && <label className="crm-field"><span>{t.common.status}</span><select value={row.status} onChange={(event) => onStatus(event.target.value)}>{statusOptions.map((status) => <option value={status} key={status}>{statusLabel(status, t)}</option>)}</select></label>}{section === "leads" && !row.customerId && row.status !== "LOST" && userRole !== "OPERATIONS_STAFF" && <button className="crm-button crm-button-primary" onClick={onConvert} disabled={saving}><CirclePlus size={14} />{locale === "ar" ? "تحويل إلى عميل" : "Convert to customer"}</button>}{section === "quotations" && <a className="crm-button crm-button-secondary" href={`/crm/quotations/${row.id}/print${locale === "ar" ? "?lang=ar" : ""}`} target="_blank"><Printer size={14} />{t.common.print}</a>}{section === "orders" && <a className="crm-button crm-button-secondary" href={`/crm/orders/${row.id}/print${locale === "ar" ? "?lang=ar" : ""}`} target="_blank"><Printer size={14} />{t.common.print}</a>}{userRole !== "OPERATIONS_STAFF" && ["leads", "customers", "products", "tasks"].includes(section) && <button className="crm-button crm-button-secondary" onClick={onEdit}>{t.common.edit}</button>}</div>
  </div>;
}

function SettingsPanel({ t, categories, settingsTax, setSettingsTax, saveTax, categoryForm, setCategoryForm, categoryEdit, setCategoryEdit, saveCategory, categorySaving, loading }: { t: ReturnType<typeof crmMessages>; categories: Row[]; settingsTax: string; setSettingsTax: (value: string) => void; saveTax: (event: React.FormEvent<HTMLFormElement>) => void; categoryForm: { name: string; nameAr: string; description: string; image: string }; setCategoryForm: (value: (current: { name: string; nameAr: string; description: string; image: string }) => { name: string; nameAr: string; description: string; image: string }) => void; categoryEdit: Row | null; setCategoryEdit: (row: Row | null) => void; saveCategory: (event: React.FormEvent<HTMLFormElement>) => void; categorySaving: boolean; loading: boolean }) {
  function editCategory(row: Row) { setCategoryEdit(row); setCategoryForm(() => ({ name: row.name, nameAr: row.nameAr, description: row.description ?? "", image: row.image ?? "" })); }
  return <div className="settings-layout">
    <section className="crm-panel settings-card"><div className="panel-heading"><div><span className="crm-eyebrow">QUOTATION / TAX</span><h2>{t.settings.taxRate}</h2></div><span className="settings-glyph">%</span></div><p className="settings-help">{t.settings.taxHelp}</p><form className="tax-form" onSubmit={saveTax}><label className="crm-field"><span>{t.fields.taxRate}</span><input type="number" min="0" max="100" step="0.01" required value={settingsTax} onChange={(event) => setSettingsTax(event.target.value)} /></label><button className="crm-button crm-button-primary" disabled={categorySaving}>{categorySaving ? <LoaderCircle size={15} /> : <Check size={15} />}{t.common.save}</button></form><div className="settings-sample-note">{t.common.sample} · {settingsTax}%</div></section>
    <section className="crm-panel settings-card"><div className="panel-heading"><div><span className="crm-eyebrow">CATALOGUE / CONFIGURATION</span><h2>{t.settings.categories}</h2></div><span className="settings-glyph"><PackageCheck size={18} /></span></div><div className="category-admin-list">{loading ? <div className="crm-loading">{t.common.loading}</div> : categories.map((category) => <div className="category-admin-row" key={category.id}><div><strong>{category.name}</strong><span>{category.nameAr} · {category._count?.products ?? 0} {t.nav.products}</span></div><button onClick={() => editCategory(category)}>{t.common.edit}</button><button className={`category-active ${category.active ? "" : "inactive"}`} title={category.active ? t.team.active : t.team.inactive} onClick={async () => { await fetch(`/api/crm/categories/${category.id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ active: !category.active }) }); window.location.reload(); }}>{category.active ? "●" : "○"}</button></div>)}{!categories.length && <div className="table-empty">{t.common.empty}</div>}</div></section>
    <section className="crm-panel settings-card category-form-card"><div className="panel-heading"><div><span className="crm-eyebrow">CATALOGUE / {categoryEdit ? "EDIT" : "NEW"}</span><h2>{categoryEdit ? t.common.edit : t.settings.addCategory}</h2></div>{categoryEdit && <button className="text-icon-button" onClick={() => { setCategoryEdit(null); setCategoryForm(() => ({ name: "", nameAr: "", description: "", image: "" })); }}><X size={15} /></button>}</div><form className="crm-form" onSubmit={saveCategory}><div className="crm-form-grid"><label className="crm-field"><span>{t.settings.categoryName} *</span><input required value={categoryForm.name} onChange={(event) => setCategoryForm((old) => ({ ...old, name: event.target.value }))} /></label><label className="crm-field"><span>{t.settings.categoryNameAr} *</span><input required dir="rtl" value={categoryForm.nameAr} onChange={(event) => setCategoryForm((old) => ({ ...old, nameAr: event.target.value }))} /></label><label className="crm-field"><span>{t.fields.description}</span><input value={categoryForm.description} onChange={(event) => setCategoryForm((old) => ({ ...old, description: event.target.value }))} /></label><label className="crm-field"><span>{t.fields.image}</span><input value={categoryForm.image} onChange={(event) => setCategoryForm((old) => ({ ...old, image: event.target.value }))} placeholder="/images/category.jpg" /></label></div><div className="modal-actions"><button type="submit" className="crm-button crm-button-primary" disabled={categorySaving}>{categorySaving ? <LoaderCircle size={15} /> : <CirclePlus size={15} />}{categoryEdit ? t.common.save : t.settings.addCategory}</button></div></form></section>
  </div>;
}

function ReportsPanel({ t, report, locale, onExport }: { t: ReturnType<typeof crmMessages>; report: Row | null; locale: Locale; onExport: () => void }) {
  const statusData = (report?.leadStatuses ?? []).map((row: Row) => ({ name: statusLabel(row.status, t), total: row._count?._all ?? row._count ?? 0, status: row.status }));
  const sourceData = (report?.sources ?? []).map((row: Row) => ({ name: row.source, total: row._count?._all ?? row._count ?? 0 }));
  const colors = ["#627b6a", "#a98c63", "#71819a", "#8a7399", "#c3914f", "#ab7670", "#a2aa9e"];
  return <div className="reports-layout"><section className="report-total-card"><span className="crm-eyebrow">ORDER VALUE / SAMPLE DATA</span><strong>{sar(report?.sales ?? 0, locale)}</strong><span>{t.reports.salesTotal}</span><div className="report-total-footer"><span><FileText size={15} />{report?.orderCount ?? 0} {t.nav.orders}</span><button onClick={onExport}><ArrowDownToLine size={14} />{t.reports.export}</button></div></section><section className="crm-panel report-chart-card"><div className="panel-heading"><div><span className="crm-eyebrow">PIPELINE / CURRENT RECORDS</span><h2>{t.reports.leadBreakdown}</h2></div></div><div className="report-chart">{statusData.length ? <ResponsiveContainer width="100%" height="100%"><BarChart data={statusData} margin={{ top: 9, right: 12, left: -21, bottom: 0 }}><CartesianGrid stroke="#e8e9e2" vertical={false} /><XAxis dataKey="name" axisLine={false} tickLine={false} interval={0} angle={-18} textAnchor="end" height={48} tick={{ fill: "#818a81", fontSize: 9 }} /><YAxis allowDecimals={false} axisLine={false} tickLine={false} tick={{ fill: "#818a81", fontSize: 9 }} /><Tooltip contentStyle={{ border: "1px solid #e3e5dd", borderRadius: 2, fontSize: 11 }} /><Bar dataKey="total" radius={[3,3,0,0]}>{statusData.map((row: Row, index: number) => <Cell key={row.status} fill={colors[index % colors.length]} />)}</Bar></BarChart></ResponsiveContainer> : <div className="panel-empty">{report ? t.common.noData : t.common.loading}</div>}</div></section><section className="crm-panel report-sources"><div className="panel-heading"><div><span className="crm-eyebrow">ACQUISITION / CURRENT RECORDS</span><h2>{t.reports.sources}</h2></div></div><div className="source-list">{sourceData.map((source: Row, index: number) => <div className="source-row" key={source.name}><span className="source-color" style={{ background: colors[index % colors.length] }} /><strong>{source.name}</strong><div className="source-track"><i style={{ width: `${Math.max(4, source.total / Math.max(...sourceData.map((item: Row) => item.total), 1) * 100)}%`, background: colors[index % colors.length] }} /></div><span>{source.total}</span></div>)}{report && !sourceData.length && <div className="panel-empty">{t.common.noData}</div>}</div></section></div>;
}
