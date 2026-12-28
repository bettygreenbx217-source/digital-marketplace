import { useEffect, useMemo, useState } from "react";

type Category = "All" | "Email services" | "Business leads" | "Gift cards";
const categories: Category[] = ["All", "Email services", "Business leads", "Gift cards"];
const products = [
  { id: 1, name: "Business email setup", category: "Email services" as const, description: "Custom-domain mailbox setup for your business.", price: 12000, tag: "Popular" },
  { id: 2, name: "Domain email migration", category: "Email services" as const, description: "Move an existing business mailbox with guided support.", price: 18000, tag: "Service" },
  { id: 3, name: "Verified business directory", category: "Business leads" as const, description: "Business contact directory with source and usage details.", price: 8500, tag: "B2B" },
  { id: 4, name: "Local business prospect list", category: "Business leads" as const, description: "Lawfully sourced business prospects for outreach.", price: 6500, tag: "New" },
  { id: 5, name: "Gift card marketplace", category: "Gift cards" as const, description: "Gift cards from authorized and verified suppliers.", price: 10000, tag: "Coming soon" },
  { id: 6, name: "Gift card support", category: "Gift cards" as const, description: "Help checking eligible gift-card details before purchase.", price: 2500, tag: "Service" },
];
const money = (amount: number) => new Intl.NumberFormat("en-NG", { style: "currency", currency: "NGN", maximumFractionDigits: 0 }).format(amount);

export default function App() {
  const [activeCategory, setActiveCategory] = useState<Category>("All");
  const [search, setSearch] = useState("");
  const [activeTab, setActiveTab] = useState("Home");
  const visibleProducts = useMemo(() => products.filter((p) => {
    const matchCategory = activeCategory === "All" || p.category === activeCategory;
    const q = search.trim().toLowerCase();
    return matchCategory && (!q || p.name.toLowerCase().includes(q) || p.description.toLowerCase().includes(q));
  }), [activeCategory, search]);

  useEffect(() => {
    const webApp = (window as Window & { Telegram?: { WebApp?: { ready: () => void; expand: () => void } } }).Telegram?.WebApp;
    webApp?.ready();
    webApp?.expand();
  }, []);

  return <main className="app-shell">
    <header className="topbar"><a className="brand" href="#home"><span className="brand-mark">D</span><span>digital<span className="brand-light">market</span></span></a><button className="avatar-button" aria-label="Profile">U</button></header>
    <section className="hero" id="home">
      <div className="hero-copy"><span className="eyebrow"><i className="status-dot" /> YOUR DIGITAL BUSINESS HUB</span><h1>Everything your<br />business needs<span>.</span></h1><p>Discover useful digital services and business resources in one place.</p><a className="hero-link" href="#catalog">Explore marketplace <b>↗</b></a></div>
      <div className="hero-art" aria-hidden="true"><div className="orbit orbit-one"/><div className="orbit orbit-two"/><div className="hero-cube">D<span>+</span></div><div className="float-chip chip-one">✉ Email</div><div className="float-chip chip-two">↗ Leads</div></div>
    </section>
    <section className="trust-strip"><div><span>✓</span> Curated services</div><div><span>⌁</span> Clear pricing</div><div><span>◈</span> Support available</div></section>
    <section className="catalog-section" id="catalog">
      <div className="section-heading"><div><span className="eyebrow">THE MARKETPLACE</span><h2>Find what you need</h2></div><span className="result-count">{visibleProducts.length} items</span></div>
      <label className="search-box"><span>⌕</span><input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search services and products" aria-label="Search products"/>{search && <button onClick={() => setSearch("")} aria-label="Clear search">×</button>}</label>
      <div className="category-row">{categories.map(c => <button key={c} className={activeCategory === c ? "category-pill active" : "category-pill"} onClick={() => setActiveCategory(c)}>{c}</button>)}</div>
      <div className="product-grid">{visibleProducts.map(p => <article className="product-card" key={p.id}><div className="product-card-top"><div className="product-icon">{p.category === "Email services" ? "✉" : p.category === "Business leads" ? "↗" : "◇"}</div><span className="product-tag">{p.tag}</span></div><span className="product-category">{p.category}</span><h3>{p.name}</h3><p>{p.description}</p><div className="product-card-bottom"><strong>{money(p.price)}</strong><button className="arrow-button" aria-label={`View ${p.name}`} onClick={() => window.alert("Product details and secure checkout will be added in the next build.")}>↗</button></div></article>)}</div>
      {visibleProducts.length === 0 && <div className="empty-state"><span>⌕</span><h3>No matching products</h3><p>Try another search or category.</p></div>}
    </section>
    <section className="seller-banner"><div><span className="eyebrow">GROW WITH US</span><h2>Have a service to offer?</h2><p>Seller onboarding will open after verification is ready.</p></div><span className="seller-arrow">↗</span></section>
    <nav className="bottom-nav" aria-label="Main navigation">{["Home","Search","Orders","Profile"].map(tab => <button key={tab} className={activeTab === tab ? "nav-item selected" : "nav-item"} onClick={() => { setActiveTab(tab); if (tab === "Search") document.getElementById("catalog")?.scrollIntoView({behavior:"smooth"}); if (tab === "Orders" || tab === "Profile") window.alert(`${tab} will be available when accounts are connected.`); }}><span>{tab === "Home" ? "⌂" : tab === "Search" ? "⌕" : tab === "Orders" ? "▤" : "◉"}</span>{tab}</button>)}</nav>
  </main>;
}
