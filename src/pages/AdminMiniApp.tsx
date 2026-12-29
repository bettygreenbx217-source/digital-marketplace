import { useEffect, useState, type FormEvent } from "react";

declare global { interface TelegramWebApp { initData?: string; openTelegramLink?: (url: string) => void } interface Window { Telegram?: { WebApp?: TelegramWebApp } } }

const cards = [
  { icon: "📦", title: "Products", detail: "Create and manage listings", href: "/dashboard/products", tone: "lime" },
  { icon: "📂", title: "Categories", detail: "Create and manage store categories", href: "/dashboard/products?tab=categories", tone: "blue" },
  { icon: "➕", title: "Add product", detail: "Add a new product or service", href: "/dashboard/products", tone: "violet" },
  { icon: "🧾", title: "Orders", detail: "Review recent customer orders", href: "https://t.me/ShopNigeria_bot?start=orders", tone: "amber" },
  { icon: "📊", title: "Stock", detail: "Manage product quantities", href: "/dashboard/products", tone: "cyan" },
  { icon: "🎟️", title: "Slots", detail: "Manage available service slots", href: "/dashboard/products", tone: "pink" },
];

export default function AdminMiniApp() {
  const [allowed, setAllowed] = useState(false);
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    if (sessionStorage.getItem("pm_admin_unlocked") === "1") setAllowed(true);
    const webApp = window.Telegram?.WebApp;
    webApp?.ready?.();
    webApp?.expand?.();
    let attempts = 0;
    const capture = () => {
      const initData = window.Telegram?.WebApp?.initData ?? "";
      if (initData) { sessionStorage.setItem("pm_telegram_init_data", initData); return; }
      if (++attempts < 100) window.setTimeout(capture, 100);
    };
    capture();
  }, []);
  async function unlock(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/admin-login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });
      if (!response.ok) throw new Error("Incorrect password. Try again.");
      sessionStorage.setItem("pm_admin_unlocked", "1");
      setAllowed(true);
      setPassword("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to sign in. Try again.");
    } finally {
      setBusy(false);
    }
  }
  function open(href: string) {
    const webApp = window.Telegram?.WebApp;
    webApp?.ready?.();
    webApp?.expand?.();
    const initData = webApp?.initData ?? "";
    if (initData) sessionStorage.setItem("pm_telegram_init_data", initData);
    if (href.startsWith("https://t.me/")) {
      if (window.Telegram?.WebApp?.openTelegramLink) window.Telegram.WebApp.openTelegramLink(href);
      else window.location.href = href;
    } else window.location.href = href;
  }
  if (!allowed) return <main className="pm-admin-page"><section className="pm-admin-login"><div className="pm-admin-logo">P</div><span className="pm-admin-eyebrow">PLUGMARKET ADMIN</span><h1>Welcome back</h1><p>Enter your admin password to access the dashboard.</p><form onSubmit={unlock}><label htmlFor="pm-admin-password">Admin password</label><input id="pm-admin-password" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Enter your password" required/><button type="submit" disabled={busy || !password}>{busy ? "Checking..." : "Unlock Dashboard"}</button></form>{error && <div className="pm-admin-error" role="alert">{error}</div>}<small>Private admin workspace</small></section></main>;
  return <main className="pm-admin-page">
    <header className="pm-admin-header"><div className="pm-admin-brand"><span className="pm-admin-logo">P</span><span>plug<strong>market</strong><small>ADMIN CONTROL CENTER</small></span></div><button className="pm-admin-logout" onClick={() => { sessionStorage.removeItem("pm_admin_unlocked"); setAllowed(false); }}>Log out</button></header>
    <section className="pm-admin-welcome"><div><span className="pm-admin-eyebrow">WORKSPACE OVERVIEW</span><h1>Welcome back, Admin 👋</h1><p>Everything you need to manage your marketplace.</p></div><div className="pm-admin-orb">✦</div></section>
    <div className="pm-admin-section-title"><div><span className="pm-admin-eyebrow">QUICK ACTIONS</span><h2>Manage your store</h2></div><span className="pm-admin-count">06 TOOLS</span></div>
    <section className="pm-admin-grid">{cards.map((card) => <button className={`pm-admin-card pm-${card.tone}`} key={card.title} onClick={() => open(card.href)}><span className="pm-admin-card-icon">{card.icon}</span><span className="pm-admin-card-title">{card.title}</span><span className="pm-admin-card-detail">{card.detail}</span><span className="pm-admin-card-arrow">↗</span></button>)}</section>
    <footer className="pm-admin-footer"><span>PLUGMARKET · ADMIN</span><span>Secure workspace</span></footer>
  </main>;
}
