"use client";

import { FormEvent, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowUpRight, Eye, EyeOff, LockKeyhole } from "lucide-react";
import { crmMessages } from "@/src/lib/crm-i18n";

export default function LoginPage() {
  const router = useRouter();
  const [locale, setLocale] = useState<"en" | "ar">("en");
  const [showPassword, setShowPassword] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const rtl = locale === "ar";
  const t = crmMessages(locale);

  useEffect(() => {
    const saved = window.localStorage.getItem("meridian-locale");
    if (saved === "ar" || saved === "en") setLocale(saved);
  }, []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setError("");
    const data = new FormData(event.currentTarget);
    try {
      const response = await fetch("/api/auth/login", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(Object.fromEntries(data.entries())) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Sign in failed.");
      router.replace("/crm");
      router.refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Sign in failed.");
    } finally {
      setPending(false);
    }
  }

  return <main className={`login-page ${rtl ? "crm-rtl" : ""}`}>
    <div className="login-left"><a className="login-brand" href="/"><span className="crm-brand-mark">M</span><span>Meridian<small>TRADING & DISTRIBUTION</small></span></a><div className="login-photo"><img src="/images/warehouse-hero.jpg" alt="A wholesale distribution warehouse" /><div className="login-photo-shade" /><span className="login-photo-caption">SUPPLY / WITH A CLEAR PATH FORWARD</span><div className="login-statement"><span className="eyebrow light">MERIDIAN / CRM</span><h1>Every account,<br /><em>in good hands.</em></h1><p>A connected workspace for sales, customer care and operations.</p></div></div><span className="login-footnote">DEMONSTRATION APPLICATION · SAUDI ARABIA</span></div>
    <section className="login-right"><div className="login-lang"><button onClick={() => setLocale(rtl ? "en" : "ar")}>{rtl ? "English" : "العربية"}</button><span>•</span><a href="/">{rtl ? "الموقع العام" : "Public website"} <ArrowUpRight size={12} /></a></div><div className="login-form-wrap"><div className="login-icon"><LockKeyhole size={18} /></div><span className="eyebrow">{rtl ? "منطقة آمنة" : "SECURE WORKSPACE"}</span><h2>{rtl ? "مرحباً بعودتك" : "Welcome back."}</h2><p>{rtl ? "سجل الدخول إلى مساحة عمل ميريديان." : "Sign in to your Meridian workspace."}</p>
      <form onSubmit={submit} className="login-form"><label>{rtl ? "البريد الإلكتروني" : "Email address"}<input type="email" name="email" required autoComplete="username" placeholder="name@company.com" /></label><label>{rtl ? "كلمة المرور" : "Password"}<span className="password-field"><input type={showPassword ? "text" : "password"} name="password" required autoComplete="current-password" placeholder="••••••••••••" /><button type="button" onClick={() => setShowPassword((value) => !value)} aria-label={showPassword ? "Hide password" : "Show password"}>{showPassword ? <EyeOff size={16} /> : <Eye size={16} />}</button></span></label><div className="login-error" role="alert">{error}</div><button className="button button-dark login-submit" disabled={pending}>{pending ? (rtl ? "جارٍ تسجيل الدخول…" : "Signing in…") : (rtl ? "تسجيل الدخول" : "Sign in")}<ArrowUpRight size={15} /></button></form>
      <div className="demo-login"><span className="tiny-label">DEMO SUPER ADMIN</span><div><code>admin@meridian.test</code><button type="button" onClick={(event) => { const form = event.currentTarget.closest(".login-form-wrap")?.querySelector("form"); if (form) { (form.elements.namedItem("email") as HTMLInputElement).value = "admin@meridian.test"; (form.elements.namedItem("password") as HTMLInputElement).value = "MeridianDemo!2026"; } }}>{rtl ? "تعبئة" : "Fill demo credentials"}</button></div><p>{rtl ? "بيانات تجريبية فقط — غيّر كلمة المرور قبل النشر." : "Sample data only. Change the password before deployment."}</p></div>
    </div><footer className="login-copyright">© 2026 MERIDIAN · <a href="/">{rtl ? "العودة إلى الموقع" : "Back to website"}</a></footer></section>
  </main>;
}
