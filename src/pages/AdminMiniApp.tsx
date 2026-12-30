import { useEffect, useMemo, useState, type FormEvent } from "react";

declare global { interface TelegramWebApp { initData?: string; openTelegramLink?: (url: string) => void } interface Window { Telegram?: { WebApp?: TelegramWebApp } } }

const cards = [
  { icon: "📦", title: "Products", detail: "Create and manage listings", href: "/dashboard/products", tone: "lime" },
  { icon: "📂", title: "Categories", detail: "Create and manage store categories", href: "/dashboard/products?tab=categories", tone: "blue" },
  { icon: "➕", title: "Add product", detail: "Add a new product or service", href: "/dashboard/products", tone: "violet" },
  { icon: "🧾", title: "Orders", detail: "Review recent customer orders", href: "https://t.me/ShopNigeria_bot?start=orders", tone: "amber" },
  { icon: "📊", title: "Stock", detail: "Manage product quantities", href: "/dashboard/products", tone: "cyan" },
  { icon: "🎟️", title: "Slots", detail: "Manage available service slots", href: "/dashboard/products", tone: "pink" },
];


type SalesOrder = { id:string; status:string; payment_status:string; total_amount:number|string; currency:string; created_at:string };
type SalesItem = { order_id:string; product_name:string; quantity:number; line_total:number|string };
type SalesData = { orders:SalesOrder[]; items:SalesItem[] };
const salesMoney = (value:number) => new Intl.NumberFormat("en-NG",{style:"currency",currency:"NGN",maximumFractionDigits:0}).format(value);
function SalesAnalytics() {
  const [data,setData] = useState<SalesData>({orders:[],items:[]});
  const [range,setRange] = useState(7);
  const [error,setError] = useState("");
  const [updated,setUpdated] = useState("");
  useEffect(() => {
    let active = true;
    const load = async () => {
      const initData = sessionStorage.getItem("pm_telegram_init_data") || "";
      if (!initData) { if(active) setError("Open this admin dashboard from ShopNigeria_bot to load protected sales data."); return; }
      try {
        const response = await fetch("https://khqecvuauvsrqvmebsae.supabase.co/functions/v1/admin-dashboard-api", {
          method:"POST", headers:{"Content-Type":"application/json"}, body:JSON.stringify({action:"sales_analytics",initData})
        });
        const result = await response.json();
        if (!response.ok) throw new Error(result.error || "Could not load sales data.");
        if (active) { setData(result.data); setError(""); setUpdated(new Date().toLocaleTimeString()); }
      } catch(e) { if(active) setError(e instanceof Error ? e.message : "Sales data could not be loaded."); }
    };
    void load();
    const timer = window.setInterval(() => void load(),30000);
    return () => { active=false; window.clearInterval(timer); };
  },[]);
  const paid = useMemo(()=>data.orders.filter(o=>o.payment_status==="verified" || o.status==="paid"),[data]);
  const since = Date.now()-range*86400000;
  const visible = paid.filter(o=>new Date(o.created_at).getTime()>=since);
  const revenue = visible.reduce((sum,o)=>sum+Number(o.total_amount||0),0);
  const chartCount=range===90?12:range;
  const chart=Array.from({length:chartCount},(_,i)=>{
    const daysPerBucket=range===90?7:1;
    const dayOffset=(chartCount-1-i)*daysPerBucket;
    const bucketStart=new Date(); bucketStart.setHours(0,0,0,0); bucketStart.setDate(bucketStart.getDate()-dayOffset);
    const bucketEnd=new Date(bucketStart); bucketEnd.setDate(bucketEnd.getDate()+daysPerBucket);
    const amount=visible.filter(o=>{const t=new Date(o.created_at).getTime();return t>=bucketStart.getTime()&&t<bucketEnd.getTime()}).reduce((s,o)=>s+Number(o.total_amount||0),0);
    return {label:bucketStart.toLocaleDateString("en",{day:"numeric",month:"short"}),amount};
  });
  const max=Math.max(1,...chart.map(x=>x.amount));
  const top=useMemo(()=>{
    const ids=new Set(visible.map(o=>o.id));
    const totals=new Map<string,number>();
    data.items.filter(i=>ids.has(i.order_id)).forEach(i=>totals.set(i.product_name,(totals.get(i.product_name)||0)+Number(i.quantity||0)));
    return [...totals.entries()].sort((a,b)=>b[1]-a[1]).slice(0,5);
  },[data,visible]);
  const pending=data.orders.filter(o=>o.payment_status!=="verified" && o.status!=="paid").length;
  return <section className="pm-sales">
    <div className="pm-sales-head"><div><span className="pm-admin-eyebrow">BUSINESS PERFORMANCE</span><h2>Sales analytics</h2><p>Automatically synced with verified PlugMarket orders.</p></div><select value={range} onChange={e=>setRange(Number(e.target.value))}><option value={7}>7 days</option><option value={30}>30 days</option><option value={90}>90 days</option></select></div>
    {error && <p className="pm-sales-error">{error}</p>}
    <div className="pm-sales-stats"><article><small>Revenue</small><strong>{salesMoney(revenue)}</strong><span>Verified payments</span></article><article><small>Paid orders</small><strong>{visible.length}</strong><span>Selected period</span></article><article><small>All-time orders</small><strong>{data.orders.length}</strong><span>Latest 5,000 records</span></article><article><small>Awaiting payment</small><strong>{pending}</strong><span>Current orders</span></article></div>
    <div className="pm-sales-chart"><div className="pm-sales-chart-title"><strong>Revenue trend</strong><small>{updated ? "Updated "+updated : "Waiting for data"}</small></div><div className="pm-sales-bars">{chart.map((v,i)=><div className="pm-sales-bar-col" key={i}><div className="pm-sales-bar-track"><span style={{height:(v.amount/max*100)+"%"}} title={salesMoney(v.amount)} /></div><small>{range===90 && i%2 ? "" : v.label}</small></div>)}</div></div>
    <div className="pm-sales-bottom"><div className="pm-sales-list"><strong>Top-selling products</strong>{top.length?top.map(([name,count])=><div key={name}><span>{name}</span><b>{count} sold</b></div>):<p>No verified product sales in this period yet.</p>}</div><div className="pm-sales-list"><strong>Order payments</strong><div><span>Verified</span><b>{paid.length}</b></div><div><span>Pending / other</span><b>{pending}</b></div></div></div>
    <p className="pm-sales-foot">Refreshes automatically every 30 seconds. Revenue counts verified payments only.</p>
  </section>;
}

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
    <section className="pm-admin-grid">{cards.map((card) => <button className={`pm-admin-card pm-${card.tone}`} key={card.title} onClick={() => open(card.href)}><span className="pm-admin-card-icon">{card.icon}</span><span className="pm-admin-card-title">{card.title}</span><span className="pm-admin-card-detail">{card.detail}</span><span className="pm-admin-card-arrow">↗</span></button>)}</section>\n    <SalesAnalytics />
    <footer className="pm-admin-footer"><span>PLUGMARKET · ADMIN</span><span>Secure workspace</span></footer>
  </main>;
}
