"use client";

import { useEffect, useState } from "react";
import { Activity, ArrowDownRight, ArrowUpRight, BarChart3, CircleDollarSign, ClipboardCheck, Clock3, FileText, Target, UserRoundPlus, UsersRound } from "lucide-react";
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { useCrmLocale } from "@/components/crm-shell";
import { crmMessages } from "@/src/lib/crm-i18n";
import type { Locale } from "@/src/lib/i18n";

type DashboardData = {
  metrics: { totalLeads: number; newLeads: number; qualifiedLeads: number; activeCustomers: number; pendingQuotes: number; confirmedOrders: number; totalSales: number; conversionRate: number };
  chart: { month: string; sales: number; leads: number }[];
  activities: { id: string; title: string; details: string | null; kind: string; createdAt: string; user: { name: string } | null; customer: { companyName: string } | null }[];
  tasks: { id: string; title: string; status: string; priority: string; dueAt: string; assignedTo: { name: string } | null; customer: { companyName: string } | null }[];
};

const icons = [UserRoundPlus, Activity, Target, UsersRound, FileText, ClipboardCheck, CircleDollarSign, BarChart3];
const metricKeys = ["totalLeads", "newEnquiries", "qualifiedLeads", "activeCustomers", "pendingQuotes", "confirmedOrders", "totalSales", "conversionRate"] as const;
const dataKeys = ["totalLeads", "newLeads", "qualifiedLeads", "activeCustomers", "pendingQuotes", "confirmedOrders", "totalSales", "conversionRate"] as const;
const arabicMonths: Record<string, string> = { Jan: "يناير", Feb: "فبراير", Mar: "مارس", Apr: "أبريل", May: "مايو", Jun: "يونيو", Jul: "يوليو", Aug: "أغسطس", Sep: "سبتمبر", Oct: "أكتوبر", Nov: "نوفمبر", Dec: "ديسمبر" };

function formatSar(value: number, locale: Locale) {
  return new Intl.NumberFormat(locale === "ar" ? "ar-SA" : "en-SA", { style: "currency", currency: "SAR", maximumFractionDigits: 0 }).format(value);
}

