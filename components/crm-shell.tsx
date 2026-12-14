"use client";

import { createContext, useContext, useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Boxes, ChartNoAxesCombined, ChevronDown, ClipboardList, FileText, LayoutDashboard, LogOut, Menu, Truck, Users, UserRoundSearch, X } from "lucide-react";
import type { Role } from "@/src/generated/prisma/client";
import { crmMessages } from "@/src/lib/crm-i18n";
import type { Locale } from "@/src/lib/i18n";

const links = [
  { key: "dashboard", href: "/crm", icon: LayoutDashboard, roles: ["SUPER_ADMIN", "SALES_MANAGER", "SALES_REPRESENTATIVE", "OPERATIONS_STAFF"] },
  { key: "leads", href: "/crm/leads", icon: UserRoundSearch, roles: ["SUPER_ADMIN", "SALES_MANAGER", "SALES_REPRESENTATIVE"] },
  { key: "customers", href: "/crm/customers", icon: Users, roles: ["SUPER_ADMIN", "SALES_MANAGER", "SALES_REPRESENTATIVE", "OPERATIONS_STAFF"] },
  { key: "products", href: "/crm/products", icon: Boxes, roles: ["SUPER_ADMIN", "SALES_MANAGER", "OPERATIONS_STAFF"] },
  { key: "quotations", href: "/crm/quotations", icon: FileText, roles: ["SUPER_ADMIN", "SALES_MANAGER", "SALES_REPRESENTATIVE"] },
  { key: "orders", href: "/crm/orders", icon: Truck, roles: ["SUPER_ADMIN", "SALES_MANAGER", "SALES_REPRESENTATIVE", "OPERATIONS_STAFF"] },
  { key: "tasks", href: "/crm/tasks", icon: ClipboardList, roles: ["SUPER_ADMIN", "SALES_MANAGER", "SALES_REPRESENTATIVE", "OPERATIONS_STAFF"] },
  { key: "reports", href: "/crm/reports", icon: ChartNoAxesCombined, roles: ["SUPER_ADMIN", "SALES_MANAGER"] },
] as const;

export type CrmUser = { id: string; name: string; email: string; role: Role };
const CrmUserContext = createContext<CrmUser | null>(null);
const CrmLocaleContext = createContext<{ locale: Locale; setLocale: (locale: Locale) => void }>({ locale: "en", setLocale: () => {} });
export function useCrmUser() { return useContext(CrmUserContext); }
export function useCrmLocale() { return useContext(CrmLocaleContext); }

export function CrmShell({ user, children }: { user: CrmUser; children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [locale, setLocale] = useState<Locale>("en");
  const [mobileOpen, setMobileOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const rtl = locale === "ar";
  const t = crmMessages(locale);
  const visibleLinks = links.filter((item) => (item.roles as readonly string[]).includes(user.role));
  const activeLink = visibleLinks.find((item) => item.href === pathname) ?? visibleLinks.find((item) => item.href === "/crm");
  const pageTitle = activeLink ? t.nav[activeLink.key as keyof typeof t.nav] : t.common.overview;

  useEffect(() => {
    const saved = window.localStorage.getItem("meridian-locale");
    if (saved === "ar" || saved === "en") setLocale(saved);
  }, []);
  useEffect(() => {
    document.documentElement.lang = locale;
    document.documentElement.dir = rtl ? "rtl" : "ltr";
    window.localStorage.setItem("meridian-locale", locale);
  }, [locale, rtl]);

  async function logout() {
    setLoggingOut(true);
    await fetch("/api/auth/logout", { method: "POST" });
    router.replace("/crm/login");
    router.refresh();
  }

  return (
    <CrmUserContext.Provider value={user}><CrmLocaleContext.Provider value={{ locale, setLocale }}><div className={`crm-app ${rtl ? "crm-rtl" : ""}`}>
      {mobileOpen && <button className="crm-mobile-scrim" onClick={() => setMobileOpen(false)} aria-label="Close navigation" />}
      <aside className={`crm-sidebar ${mobileOpen ? "mobile-open" : ""}`}>
        <a className="crm-brand" href="/crm"><span className="crm-brand-mark">M</span><span>Meridian<small>TRADING & DISTRIBUTION</small></span></a>
        <div className="crm-sidebar-kicker">PORTFOLIO / 03</div>
        <nav className="crm-nav" aria-label="CRM navigation">
          <span className="crm-nav-heading">{rtl ? "مساحة العمل" : "WORKSPACE"}</span>
          {visibleLinks.map((item) => {
            const Icon = item.icon;
            const active = pathname === item.href || (item.href !== "/crm" && pathname.startsWith(`${item.href}/`));
            return <a key={item.key} className={`crm-nav-link ${active ? "active" : ""}`} href={item.href} onClick={() => setMobileOpen(false)}><Icon size={16} strokeWidth={1.7} /><span>{t.nav[item.key as keyof typeof t.nav]}</span>{active && <i />}</a>;
          })}
        </nav>
        <div className="crm-sidebar-bottom"><div className="crm-avatar">{user.name.split(" ").map((part) => part[0]).slice(0, 2).join("")}</div><div className="crm-user-info"><strong>{user.name}</strong><span>{t.roles[user.role]}</span></div><button onClick={logout} disabled={loggingOut} aria-label={rtl ? "تسجيل الخروج" : "Sign out"}><LogOut size={15} /></button></div>
      </aside>
      <section className="crm-main">
        <header className="crm-topbar">
          <div className="crm-top-left"><button className="crm-menu-toggle" aria-label="Open navigation" onClick={() => setMobileOpen(true)}><Menu size={19} /></button><div className="crm-breadcrumb"><span>MERIDIAN</span><b>/</b><strong>{pageTitle}</strong></div></div>
          <div className="crm-top-actions"><span className="crm-demo-pill"><i />{t.common.sample}</span><button className="crm-language" onClick={() => setLocale(rtl ? "en" : "ar")}><span>{rtl ? "EN" : "ع"}</span><ChevronDown size={12} /></button><div className="crm-top-avatar" title={user.name}>{user.name.split(" ").map((part) => part[0]).slice(0, 2).join("")}</div></div>
        </header>
        <main className="crm-content">{children}</main>
      </section>
    </div></CrmLocaleContext.Provider></CrmUserContext.Provider>
  );
}
