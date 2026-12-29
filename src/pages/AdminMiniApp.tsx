import { useEffect, useState } from "react";

type TelegramWebApp = { ready: () => void; expand: () => void; initDataUnsafe?: { user?: { id?: number; first_name?: string } }; openTelegramLink?: (url: string) => void };
declare global { interface Window { Telegram?: { WebApp?: TelegramWebApp } } }

const cards = [
  { icon: "📦", title: "Products", detail: "Create and manage listings", href: "/dashboard/products", tone: "lime" },
  { icon: "📂", title: "Categories", detail: "Browse category tools", href: "https://t.me/ShopNigeria_bot?start=categories", tone: "blue" },
  { icon: "➕", title: "Add product", detail: "Add a new product or service", href: "/dashboard/products", tone: "violet" },
  { icon: "🧾", title: "Orders", detail: "Review recent customer orders", href: "https://t.me/ShopNigeria_bot?start=orders", tone: "amber" },
  { icon: "📊", title: "Stock", detail: "Manage product quantities", href: "/dashboard/products", tone: "cyan" },
  { icon: "🎟️", title: "Slots", detail: "Manage available service slots", href: "/dashboard/products", tone: "pink" },
];

export default function AdminMiniApp() {
  const [allowed, setAllowed] = useState(false);
  const [name, setName] = useState("Admin");
  useEffect(() => {
    const app = window.Telegram?.WebApp;
    app?.ready();
    app?.expand();
    const user = app?.initDataUnsafe?.user;
    if (String(user?.id ?? "") === "8250238899") {
      setAllowed(true);
      setName(user?.first_name || "Admin");
    }
  }, []);
  function open(href: string) {
    if (href.startsWith("https://t.me/")) {
      if (window.Telegram?.WebApp?.openTelegramLink) window.Telegram.WebApp.openTelegramLink(href);
      else window.location.href = href;
    } else window.location.href = href;
  }
  if (!allowed) return <main className="pm-admin-page"><section className="pm-admin-denied"><div className="pm-admin-logo">P</div><h1>Private admin area</h1><p>Open this dashboard from your authorised Telegram admin account.</p></section></main>;
  return <main className="pm-admin-page">
    <header className="pm-admin-header"><div className="pm-admin-brand"><span className="pm-admin-logo">P</span><span>plug<strong>market</strong><small>ADMIN CONTROL CENTER</small></span></div><span className="pm-admin-pill">● PRIVATE</span></header>
    <section className="pm-admin-welcome"><div><span className="pm-admin-eyebrow">WORKSPACE OVERVIEW</span><h1>Welcome back, {name} 👋</h1><p>Everything you need to manage your marketplace.</p></div><div className="pm-admin-orb">✦</div></section>
    <div className="pm-admin-section-title"><div><span className="pm-admin-eyebrow">QUICK ACTIONS</span><h2>Manage your store</h2></div><span className="pm-admin-count">06 TOOLS</span></div>
    <section className="pm-admin-grid">{cards.map((card) => <button className={`pm-admin-card pm-${card.tone}`} key={card.title} onClick={() => open(card.href)}><span className="pm-admin-card-icon">{card.icon}</span><span className="pm-admin-card-title">{card.title}</span><span className="pm-admin-card-detail">{card.detail}</span><span className="pm-admin-card-arrow">↗</span></button>)}</section>
    <footer className="pm-admin-footer"><span>PLUGMARKET · ADMIN</span><span>Secure workspace</span></footer>
  </main>;
}