export function CrmDashboard() {
  const { locale } = useCrmLocale();
  const [range, setRange] = useState("last30");
  const [data, setData] = useState<DashboardData | null>(null);
  const [error, setError] = useState("");
  const rtl = locale === "ar";
  const t = crmMessages(locale);

  useEffect(() => {
    const query = new URLSearchParams();
    if (range !== "allTime") {
      const days = range === "last7" ? 7 : range === "last90" ? 90 : 30;
      query.set("from", new Date(Date.now() - days * 86400000).toISOString());
    }
    fetch(`/api/crm/dashboard?${query.toString()}`).then(async (response) => {
      if (!response.ok) throw new Error("Dashboard data could not be loaded.");
      return response.json();
    }).then((value) => setData(value)).catch((cause) => setError(cause instanceof Error ? cause.message : "Unable to load dashboard."));
  }, [range]);

  const metricValue = (key: typeof dataKeys[number]) => {
    if (!data) return "—";
    const value = data.metrics[key];
    if (key === "totalSales") return formatSar(value, locale);
    if (key === "conversionRate") return `${value}%`;
    return new Intl.NumberFormat(locale === "ar" ? "ar-SA" : "en").format(value);
  };

  return <div className={`crm-dashboard ${rtl ? "crm-local-rtl" : ""}`}>
    <div className="crm-page-heading dashboard-heading"><div><span className="crm-eyebrow">{t.dashboard.eyebrow}</span><h1>{t.dashboard.title}</h1><p>{t.dashboard.subtitle}</p></div><label className="date-filter"><span>{t.common.filter}</span><select value={range} onChange={(event) => setRange(event.target.value)}><option value="last7">{t.dashboard.last7}</option><option value="last30">{t.dashboard.last30}</option><option value="last90">{t.dashboard.last90}</option><option value="allTime">{t.dashboard.allTime}</option></select></label></div>
    {error && <div className="crm-alert">{error}<button onClick={() => window.location.reload()}>{t.common.retry}</button></div>}
    <section className="metric-grid" aria-label={t.dashboard.title}>
      {metricKeys.map((label, index) => { const Icon = icons[index]; const key = dataKeys[index]; return <article className={`metric-card metric-card-${index + 1}`} key={label}><div className="metric-top"><span>{t.dashboard[label]}</span><i><Icon size={16} /></i></div><strong>{metricValue(key)}</strong><small>{index === 6 ? (rtl ? "ر.س. · سجلات تجريبية" : "SAR · sample records") : t.common.overview}</small></article>; })}
    </section>

    <section className="dashboard-main-grid">
      <article className="crm-panel trend-panel"><div className="panel-heading"><div><span className="crm-eyebrow">{t.dashboard.salesTrend}</span><h2>{t.dashboard.sales}</h2></div><div className="chart-legend"><span><i className="legend-sales" />{t.dashboard.sales}</span><span><i className="legend-leads" />{t.dashboard.leads}</span></div></div>
        <div className="chart-area">{data ? <ResponsiveContainer width="100%" height="100%"><AreaChart data={data.chart} margin={{ top: 8, right: 10, left: -20, bottom: 0 }}><defs><linearGradient id="salesFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#667f6e" stopOpacity={.22} /><stop offset="90%" stopColor="#667f6e" stopOpacity={0} /></linearGradient></defs><CartesianGrid stroke="#e8e9e2" vertical={false} /><XAxis dataKey="month" axisLine={false} tickLine={false} tick={{ fill: "#919990", fontSize: 10 }} tickFormatter={(value) => rtl ? arabicMonths[value] ?? value : value} dy={9} /><YAxis yAxisId="left" axisLine={false} tickLine={false} tick={{ fill: "#919990", fontSize: 9 }} tickFormatter={(value) => value >= 1000 ? `${Math.round(value / 1000)}k` : value} /><YAxis yAxisId="right" orientation="right" hide /><Tooltip contentStyle={{ border: "1px solid #e3e5dd", borderRadius: 2, fontSize: 11, background: "#fbfaf6" }} formatter={(value, name) => [name === "sales" ? formatSar(Number(value), locale) : value, name === "sales" ? t.dashboard.sales : t.dashboard.leads]} /><Area yAxisId="left" type="monotone" dataKey="sales" stroke="#587463" strokeWidth={2} fill="url(#salesFill)" /><Area yAxisId="right" type="monotone" dataKey="leads" stroke="#b99465" strokeWidth={2} fill="none" /></AreaChart></ResponsiveContainer> : <div className="chart-skeleton" />}</div>
        <div className="panel-foot"><span><Clock3 size={13} />{locale === "ar" ? "يتم تحديث الرسم من السجلات" : "Chart reflects CRM records"}</span><span>{data?.chart.length ?? 6} {locale === "ar" ? "أشهر" : "months"}</span></div>
      </article>
      <article className="crm-panel activity-panel"><div className="panel-heading"><div><span className="crm-eyebrow">MERIDIAN / CRM</span><h2>{t.dashboard.recentActivity}</h2></div><span className="activity-total">{data?.activities.length ?? "—"}</span></div>
        <div className="activity-list">{data?.activities.map((activity) => <div className="activity-row" key={activity.id}><span className={`activity-icon activity-${activity.kind}`}><Activity size={14} /></span><div><strong>{activity.title}</strong><p>{activity.details || activity.customer?.companyName || activity.user?.name}</p></div><time>{new Date(activity.createdAt).toLocaleDateString(locale === "ar" ? "ar-SA" : "en", { month: "short", day: "numeric" })}</time></div>)}{data && !data.activities.length && <div className="panel-empty">{t.dashboard.noActivity}</div>}{!data && <div className="chart-skeleton" />}</div>
        <a className="panel-link" href="/crm/tasks">{t.dashboard.viewAll}<ArrowUpRight size={13} /></a>
      </article>
    </section>

    <section className="crm-panel tasks-panel"><div className="panel-heading"><div><span className="crm-eyebrow">{rtl ? "الفريق / الخطوات القادمة" : "TEAM / NEXT ACTIONS"}</span><h2>{t.dashboard.followUps}</h2></div><a className="panel-link" href="/crm/tasks">{t.dashboard.viewAll}<ArrowUpRight size={13} /></a></div>
      <div className="task-table-wrap"><table className="crm-table"><thead><tr><th>{t.common.name}</th><th>{t.common.customer}</th><th>{t.common.assigned}</th><th>{t.common.dueDate}</th><th>{t.common.priority}</th></tr></thead><tbody>{data?.tasks.map((task) => { const overdue = new Date(task.dueAt).getTime() < Date.now(); return <tr key={task.id}><td><span className="task-check" />{task.title}</td><td>{task.customer?.companyName ?? "—"}</td><td>{task.assignedTo?.name ?? "—"}</td><td><span className={overdue ? "overdue-date" : ""}>{new Date(task.dueAt).toLocaleDateString(locale === "ar" ? "ar-SA" : "en", { month: "short", day: "numeric" })}</span>{overdue && <small className="overdue-label">{t.dashboard.overdue}</small>}</td><td><span className={`priority-badge priority-${task.priority.toLowerCase()}`}>{t.statuses[task.priority as keyof typeof t.statuses]}</span></td></tr>; })}{data && !data.tasks.length && <tr><td colSpan={5} className="table-empty">{t.common.empty}</td></tr>}{!data && <tr><td colSpan={5} className="table-empty">{t.common.loading}</td></tr>}</tbody></table></div>
    </section>
    <div className="crm-demo-banner"><span>i</span>{locale === "ar" ? "هذه لوحة عرض تجريبية. جميع الأرقام مستمدة من سجلات البيانات التجريبية." : "Demonstration dashboard. All figures are calculated from the seeded sample records."}</div>
  </div>;
}
