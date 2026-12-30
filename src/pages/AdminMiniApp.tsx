import { useEffect, useMemo, useState, type FormEvent } from "react";

declare global { interface TelegramWebApp { initData?: string; openTelegramLink?: (url: string) => void } interface Window { Telegram?: { WebApp?: TelegramWebApp } } }

const cards = [
  { icon: "🤝", title: "Resellers", detail: "Approve partners and manage commissions", href: "#pm-reseller-management", tone: "lime" },
  { icon: "🧾", title: "Orders", detail: "Verify customer payments and manage orders", href: "#pm-order-management", tone: "amber" },
  { icon: "📦", title: "Products & prices", detail: "Control the fixed customer selling prices", href: "/dashboard/products", tone: "blue" },
  { icon: "💸", title: "Commissions & payouts", detail: "Set reseller earnings and review withdrawals", href: "#pm-reseller-management", tone: "violet" },
  { icon: "📊", title: "Stock", detail: "Manage product quantities", href: "/dashboard/products", tone: "cyan" },
  { icon: "📂", title: "Categories", detail: "Organise the reseller product catalogue", href: "/dashboard/products?tab=categories", tone: "pink" },
  { icon: "➕", title: "Add product", detail: "Add a product to the resale catalogue", href: "/dashboard/products", tone: "lime" },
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


type AdminOrder = {
  id:string; order_number:string; status:string; payment_status:string;
  total_amount:number|string; currency:string; customer_name:string|null;
  customer_email:string|null; customer_phone:string|null; created_at:string;
  payment_method:string; payment_reference:string|null; receipt_path:string|null;
  receipt_url:string|null; items:Array<{id:string;product_name:string;unit_price:number|string;quantity:number;line_total:number|string}>;
};
function OrderManagement() {
  const [orders,setOrders]=useState<AdminOrder[]>([]);
  const [filter,setFilter]=useState("pending");
  const [search,setSearch]=useState("");
  const [busy,setBusy]=useState("");
  const [error,setError]=useState("");
  const [updated,setUpdated]=useState("");
  const [loading,setLoading]=useState(false);
  async function request(action:string,extra:Record<string,unknown>={}) {
    const initData=sessionStorage.getItem("pm_telegram_init_data")||"";
    if(!initData) throw new Error("Open this dashboard inside ShopNigeria_bot to access protected orders.");
    const response=await fetch("https://khqecvuauvsrqvmebsae.supabase.co/functions/v1/admin-dashboard-api",{
      method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({action,initData,...extra})
    });
    const result=await response.json();
    if(!response.ok) throw new Error(result.error||"The admin request failed.");
    return result.data;
  }
  async function load() {
    setLoading(true);setError("");
    try { const data=await request("orders_load");setOrders(Array.isArray(data)?data:[]);setUpdated(new Date().toLocaleTimeString()); }
    catch(e){setError(e instanceof Error?e.message:"Could not load orders.");}
    finally{setLoading(false);}
  }
  useEffect(()=>{void load();const timer=window.setInterval(()=>void load(),45000);return()=>window.clearInterval(timer);},[]);
  async function decide(order:AdminOrder,decision:"verified"|"rejected") {
    const message=decision==="verified"?"Verify this payment and mark the order as paid?":"Reject this payment and cancel the order?";
    if(!window.confirm(message)) return;
    setBusy(order.id);setError("");
    try { await request("order_update",{id:order.id,decision}); await load(); }
    catch(e){setError(e instanceof Error?e.message:"Could not update this order.");}
    finally{setBusy("");}
  }
  const normalized=search.trim().toLowerCase();
  const filtered=orders.filter(o=>{
    const matches=filter==="all"|| (filter==="pending" ? !["verified","rejected"].includes(o.payment_status) : o.payment_status===filter);
    const haystack=[o.order_number,o.customer_name,o.customer_email,o.customer_phone,o.payment_reference].join(" ").toLowerCase();
    return matches&&(!normalized||haystack.includes(normalized));
  });
  const pending=orders.filter(o=>!["verified","rejected"].includes(o.payment_status)).length;
  const verified=orders.filter(o=>o.payment_status==="verified").length;
  const rejected=orders.filter(o=>o.payment_status==="rejected").length;
  const fmt=(v:number|string)=>new Intl.NumberFormat("en-NG",{style:"currency",currency:"NGN",maximumFractionDigits:0}).format(Number(v||0));
  return <section className="pm-orders" id="pm-order-management">
    <div className="pm-orders-head"><div><span className="pm-admin-eyebrow">FULFILMENT CENTRE</span><h2>Order management</h2><p>Review customer orders and verify uploaded payment receipts.</p></div><button onClick={()=>void load()} disabled={loading}>{loading?"Refreshing…":"↻ Refresh"}</button></div>
    <div className="pm-order-stats"><article><small>Awaiting review</small><strong>{pending}</strong></article><article><small>Verified</small><strong>{verified}</strong></article><article><small>Rejected</small><strong>{rejected}</strong></article><article><small>Total orders</small><strong>{orders.length}</strong></article></div>
    {error&&<p className="pm-sales-error">{error}</p>}
    <div className="pm-order-toolbar"><input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search order, customer or reference…"/><div className="pm-order-filters">{[["pending","Pending"],["verified","Verified"],["rejected","Rejected"],["all","All orders"]].map(([value,label])=><button key={value} className={filter===value?"active":""} onClick={()=>setFilter(value)}>{label}</button>)}</div></div>
    <div className="pm-order-list">{filtered.length?filtered.map(order=><article className="pm-order-card" key={order.id}>
      <div className="pm-order-card-top"><div><strong>{order.order_number}</strong><small>{new Date(order.created_at).toLocaleString()}</small></div><span className={"pm-order-status "+(order.payment_status==="verified"?"verified":order.payment_status==="rejected"?"rejected":"pending")}>{order.payment_status||"pending"}</span></div>
      <div className="pm-order-customer"><strong>{order.customer_name||"Customer"}</strong><span>{order.customer_phone||"No phone"}{order.customer_email?" · "+order.customer_email:""}</span></div>
      <div className="pm-order-items">{(order.items||[]).map(item=><div key={item.id}><span>{item.product_name} × {item.quantity}</span><b>{fmt(item.line_total??Number(item.unit_price)*item.quantity)}</b></div>)}</div>
      <div className="pm-order-total"><span>Order total</span><strong>{fmt(order.total_amount)}</strong></div>
      <div className="pm-order-payment"><span>Method: {String(order.payment_method).replaceAll("_"," ")}</span><span>Reference: {order.payment_reference||"Not supplied"}</span></div>
      <div className="pm-order-actions">{order.receipt_url?<a href={order.receipt_url} target="_blank" rel="noreferrer">View payment receipt ↗</a>:<small>No receipt link available</small>}
      {order.payment_status!=="verified"&&order.payment_status!=="rejected"&&<div><button disabled={busy===order.id} onClick={()=>void decide(order,"verified")}>{busy===order.id?"Saving…":"Verify payment"}</button><button className="danger" disabled={busy===order.id} onClick={()=>void decide(order,"rejected")}>Reject</button></div>}</div>
    </article>):<div className="pm-orders-empty">{loading?"Loading orders…":"No orders match this view."}</div>}</div>
    <p className="pm-sales-foot">Last synced: {updated||"Not yet synced"} · Automatically refreshes every 45 seconds. Only verify after checking the actual payment in your account.</p>
  </section>;
}


type ResellerApplication={id:string;user_id:string|null;full_name:string;business_name:string|null;email:string|null;phone:string;details:string;status:string;created_at:string};
type ResellerProduct={id:string;name:string;price:number|string;status:string};
type ResellerProductSetting={product_id:string;commission_ngn:number|string;is_available:boolean};
type ResellerPayout={id:string;reseller_id:string;amount_ngn:number|string;bank_name:string;account_name:string;account_number:string;status:string;created_at:string};
function ResellerManagement(){
 const [applications,setApplications]=useState<ResellerApplication[]>([]);
 const [products,setProducts]=useState<ResellerProduct[]>([]);
 const [settings,setSettings]=useState<ResellerProductSetting[]>([]);
 const [payouts,setPayouts]=useState<ResellerPayout[]>([]);
 const [amounts,setAmounts]=useState<Record<string,string>>({});
 const [enabled,setEnabled]=useState<Record<string,boolean>>({});
 const [busy,setBusy]=useState(false),[error,setError]=useState(""),[updated,setUpdated]=useState("");
 async function request(action:string,extra:Record<string,unknown>={}){
  const initData=sessionStorage.getItem("pm_telegram_init_data")||"";
  if(!initData)throw new Error("Open this dashboard inside ShopNigeria_bot to manage reseller accounts.");
  const response=await fetch("https://khqecvuauvsrqvmebsae.supabase.co/functions/v1/reseller-program-api",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({action,initData,...extra})});
  const result=await response.json();if(!response.ok)throw new Error(result.error||"Reseller request failed.");return result.data;
 }
 async function load(){setBusy(true);setError("");try{const data=await request("resellers_load");setApplications(data.applications||[]);setProducts(data.products||[]);setSettings(data.resellerProducts||[]);setPayouts(data.payouts||[]);setUpdated(new Date().toLocaleTimeString());}catch(e){setError(e instanceof Error?e.message:"Could not load reseller data.");}finally{setBusy(false);}}
 useEffect(()=>{void load();},[]);
 async function applicationDecision(item:ResellerApplication,status:"reviewing"|"approved"|"rejected"){setBusy(true);try{await request("reseller_application_update",{id:item.id,status});await load();}catch(e){setError(e instanceof Error?e.message:"Could not update application.");}finally{setBusy(false);}}
 async function saveProduct(product:ResellerProduct){setBusy(true);setError("");try{await request("reseller_product_update",{product_id:product.id,commission_ngn:Number(amounts[product.id]??settings.find(x=>x.product_id===product.id)?.commission_ngn??0),is_available:enabled[product.id]??settings.find(x=>x.product_id===product.id)?.is_available??false});await load();}catch(e){setError(e instanceof Error?e.message:"Could not save product commission.");}finally{setBusy(false);}}
 async function payoutDecision(item:ResellerPayout,status:"paid"|"rejected"){if(!window.confirm(status==="paid"?"Confirm that this bank transfer has been completed?":"Reject this payout request?"))return;setBusy(true);try{await request("reseller_payout_update",{id:item.id,status});await load();}catch(e){setError(e instanceof Error?e.message:"Could not update payout.");}finally{setBusy(false);}}
 const fmt=(v:number|string)=>new Intl.NumberFormat("en-NG",{style:"currency",currency:"NGN",maximumFractionDigits:0}).format(Number(v||0));
 return <section className="pm-reseller-admin" id="pm-reseller-management">
  <div className="pm-reseller-admin-head"><div><span className="pm-admin-eyebrow">GROWTH PROGRAMME</span><h2>Reseller management</h2><p>Approve applications, set fixed commissions and process withdrawals.</p></div><button onClick={()=>void load()} disabled={busy}>{busy?"Loading…":"↻ Refresh"}</button></div>
  {error&&<p className="pm-sales-error">{error}</p>}
  <div className="pm-reseller-admin-block"><h3>Applications · {applications.length}</h3>{applications.length?applications.map(a=><article key={a.id}><div><b>{a.full_name}</b><small>{a.business_name||"Individual"} · {a.email||"No email"} · {a.phone}</small><p>{a.details}</p><span className={"pm-reseller-state "+a.status}>{a.status}</span></div><div className="pm-reseller-actions">{a.status!=="approved"&&<button onClick={()=>void applicationDecision(a,"approved")} disabled={busy}>Approve</button>}{a.status==="pending"&&<button onClick={()=>void applicationDecision(a,"reviewing")} disabled={busy}>Review</button>}{a.status!=="rejected"&&<button className="danger" onClick={()=>void applicationDecision(a,"rejected")} disabled={busy}>Reject</button>}</div></article>):<p className="pm-reseller-empty">No reseller applications yet.</p>}</div>
  <div className="pm-reseller-admin-block"><h3>Product commissions</h3><p className="pm-reseller-help">Set the fixed amount a reseller earns when customer payment is verified. Only enabled products appear in reseller dashboards.</p>{products.map(p=>{const setting=settings.find(x=>x.product_id===p.id);return <article className="pm-reseller-product-row" key={p.id}><div><b>{p.name}</b><small>Retail price {fmt(p.price)}</small></div><label>Commission (₦)<input type="number" min="0" step="1" value={amounts[p.id]??String(setting?.commission_ngn??0)} onChange={e=>setAmounts(old=>({...old,[p.id]:e.target.value}))}/></label><label className="pm-reseller-toggle"><input type="checkbox" checked={enabled[p.id]??setting?.is_available??false} onChange={e=>setEnabled(old=>({...old,[p.id]:e.target.checked}))}/> Available</label><button onClick={()=>void saveProduct(p)} disabled={busy}>Save</button></article>;})}</div>
  <div className="pm-reseller-admin-block"><h3>Withdrawal requests · {payouts.length}</h3>{payouts.length?payouts.map(p=><article key={p.id}><div><b>{fmt(p.amount_ngn)} · {p.bank_name}</b><small>{p.account_name} · {p.account_number}</small><span className={"pm-reseller-state "+p.status}>{p.status}</span></div>{p.status==="pending"&&<div className="pm-reseller-actions"><button onClick={()=>void payoutDecision(p,"paid")} disabled={busy}>Mark paid</button><button className="danger" onClick={()=>void payoutDecision(p,"rejected")} disabled={busy}>Reject</button></div>}</article>):<p className="pm-reseller-empty">No payout requests yet.</p>}</div>
  <p className="pm-sales-foot">Last synced: {updated||"Not yet synced"}. Confirm bank transfers before marking payouts paid.</p>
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
    <section className="pm-admin-welcome"><div><span className="pm-admin-eyebrow">WORKSPACE OVERVIEW</span><h1>Welcome back, Admin 👋</h1><p>Control your reseller network, catalogue, orders and payouts.</p></div><div className="pm-admin-orb">✦</div></section>
    <div className="pm-admin-section-title"><div><span className="pm-admin-eyebrow">QUICK ACTIONS</span><h2>Manage the reseller business</h2></div><span className="pm-admin-count">07 CONTROLS</span></div>
    <section className="pm-admin-grid">{cards.map((card) => <button className={`pm-admin-card pm-${card.tone}`} key={card.title} onClick={() => open(card.href)}><span className="pm-admin-card-icon">{card.icon}</span><span className="pm-admin-card-title">{card.title}</span><span className="pm-admin-card-detail">{card.detail}</span><span className="pm-admin-card-arrow">↗</span></button>)}</section><SalesAnalytics />
    <OrderManagement />
    <ResellerManagement />
    <footer className="pm-admin-footer"><span>PLUGMARKET · ADMIN</span><span>Secure workspace</span></footer>
  </main>;
}
