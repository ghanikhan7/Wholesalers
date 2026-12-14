"use client";

import { useEffect, useMemo, useState } from "react";
import { ArrowDownRight, ArrowLeft, ArrowRight, ArrowUpRight, Box, Check, ChevronDown, Menu, PackageCheck, Search, ShieldCheck, Truck, X } from "lucide-react";
import { messages, type Locale } from "@/src/lib/i18n";

type Category = { id: string; name: string; nameAr: string; description: string | null; image: string | null };
type Product = { id: string; sku: string; name: string; nameAr: string; description: string; descriptionAr: string; image: string; unit: string; price: number; moq: number; category: string; categoryAr: string };

function money(value: number, locale: Locale) {
  return new Intl.NumberFormat(locale === "ar" ? "ar-SA" : "en-SA", { style: "currency", currency: "SAR", maximumFractionDigits: 2 }).format(value);
}

export function PublicSite({ categories, products, whatsappNumber }: { categories: Category[]; products: Product[]; whatsappNumber: string }) {
  const [locale, setLocale] = useState<Locale>("en");
  const [mobileMenu, setMobileMenu] = useState(false);
  const [activeCategory, setActiveCategory] = useState("all");
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState<Product | null>(null);
  const [formState, setFormState] = useState<"idle" | "sending" | "success" | "error">("idle");
  const t = messages[locale];
  const rtl = locale === "ar";
  const DirectionArrow = rtl ? ArrowLeft : ArrowRight;

  useEffect(() => {
    const saved = window.localStorage.getItem("meridian-locale");
    if (saved === "ar" || saved === "en") setLocale(saved);
  }, []);

  useEffect(() => {
    document.documentElement.lang = locale;
    document.documentElement.dir = rtl ? "rtl" : "ltr";
    window.localStorage.setItem("meridian-locale", locale);
  }, [locale, rtl]);

  const visibleProducts = useMemo(() => products.filter((product) => {
    const categoryMatch = activeCategory === "all" || product.category === activeCategory;
    const query = search.trim().toLowerCase();
    const searchMatch = !query || [product.name, product.nameAr, product.sku, product.category, product.categoryAr].some((value) => value.toLowerCase().includes(query));
    return categoryMatch && searchMatch;
  }), [products, activeCategory, search]);

  const whatsappHref = (message: string) => {
    const phone = whatsappNumber.replace(/\D/g, "");
    return `https://wa.me/${phone}?text=${encodeURIComponent(message)}`;
  };

  async function submitEnquiry(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    setFormState("sending");
    const data = new FormData(form);
    const payload = Object.fromEntries(data.entries());
    try {
      const response = await fetch("/api/enquiries", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
      if (!response.ok) throw new Error("enquiry_failed");
      setFormState("success");
      form.reset();
    } catch {
      setFormState("error");
    }
  }

  const closeMenu = () => setMobileMenu(false);

  return (
    <main className={`site ${rtl ? "rtl" : ""}`}>
      <header className="site-header">
        <a className="brand" href="#top" aria-label="Meridian home">
          <span className="brand-mark"><span>M</span></span>
          <span className="brand-name">Meridian<span>Trading & Distribution</span></span>
        </a>
        <nav className={`main-nav ${mobileMenu ? "open" : ""}`} aria-label="Main navigation">
          <a href="#about" onClick={closeMenu}>{t.nav.about}</a>
          <a href="#categories" onClick={closeMenu}>{t.nav.categories}</a>
          <a href="#capabilities" onClick={closeMenu}>{t.nav.capabilities}</a>
          <a href="#process" onClick={closeMenu}>{t.nav.process}</a>
          <a href="#catalogue" onClick={closeMenu}>{t.nav.catalogue}</a>
          <a href="#contact" onClick={closeMenu}>{t.nav.contact}</a>
        </nav>
        <div className="header-actions">
          <div className="locale-switch" aria-label="Select language">
            <button className={locale === "en" ? "selected" : ""} onClick={() => setLocale("en")} aria-pressed={locale === "en"}>EN</button>
            <span aria-hidden="true" />
            <button className={locale === "ar" ? "selected" : ""} onClick={() => setLocale("ar")} aria-pressed={locale === "ar"}>العربية</button>
          </div>
          <a className="button button-dark header-cta" href="#contact">{t.nav.enquiry}<ArrowUpRight size={14} /></a>
          <button className="menu-toggle" onClick={() => setMobileMenu((value) => !value)} aria-label={mobileMenu ? "Close menu" : "Open menu"}>{mobileMenu ? <X /> : <Menu />}</button>
        </div>
      </header>

      <section className="hero section-frame" id="top">
        <div className="hero-copy">
          <div className="eyebrow"><span className="eyebrow-rule" />{t.hero.eyebrow}</div>
          <h1>{t.hero.title}<br /><em>{t.hero.italic}</em></h1>
          <div className="hero-aside">
            <p>{t.hero.body}</p>
            <div className="hero-actions">
              <a className="button button-dark" href="#categories">{t.hero.primary}<DirectionArrow size={15} /></a>
              <a className="text-link" href="#contact">{t.hero.secondary}<ArrowDownRight size={14} /></a>
            </div>
            <span className="hero-location"><span className="status-dot" />{t.hero.location}</span>
          </div>
        </div>
        <div className="hero-image-wrap">
          <img src="/images/warehouse-hero.jpg" alt="A bright wholesale distribution warehouse with organized goods and wide aisles" className="hero-image" />
          <div className="hero-image-caption"><span>MERIDIAN / 01</span><span>SUPPLY, IN GOOD ORDER</span></div>
          <div className="hero-float-card"><Box size={17} /><span>One team, across the supply journey</span><ArrowUpRight size={15} /></div>
        </div>
        <div className="hero-bottomline"><span>01 — 04</span><span>{t.hero.location}</span><a href="#about" aria-label="Scroll to company introduction"><ArrowDownRight size={16} /></a></div>
      </section>

      <section className="intro section-pad" id="about">
        <div className="intro-kicker"><span className="section-number">01</span><span>{t.intro.label}</span></div>
        <div className="intro-grid">
          <h2>{t.intro.title}</h2>
          <div className="intro-copy"><p>{t.intro.body}</p><a className="text-link" href="#process">{t.intro.button}<DirectionArrow size={15} /></a></div>
        </div>
        <div className="intro-photo-grid">
          <figure className="intro-photo-main"><img src="/images/business-meeting.jpg" alt="Business team reviewing a supply proposal" /><figcaption>Partnerships begin with a useful conversation.</figcaption></figure>
          <div className="intro-note"><span className="note-star">✳</span><p>Clear product details.<br />A thoughtful next step.<br />A person to call.</p><span className="tiny-label">THE MERIDIAN APPROACH</span></div>
          <div className="intro-mark"><span>MTD</span><small>SUPPLY PARTNER<br />SAUDI ARABIA</small></div>
        </div>
      </section>

      <section className="categories section-pad" id="categories">
        <div className="section-heading">
          <div><div className="eyebrow"><span className="eyebrow-rule" />{t.categories.label}</div><h2>{t.categories.title}</h2></div>
          <p>{t.categories.body}</p>
        </div>
        <div className="category-grid">
          {categories.map((category, index) => (
            <button key={category.id} className={`category-card category-card-${index + 1}`} onClick={() => { setActiveCategory(category.name); document.getElementById("catalogue")?.scrollIntoView({ behavior: "smooth" }); }}>
              <img src={category.image ?? "/images/product-boxes.jpg"} alt={rtl ? category.nameAr : category.name} loading="lazy" />
              <span className="category-index">0{index + 1}</span>
              <span className="category-text"><strong>{rtl ? category.nameAr : category.name}</strong><small>{rtl ? "استكشف الفئة" : "Explore category"}<DirectionArrow size={13} /></small></span>
            </button>
          ))}
        </div>
      </section>

      <section className="industries section-pad">
        <div className="industries-top"><div><div className="eyebrow light"><span className="eyebrow-rule" />{t.industries.label}</div><h2>{t.industries.title}</h2></div><span className="industries-stamp">M /<br />TD</span></div>
        <div className="industry-list">
          {t.industries.items.map((item, index) => <div className="industry-row" key={item}><span>0{index + 1}</span><strong>{item}</strong><ArrowUpRight size={18} /></div>)}
        </div>
        <p className="demo-note">{rtl ? "استخدامات توضيحية فقط، وليست قائمة عملاء." : "Illustrative use cases only. No real customers are represented."}</p>
      </section>

      <section className="capabilities section-pad" id="capabilities">
        <div className="capabilities-image"><img src="/images/warehouse-aisle.jpg" alt="Organized distribution centre shelving and stock lanes" loading="lazy" /><span className="image-label">DISTRIBUTION / FIELD NOTES</span></div>
        <div className="capabilities-copy">
          <div className="eyebrow"><span className="eyebrow-rule" />{t.capabilities.label}</div>
          <h2>{t.capabilities.title}</h2><p>{t.capabilities.body}</p>
          <ul className="check-list">{t.capabilities.points.map((point) => <li key={point}><Check size={15} />{point}</li>)}</ul>
          <div className="capability-foot"><span><Truck size={17} />Saudi Arabia</span><span><PackageCheck size={17} />Prepared to specification</span></div>
        </div>
      </section>

      <section className="process section-pad" id="process">
        <div className="section-heading"><div><div className="eyebrow"><span className="eyebrow-rule" />{t.process.label}</div><h2>{t.process.title}</h2></div><div className="process-badge"><ShieldCheck size={20} /><span>Built around<br />clear handoffs</span></div></div>
        <div className="process-grid">
          {t.process.steps.map(([number, title, body], index) => <article className="process-card" key={number}><span className="process-number">{number}</span><div className="process-line" /><div className="process-icon">{index === 0 ? <Search /> : index === 1 ? <Box /> : index === 2 ? <PackageCheck /> : <Truck />}</div><h3>{title}</h3><p>{body}</p></article>)}
        </div>
        <div className="process-photo"><img src="/images/delivery-van.jpg" alt="Order being organized for a delivery route" loading="lazy" /><div className="process-photo-copy"><span>FROM PREPARATION TO DELIVERY</span><strong>Keep every handoff in view.</strong></div></div>
      </section>

      <section className="why section-pad">
        <div className="why-left"><div className="eyebrow light"><span className="eyebrow-rule" />{t.why.label}</div><h2>{t.why.title}</h2><p>{t.why.body}</p><a className="button button-outline-light" href="#contact">{t.hero.secondary}<ArrowUpRight size={14} /></a></div>
        <div className="why-right"><div className="orbit-mark"><span>M</span><i /><i /><i /></div><div className="why-caption"><strong>{t.why.stat}</strong><span>{t.why.statBody}</span></div><div className="why-symbol">↗</div></div>
      </section>

      <section className="catalogue section-pad" id="catalogue">
        <div className="catalogue-head"><div><div className="eyebrow"><span className="eyebrow-rule" />{t.catalogue.label}</div><h2>{t.catalogue.title}</h2></div><div className="catalogue-search"><Search size={16} /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder={t.catalogue.search} aria-label={t.catalogue.search} /></div></div>
        <div className="catalogue-tabs" role="tablist" aria-label={t.categories.label}>
          <button className={activeCategory === "all" ? "active" : ""} onClick={() => setActiveCategory("all")}>{t.categories.all}</button>
          {categories.map((category) => <button key={category.id} className={activeCategory === category.name ? "active" : ""} onClick={() => setActiveCategory(category.name)}>{rtl ? category.nameAr : category.name}</button>)}
        </div>
        <div className="product-grid">
          {visibleProducts.map((product) => <article className="product-card" key={product.id}>
            <button className="product-image" onClick={() => setSelected(product)} aria-label={`${t.catalogue.details}: ${rtl ? product.nameAr : product.name}`}><img src={product.image} alt={rtl ? product.nameAr : product.name} loading="lazy" /><span className="product-open"><ArrowUpRight size={16} /></span></button>
            <div className="product-meta"><span>{rtl ? product.categoryAr : product.category}</span><span>{product.sku}</span></div>
            <button className="product-name" onClick={() => setSelected(product)}>{rtl ? product.nameAr : product.name}</button>
            <p className="product-description">{rtl ? product.descriptionAr : product.description}</p>
            <div className="product-bottom"><span className="product-price">{money(product.price, locale)} <small>/ {product.unit}</small></span><button onClick={() => setSelected(product)} aria-label={t.catalogue.details}><ArrowUpRight size={15} /></button></div>
          </article>)}
        </div>
        {visibleProducts.length === 0 && <div className="empty-products">{rtl ? "لم يتم العثور على منتجات مطابقة." : "No products match your search."}</div>}
        <p className="catalogue-disclaimer">{t.catalogue.sample}</p>
      </section>

      <section className="contact section-pad" id="contact">
        <div className="contact-copy"><div className="eyebrow light"><span className="eyebrow-rule" />{t.contact.label}</div><h2>{t.contact.title}</h2><p>{t.contact.body}</p>
          <div className="contact-details"><span className="tiny-label">{t.contact.sampleContact}</span><a href="mailto:hello@meridian.example">hello@meridian.example <ArrowUpRight size={14} /></a><span>Riyadh, Saudi Arabia</span><a href={whatsappHref("Hello Meridian, I would like to ask about wholesale supply.")} target="_blank" rel="noreferrer">{t.contact.whatsapp}<ArrowUpRight size={14} /></a></div>
        </div>
        <form className="enquiry-form" onSubmit={submitEnquiry}>
          <div className="form-grid">
            <label>{t.contact.company}<input name="companyName" required minLength={2} maxLength={120} autoComplete="organization" /></label>
            <label>{t.contact.contactName}<input name="contactName" required minLength={2} maxLength={100} autoComplete="name" /></label>
            <label>{t.contact.email}<input name="email" type="email" required maxLength={160} autoComplete="email" /></label>
            <label>{t.contact.phone}<input name="phone" type="tel" required minLength={7} maxLength={32} autoComplete="tel" /></label>
            <label>{t.contact.city}<input name="city" maxLength={80} autoComplete="address-level2" /></label>
            <label>{t.contact.category}<span className="select-wrap"><select name="category" defaultValue=""><option value="">—</option>{categories.map((category) => <option value={category.name} key={category.id}>{rtl ? category.nameAr : category.name}</option>)}</select><ChevronDown size={14} /></span></label>
            <label className="form-full">{t.contact.message}<textarea name="message" required minLength={10} maxLength={1500} rows={3} /></label>
            <label className="honeypot" aria-hidden="true">Website<input name="website" tabIndex={-1} autoComplete="off" /></label>
          </div>
          <div className="form-bottom"><button className="button button-light" type="submit" disabled={formState === "sending"}>{formState === "sending" ? t.contact.sending : t.contact.submit}<ArrowUpRight size={15} /></button><span className="form-message" aria-live="polite">{formState === "success" ? t.contact.success : formState === "error" ? t.contact.error : ""}</span></div>
        </form>
      </section>

      <footer className="site-footer">
        <div className="footer-main"><a className="brand brand-footer" href="#top"><span className="brand-mark"><span>M</span></span><span className="brand-name">Meridian<span>Trading & Distribution</span></span></a><p>{t.footer.line}</p><a className="footer-up" href="#top" aria-label="Back to top"><ArrowUpRight /></a></div>
        <div className="footer-bottom"><span>© 2026 MERIDIAN TRADING & DISTRIBUTION</span><span>{t.footer.privacy}</span><a href="/crm/login">CRM ACCESS <ArrowUpRight size={12} /></a></div>
      </footer>

      {selected && <div className="modal-backdrop" role="presentation" onClick={() => setSelected(null)}><section className="product-modal" role="dialog" aria-modal="true" aria-label={rtl ? selected.nameAr : selected.name} onClick={(event) => event.stopPropagation()}>
        <button className="modal-close" onClick={() => setSelected(null)} aria-label={t.common.close}><X size={18} /></button><img src={selected.image} alt={rtl ? selected.nameAr : selected.name} />
        <div className="modal-content"><div className="eyebrow"><span className="eyebrow-rule" />{rtl ? selected.categoryAr : selected.category} · {selected.sku}</div><h2>{rtl ? selected.nameAr : selected.name}</h2><p>{rtl ? selected.descriptionAr : selected.description}</p><div className="modal-price"><strong>{money(selected.price, locale)}</strong><span>{t.catalogue.sample}</span></div><p className="modal-moq">{t.catalogue.moq}: {selected.moq} {selected.unit}s</p><a className="button button-dark" href={whatsappHref(`Hello Meridian, I would like to enquire about ${selected.name} (${selected.sku}).`)} target="_blank" rel="noreferrer">{t.catalogue.enquire}<ArrowUpRight size={15} /></a></div>
      </section></div>}
    </main>
  );
}
