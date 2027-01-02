import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import CategoryIcon from "../components/CategoryIcon";

declare global { interface TelegramWebApp { initData?: string; ready?: () => void; expand?: () => void; openTelegramLink?: (url: string) => void } interface Window { Telegram?: { WebApp?: TelegramWebApp } } }
const ADMIN_API = "https://khqecvuauvsrqvmebsae.supabase.co/functions/v1/admin-dashboard-api";
async function adminRequest(action: string, extra: Record<string, unknown> = {}) {
  const session = await fetch("/api/admin-login", { method: "GET", credentials: "same-origin", cache: "no-store" });
  if (!session.ok) {
    window.location.replace("/admin");
    throw new Error("Admin session expired. Sign in again to continue.");
  }
  const webApp = window.Telegram?.WebApp;
  webApp?.ready?.();
  webApp?.expand?.();
  let initData = webApp?.initData || sessionStorage.getItem("pm_telegram_init_data") || "";
  for (let attempt = 0; !initData && attempt < 20; attempt++) {
    await new Promise(resolve => setTimeout(resolve, 100));
    initData = window.Telegram?.WebApp?.initData || sessionStorage.getItem("pm_telegram_init_data") || "";
  }
  if (!initData) throw new Error("Telegram did not provide launch verification. Close this Mini App, return to the official PlugMarket admin bot, and tap Open Admin Dashboard again.");
  const response = await fetch(ADMIN_API, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ initData, action, ...extra }) });
  const result = await response.json();
  if (!response.ok) throw new Error(result.error ?? "Admin request failed.");
  return result.data;
}
type Category = { id: string; name: string; slug: string; description?: string | null; image_url?: string | null; display_order?: number; is_featured?: boolean; is_active?: boolean };
type Subcategory = { id: string; category_id: string; name: string; slug: string };
type Product = { id: string; name: string; slug: string; description: string | null; image_url: string | null; price: number; wholesale_price?: number | null; recommended_retail_price?: number | null; stock_quantity: number | null; slots_available: number | null; quality: string; status: "active" | "draft" | "archived"; category_id: string | null; subcategory_id?: string | null; category?: { name: string }[] | null; created_at: string };
type SubProduct = { id: string; product_id: string; name: string; slug: string; description: string | null; price: number; image_url: string | null; stock_quantity: number | null; available_slots: number | null; quality: string; status: "active" | "draft" | "archived" };
type SupplierProfile = { id:string; business_name:string; contact_email:string; country_code:string; status:string; admin_note:string|null; created_at:string };
type SupplierSubmission = { id:string; supplier_id:string; category_id:string; product_name:string; description:string|null; image_url:string|null; requested_wholesale_price:number|string; recommended_retail_price:number|string|null; currency:string; available_quantity:number|null; fulfilment_method:string; compliance_notes:string|null; status:string; admin_note:string|null; product_id:string|null; created_at:string };
type DomainRequest = {id:string;reseller_id:string;request_type:string;domain_name:string;registration_years:number;requested_for:string;customer_name:string|null;customer_email:string|null;customer_phone:string|null;notes:string|null;status:string;quoted_price:number|string|null;admin_note:string|null;registrar_reference:string|null;created_at:string;reseller?:{display_name:string;reseller_code:string}|null};
type Order = { id:string; order_number:string; status:string; payment_status:string; total_amount:number; currency:string; customer_name:string; customer_email:string|null; customer_phone:string|null; created_at:string; payment_method:string|null; payment_reference:string|null; receipt_url:string|null; items:{id:string;product_name:string;unit_price:number;quantity:number;line_total:number}[] };
type Draft = { name: string; description: string; price: string; wholesale_price: string; recommended_retail_price: string; category_id: string; image_url: string; stock_quantity: string; slots_available: string; quality: string; status: "active" | "draft" };
type ServiceDraft = { name: string; description: string; price: string; image_url: string; stock_quantity: string; available_slots: string; quality: string; status: "active" | "draft" };
const emptyDraft: Draft = { name: "", description: "", price: "", wholesale_price: "", recommended_retail_price: "", category_id: "", image_url: "", stock_quantity: "", slots_available: "", quality: "Standard", status: "active" };
const emptyService: ServiceDraft = { name: "", description: "", price: "", image_url: "", stock_quantity: "", available_slots: "", quality: "Standard", status: "draft" };
const slugify = (s: string) => s.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const money = (v: number) => new Intl.NumberFormat("en-NG", { style: "currency", currency: "NGN", maximumFractionDigits: 0 }).format(Number(v || 0));

export default function ProductDashboard() {
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [subcategories, setSubcategories] = useState<Subcategory[]>([]);
  const [categorySearch, setCategorySearch] = useState("");
  const [selectedCategoryId, setSelectedCategoryId] = useState<string | null>(null);
  const [categoryDraft, setCategoryDraft] = useState({name:"",description:"",image_url:"",display_order:"0",is_featured:false});
  const [subcategoryName, setSubcategoryName] = useState("");
  const [subProducts, setSubProducts] = useState<SubProduct[]>([]);
  const [checking, setChecking] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [editing, setEditing] = useState<Product | null>(null);
  const [editorOpen, setEditorOpen] = useState(false);
  const [draft, setDraft] = useState<Draft>(emptyDraft);
  const [selectedProductId, setSelectedProductId] = useState<string | null>(null);
  const [editingServiceId, setEditingServiceId] = useState<string | null>(null);
  const [serviceDraft, setServiceDraft] = useState<ServiceDraft>(emptyService);
  const [activeTab, setActiveTab] = useState<"products" | "categories" | "orders" | "suppliers" | "domains">(() => { const tab=new URLSearchParams(window.location.search).get("tab"); return tab==="categories"||tab==="suppliers"||tab==="domains" ? tab : "orders"; });
  const [editingCategory, setEditingCategory] = useState<Category | null>(null);
  const [orders, setOrders] = useState<Order[]>([]);
  const [ordersLoading, setOrdersLoading] = useState(false);
  const [orderFilter, setOrderFilter] = useState("all");
  const [orderBusy, setOrderBusy] = useState<string | null>(null);
  const [supplierProfiles,setSupplierProfiles]=useState<SupplierProfile[]>([]);
  const [supplierSubmissions,setSupplierSubmissions]=useState<SupplierSubmission[]>([]);
  const [suppliersLoading,setSuppliersLoading]=useState(false);
  const [domainRequests,setDomainRequests]=useState<DomainRequest[]>([]);
  const [domainsLoading,setDomainsLoading]=useState(false);
  const [domainEdits,setDomainEdits]=useState<Record<string,{status:string;quoted_price:string;admin_note:string;registrar_reference:string}>>({});

  const loadData = useCallback(async () => {
    const data = await adminRequest("load");
    setProducts((data.products ?? []) as Product[]);
    setCategories((data.categories ?? []) as Category[]);
    setSubcategories((data.subcategories ?? []) as Subcategory[]);
    setSubProducts((data.subProducts ?? []) as SubProduct[]);
  }, []);

  useEffect(() => {
    let live = true;
    (async () => {
      try { await loadData(); await loadOrders(); if (activeTab === "suppliers") await loadSuppliers(); }
      catch (e) { if (live) setError(e instanceof Error ? e.message : "Could not verify Telegram admin access."); }
      finally { if (live) setChecking(false); }
    })();
    return () => { live = false; };
  }, [loadData]);

  const visibleProducts = useMemo(() => products.filter(p => {
    const q = query.trim().toLowerCase();
    return (!q || p.name.toLowerCase().includes(q) || (p.description ?? "").toLowerCase().includes(q))
      && (statusFilter === "all" || p.status === statusFilter)
      && (categoryFilter === "all" || p.category_id === categoryFilter);
  }), [products, query, statusFilter, categoryFilter]);
  const stats = { total: products.length, active: products.filter(p => p.status === "active").length, drafts: products.filter(p => p.status === "draft").length, low: products.filter(p => p.stock_quantity !== null && p.stock_quantity <= 5 && p.status !== "archived").length };

  function startNew() { setActiveTab("products"); setEditing(null); setDraft(emptyDraft); setEditorOpen(true); setError(""); setNotice(""); }
  function startEdit(p: Product) {
    setEditing(p);
    setDraft({ name: p.name, description: p.description ?? "", price: String(p.price), wholesale_price: p.wholesale_price == null ? "" : String(p.wholesale_price), recommended_retail_price: String(p.recommended_retail_price ?? p.price), category_id: p.category_id ?? "", image_url: p.image_url ?? "", stock_quantity: p.stock_quantity === null ? "" : String(p.stock_quantity), slots_available: String(p.slots_available ?? ""), quality: p.quality ?? "Standard", status: p.status === "active" ? "active" : "draft" });
    setEditorOpen(true); setError(""); setNotice("");
  }
  async function saveProduct(e: FormEvent<HTMLFormElement>) {
    e.preventDefault(); setBusy(true); setError(""); setNotice("");
    try {
      const payload = { name: draft.name.trim(), slug: slugify(draft.name), description: draft.description.trim() || null, price: Number(draft.recommended_retail_price || draft.price), wholesale_price: draft.wholesale_price === "" ? null : Number(draft.wholesale_price), recommended_retail_price: Number(draft.recommended_retail_price || draft.price), category_id: draft.category_id, image_url: draft.image_url.trim() || null, stock_quantity: draft.stock_quantity === "" ? null : Number(draft.stock_quantity), slots_available: draft.slots_available === "" ? null : Number(draft.slots_available), quality: draft.quality, status: draft.status };
      await adminRequest("save_product", { id: editing?.id, payload });
      setNotice(editing ? "Product updated." : "Product created."); setEditing(null); setDraft(emptyDraft); setEditorOpen(false); await loadData();
    } catch (e) { setError(e instanceof Error ? e.message : "Could not save product."); }
    finally { setBusy(false); }
  }
  async function changeStatus(p: Product, status: Product["status"]) {
    setBusy(true); setError(""); setNotice("");
    try { await adminRequest("set_status", { id: p.id, status }); setNotice("Product status updated."); await loadData(); }
    catch (e) { setError(e instanceof Error ? e.message : "Could not update status."); }
    finally { setBusy(false); }
  }
  async function removeProduct(p: Product) {
    if (!window.confirm("Delete " + p.name + "? This cannot be undone.")) return;
    setBusy(true); setError(""); setNotice("");
    try { await adminRequest("delete_product", { id: p.id }); setNotice("Product deleted."); await loadData(); }
    catch (e) { setError(e instanceof Error ? e.message : "Could not delete product."); }
    finally { setBusy(false); }
  }
  function editService(s: SubProduct) {
    setEditingServiceId(s.id);
    setServiceDraft({ name: s.name, description: s.description ?? "", price: String(s.price), image_url: s.image_url ?? "", stock_quantity: s.stock_quantity === null ? "" : String(s.stock_quantity), available_slots: s.available_slots === null ? "" : String(s.available_slots), quality: s.quality ?? "Standard", status: s.status === "active" ? "active" : "draft" });
  }
  async function saveService(e: FormEvent<HTMLFormElement>) {
    e.preventDefault(); if (!selectedProductId) return;
    setBusy(true); setError(""); setNotice("");
    try {
      const payload = { product_id: selectedProductId, name: serviceDraft.name.trim(), slug: slugify(serviceDraft.name), description: serviceDraft.description.trim() || null, price: Number(serviceDraft.price), image_url: serviceDraft.image_url.trim() || null, stock_quantity: serviceDraft.stock_quantity === "" ? null : Number(serviceDraft.stock_quantity), available_slots: serviceDraft.available_slots === "" ? null : Number(serviceDraft.available_slots), quality: serviceDraft.quality, status: serviceDraft.status };
      await adminRequest("save_service", { id: editingServiceId ?? undefined, payload });
      setNotice(editingServiceId ? "Service updated." : "Service added."); setEditingServiceId(null); setServiceDraft(emptyService); await loadData();
    } catch (e) { setError(e instanceof Error ? e.message : "Could not save service."); }
    finally { setBusy(false); }
  }
  async function deleteService(s: SubProduct) {
    if (!window.confirm("Delete service " + s.name + "?")) return;
    setBusy(true);
    try { await adminRequest("delete_service", { id: s.id }); setNotice("Service deleted."); await loadData(); }
    catch (e) { setError(e instanceof Error ? e.message : "Could not delete service."); }
    finally { setBusy(false); }
  }

  async function saveCategory(e: FormEvent<HTMLFormElement>) {
    e.preventDefault(); setBusy(true); setError(""); setNotice("");
    try {
      const name = categoryDraft.name.trim();
      await adminRequest("save_category", { id: editingCategory?.id, payload: { name, slug: slugify(name), description: categoryDraft.description.trim() || null, image_url: categoryDraft.image_url.trim() || null, display_order: Number(categoryDraft.display_order || 0), is_featured: categoryDraft.is_featured, is_active: editingCategory?.is_active ?? true } });
      setNotice(editingCategory ? "Category updated." : "Category created.");
      setCategoryDraft({name:"",description:"",image_url:"",display_order:"0",is_featured:false}); setEditingCategory(null); await loadData();
    } catch (e) { setError(e instanceof Error ? e.message : "Could not save category."); }
    finally { setBusy(false); }
  }
  async function setCategoryFlag(c: Category, field: "is_active" | "is_featured", value: boolean) {
    setBusy(true); setError(""); setNotice("");
    try { await adminRequest("category_update", {id:c.id,payload:{[field]:value}}); setNotice("Category settings updated."); await loadData(); }
    catch(e) { setError(e instanceof Error ? e.message : "Could not update category."); } finally { setBusy(false); }
  }
  async function deleteCategory(c: Category) {
    if (!window.confirm("Delete "+c.name+"? Categories with products must be emptied first.")) return;
    setBusy(true); setError(""); setNotice("");
    try { await adminRequest("delete_category",{id:c.id}); setNotice("Category deleted."); setSelectedCategoryId(null); await loadData(); }
    catch(e) { setError(e instanceof Error ? e.message : "Could not delete category."); } finally { setBusy(false); }
  }
  async function moveProduct(p: Product, categoryId: string, subcategoryId: string | null = null) {
    setBusy(true); setError(""); setNotice("");
    try { await adminRequest("move_product_category",{id:p.id,category_id:categoryId || null,subcategory_id:subcategoryId}); setNotice("Product moved."); await loadData(); }
    catch(e) { setError(e instanceof Error ? e.message : "Could not move product."); } finally { setBusy(false); }
  }
  async function saveSubcategory(e: FormEvent<HTMLFormElement>) {
    e.preventDefault(); if (!selectedCategoryId) return;
    setBusy(true); setError(""); setNotice("");
    try { await adminRequest("save_subcategory",{payload:{category_id:selectedCategoryId,name:subcategoryName.trim(),slug:slugify(subcategoryName)}}); setSubcategoryName(""); setNotice("Subcategory added."); await loadData(); }
    catch(e) { setError(e instanceof Error ? e.message : "Could not add subcategory."); } finally { setBusy(false); }
  }
  async function deleteSubcategory(sc: Subcategory) {
    if (!window.confirm("Delete "+sc.name+"?")) return;
    setBusy(true);
    try { await adminRequest("delete_subcategory",{id:sc.id}); setNotice("Subcategory deleted."); await loadData(); }
    catch(e) { setError(e instanceof Error ? e.message : "Could not delete subcategory."); } finally { setBusy(false); }
  }

  async function loadDomainRequests() { setDomainsLoading(true);setError("");try{const data=await adminRequest("domain_requests_load");const rows=(data??[]) as DomainRequest[];setDomainRequests(rows);setDomainEdits(Object.fromEntries(rows.map(d=>[d.id,{status:d.status,quoted_price:d.quoted_price==null?"":String(d.quoted_price),admin_note:d.admin_note??"",registrar_reference:d.registrar_reference??""}])));}catch(e){setError(e instanceof Error?e.message:"Could not load domain requests.");}finally{setDomainsLoading(false);} }
  async function saveDomainRequest(d:DomainRequest) { const edit=domainEdits[d.id];if(!edit)return;setBusy(true);setError("");setNotice("");try{await adminRequest("domain_request_update",{id:d.id,...edit});setNotice("Domain request updated.");await loadDomainRequests();}catch(e){setError(e instanceof Error?e.message:"Could not update domain request.");}finally{setBusy(false);} }

  async function loadSuppliers() {
    setSuppliersLoading(true); setError("");
    try { const data=await adminRequest("suppliers_load"); setSupplierProfiles((data.suppliers??[]) as SupplierProfile[]); setSupplierSubmissions((data.submissions??[]) as SupplierSubmission[]); }
    catch(e) { setError(e instanceof Error?e.message:"Could not load suppliers."); }
    finally { setSuppliersLoading(false); }
  }
  async function reviewSupplier(s:SupplierProfile,status:"approved"|"rejected"|"suspended") {
    if(!window.confirm((status==="approved"?"Approve ":status==="rejected"?"Reject ":"Suspend ")+s.business_name+"?"))return;
    setBusy(true);setError("");setNotice("");
    try { await adminRequest("supplier_profile_update",{id:s.id,status});setNotice("Supplier status updated.");await loadSuppliers(); }
    catch(e){setError(e instanceof Error?e.message:"Could not update supplier.");}finally{setBusy(false);}
  }
  async function reviewSupplierProduct(s:SupplierSubmission,decision:"approved"|"rejected"|"needs_changes") {
    const prompt=decision==="approved"?"Approve this submission and create a draft product in the catalogue?":decision==="rejected"?"Reject this product submission?":"Send this submission back for changes?";
    if(!window.confirm(prompt))return;
    setBusy(true);setError("");setNotice("");
    try { await adminRequest("supplier_submission_update",{id:s.id,decision});setNotice(decision==="approved"?"Submission approved. A draft product was created; review its price and publish it from Products.":"Submission review saved.");await loadSuppliers();await loadData(); }
    catch(e){setError(e instanceof Error?e.message:"Could not review product submission.");}finally{setBusy(false);}
  }

  async function loadOrders() {
    setOrdersLoading(true); setError("");
    try { const data = await adminRequest("orders_load"); setOrders((data ?? []) as Order[]); }
    catch (e) { setError(e instanceof Error ? e.message : "Could not load orders."); }
    finally { setOrdersLoading(false); }
  }
  async function decideOrder(order: Order, decision: "verified" | "rejected") {
    const label = decision === "verified" ? "verify this payment and deduct inventory" : "reject this payment";
    if (!window.confirm("Are you sure you want to " + label + " for order " + order.order_number + "?")) return;
    setOrderBusy(order.id); setError(""); setNotice("");
    try {
      await adminRequest("order_update", { id: order.id, decision });
      setNotice(decision === "verified" ? "Payment verified. Inventory was updated automatically." : "Payment rejected. Any previously consumed inventory was restored.");
      await loadOrders();
    } catch (e) { setError(e instanceof Error ? e.message : "Could not update order."); }
    finally { setOrderBusy(null); }
  }
  async function showOrders() { setActiveTab("orders"); await loadOrders(); }

  if (checking) return <main className="pd-page"><div className="pd-loading">Verifying Telegram admin access…</div></main>;
  if (error && products.length === 0) return <main className="pd-page pd-auth-wrap"><section className="pd-auth"><a className="pd-brand" href="/admin"><span className="pd-mark">P</span> PlugMarket <span>/ Admin</span></a><span className="pd-kicker">TELEGRAM ADMIN VERIFICATION</span><h1>Product catalogue</h1><p>{error}</p><a className="pd-back" href="/admin">← Back to admin dashboard</a></section></main>;

  return <main className="pd-page">
    <header className="pd-topbar"><a className="pd-brand" href="/admin"><span className="pd-mark">P</span> PlugMarket <span>/ Admin</span></a><div className="pd-user"><span>Verified Telegram admin</span><button onClick={() => { window.location.href = "/admin"; }}>Admin home</button></div></header>
    <nav className="pd-mobile-nav" aria-label="Admin sections"><button className={activeTab==="products"?"active":""} onClick={()=>setActiveTab("products")}>▦ Products</button><button className={activeTab==="categories"?"active":""} onClick={()=>{setActiveTab("categories");setEditorOpen(false);setError("");setNotice("");}}>▤ Categories</button><button className={activeTab==="suppliers"?"active":""} onClick={()=>{setActiveTab("suppliers");void loadSuppliers();}}>♙ Suppliers</button><button className={activeTab==="domains"?"active":""} onClick={()=>{setActiveTab("domains");void loadDomainRequests();}}>⌘ Domains</button><button className={activeTab==="orders"?"active":""} onClick={()=>void showOrders()}>▣ Orders</button></nav>
    <div className="pd-layout">
      <aside className="pd-sidebar"><span className="pd-kicker">WORKSPACE</span><button className={activeTab === "products" ? "pd-side-active" : ""} onClick={() => setActiveTab("products")}>▦　Product catalogue</button><button className={activeTab === "categories" ? "pd-side-active" : ""} onClick={() => { setActiveTab("categories"); setEditorOpen(false); setError(""); setNotice(""); }}>▤　Categories</button><button className={activeTab === "suppliers" ? "pd-side-active" : ""} onClick={() => { setActiveTab("suppliers"); void loadSuppliers(); }}>♙　Suppliers</button><button className={activeTab === "domains" ? "pd-side-active" : ""} onClick={() => { setActiveTab("domains"); void loadDomainRequests(); }}>⌘　Domain requests</button><button className={activeTab === "orders" ? "pd-side-active" : ""} onClick={() => void showOrders()}>▣　Orders & receipts</button><a href="/">↗　View marketplace</a><div className="pd-side-note"><b>Catalogue control</b><p>Manage products, services, stock and slots.</p></div></aside>
      <section className="pd-content">
        <div className="pd-heading"><div><span className="pd-kicker">OVERVIEW / {activeTab === "categories" ? "CATEGORIES" : activeTab === "suppliers" ? "SUPPLIERS" : activeTab === "domains" ? "DOMAINS" : activeTab === "orders" ? "ORDERS" : "PRODUCTS"}</span><h1>{activeTab === "categories" ? "Categories" : activeTab === "suppliers" ? "Supplier management" : activeTab === "domains" ? "Domain requests" : activeTab === "orders" ? "Orders & receipts" : "Product catalogue"}</h1><p>{activeTab === "categories" ? "Create and organise the wholesale catalogue categories." : activeTab === "suppliers" ? "Approve suppliers and review the products they submit." : activeTab === "domains" ? "Review domain registrations, renewals and transfers requested by resellers." : activeTab === "orders" ? "Review customer orders and payment receipts." : "Manage wholesale listings, prices and stock from one place."}</p></div>{activeTab === "products" && <button className="pd-primary pd-add" onClick={startNew}>＋ Add product</button>}</div>
        {activeTab === "domains" ? <section className="pd-table-card" style={{marginTop:24}}><div className="pd-table-head"><div><span className="pd-kicker">DOMAIN SERVICES</span><h2>Reseller domain requests</h2><p>Check availability with your registrar, then send a quote and update the fulfilment status. Do not mark complete until registration or transfer is confirmed.</p></div><button className="pd-quiet" onClick={()=>void loadDomainRequests()} disabled={domainsLoading}>{domainsLoading?"Loading…":"↻ Refresh"}</button></div>{error&&<div className="pd-alert pd-error">{error}</div>}{notice&&<div className="pd-alert pd-success">{notice}</div>}{domainsLoading?<div className="pd-empty">Loading domain requests…</div>:domainRequests.length===0?<div className="pd-empty">No domain requests have been submitted.</div>:<div className="pd-product-list">{domainRequests.map(d=>{const edit=domainEdits[d.id]??{status:d.status,quoted_price:d.quoted_price==null?"":String(d.quoted_price),admin_note:d.admin_note??"",registrar_reference:d.registrar_reference??""};return <article className="pd-product-row" key={d.id} style={{alignItems:"flex-start",flexWrap:"wrap"}}><div className="pd-product-info"><strong>{d.domain_name}</strong><span>{d.request_type.replaceAll("_"," ")} · {d.registration_years} year(s) · For: {d.requested_for==="customer"?(d.customer_name??"Customer"):"Reseller"}</span><small>{d.reseller?.display_name??"Reseller"} ({d.reseller?.reseller_code??d.reseller_id}) · {new Date(d.created_at).toLocaleString()}</small>{d.customer_email&&<small>{d.customer_email} · {d.customer_phone??""}</small>}{d.notes&&<small>Request notes: {d.notes}</small>}</div><div style={{display:"grid",gap:8,flex:"1 1 280px",maxWidth:520}}><label>Status<select value={edit.status} onChange={e=>setDomainEdits(v=>({...v,[d.id]:{...edit,status:e.target.value}}))}>{["pending","quoted","awaiting_payment","in_progress","completed","rejected"].map(s=><option key={s} value={s}>{s.replaceAll("_"," ")}</option>)}</select></label><label>Quote (₦)<input type="number" min="0" step="1" value={edit.quoted_price} onChange={e=>setDomainEdits(v=>({...v,[d.id]:{...edit,quoted_price:e.target.value}}))} placeholder="Leave blank until quoted"/></label><label>Registrar reference<input value={edit.registrar_reference} onChange={e=>setDomainEdits(v=>({...v,[d.id]:{...edit,registrar_reference:e.target.value}}))} placeholder="Registrar order / ticket ID"/></label><label>Admin note<textarea rows={2} value={edit.admin_note} onChange={e=>setDomainEdits(v=>({...v,[d.id]:{...edit,admin_note:e.target.value}}))} placeholder="Availability, quote expiry, payment instructions…"/></label><button className="pd-primary" disabled={busy} onClick={()=>void saveDomainRequest(d)}>{busy?"Saving…":"Save request update"}</button></div></article>})}</div>}</section> : activeTab === "suppliers" ? <section className="pd-table-card" style={{marginTop:24}}>
          {notice&&<div className="pd-alert pd-success">{notice}</div>}{error&&<div className="pd-alert pd-error">{error}</div>}
          <div className="pd-table-head"><div><span className="pd-kicker">SUPPLIER NETWORK</span><h2>Supplier applications</h2><p>Only approved suppliers can submit products. You retain final publication and pricing control.</p></div><button className="pd-quiet" onClick={()=>void loadSuppliers()} disabled={suppliersLoading}>{suppliersLoading?"Loading…":"↻ Refresh"}</button></div>
          {suppliersLoading?<div className="pd-empty">Loading suppliers…</div>:supplierProfiles.length===0?<div className="pd-empty">No supplier applications yet.</div>:<div className="pd-product-list">{supplierProfiles.map(s=><article className="pd-product-row" key={s.id} style={{flexWrap:"wrap"}}><div className="pd-product-info"><strong>{s.business_name}</strong><span>{s.contact_email} · {s.country_code}</span><small>{new Date(s.created_at).toLocaleDateString()} · {s.status}</small>{s.admin_note&&<small>Admin note: {s.admin_note}</small>}</div><span className={"pd-status "+(s.status==="approved"?"pd-active":s.status==="rejected"?"pd-archived":"pd-draft")}>{s.status}</span><div className="pd-actions">{s.status!=="approved"&&<button className="pd-primary" disabled={busy} onClick={()=>void reviewSupplier(s,"approved")}>Approve</button>}{s.status!=="rejected"&&<button className="pd-delete" disabled={busy} onClick={()=>void reviewSupplier(s,"rejected")}>Reject</button>}{s.status==="approved"&&<button className="pd-delete" disabled={busy} onClick={()=>void reviewSupplier(s,"suspended")}>Suspend</button>}</div></article>)}</div>}
          <div className="pd-table-head" style={{marginTop:28}}><div><h2>Product submissions</h2><p>Approving a submission creates a draft listing. Check supplier terms and pricing before publishing.</p></div></div>
          {supplierSubmissions.length===0?<div className="pd-empty">No supplier product submissions yet.</div>:<div className="pd-product-list">{supplierSubmissions.map(s=>{const supplier=supplierProfiles.find(x=>x.id===s.supplier_id);const category=categories.find(x=>x.id===s.category_id);return <article className="pd-product-row" key={s.id} style={{alignItems:"flex-start",flexWrap:"wrap"}}><div className="pd-thumb">{s.image_url?<img src={s.image_url} alt=""/>:<CategoryIcon category={category?.name} productName={s.product_name}/>}</div><div className="pd-product-info"><strong>{s.product_name}</strong><span>{supplier?.business_name??"Supplier"} · {category?.name??"Category unavailable"}</span><small>{s.currency} {Number(s.requested_wholesale_price).toFixed(2)} wholesale · Retail suggestion: {s.recommended_retail_price==null?"—":s.currency+" "+Number(s.recommended_retail_price).toFixed(2)}</small><small>Stock: {s.available_quantity??"On demand"} · {s.fulfilment_method} · {s.status}</small>{s.compliance_notes&&<small>Supplier notes: {s.compliance_notes}</small>}{s.admin_note&&<small>Admin note: {s.admin_note}</small>}</div><div className="pd-actions">{s.status==="pending"||s.status==="needs_changes"?<><button className="pd-primary" disabled={busy} onClick={()=>void reviewSupplierProduct(s,"approved")}>Approve to draft</button><button disabled={busy} onClick={()=>void reviewSupplierProduct(s,"needs_changes")}>Needs changes</button><button className="pd-delete" disabled={busy} onClick={()=>void reviewSupplierProduct(s,"rejected")}>Reject</button></>:<span className={"pd-status "+(s.status==="approved"?"pd-active":"pd-archived")}>{s.status}</span>}</div></article>})}</div>}
        </section> : activeTab === "categories" ? <>
          {notice && <div className="pd-alert pd-success">{notice}</div>}{error && <div className="pd-alert pd-error">{error}</div>}
          <div className="pd-stats" style={{marginTop:22}}>
            <article><span>Total categories</span><strong>{categories.length}</strong><small>Catalogue groups</small></article>
            <article><span>Active</span><strong>{categories.filter(c=>c.is_active!==false).length}</strong><small>Visible to customers</small></article>
            <article><span>Total products</span><strong>{products.length}</strong><small>Across categories</small></article>
            <article><span>Unassigned</span><strong>{products.filter(p=>!p.category_id).length}</strong><small>Need a category</small></article>
          </div>
          <section className="pd-editor" style={{marginTop:20}}>
            <div className="pd-editor-head"><div><span className="pd-kicker">{editingCategory?"UPDATE CATEGORY":"NEW CATEGORY"}</span><h2>{editingCategory?"Edit category":"Create a category"}</h2></div>{editingCategory&&<button type="button" className="pd-quiet" onClick={()=>{setEditingCategory(null);setCategoryDraft({name:"",description:"",image_url:"",display_order:"0",is_featured:false});}}>Cancel</button>}</div>
            <form onSubmit={saveCategory}><div className="pd-form-grid">
              <label>Category name<input required maxLength={60} value={categoryDraft.name} onChange={e=>setCategoryDraft({...categoryDraft,name:e.target.value})} placeholder="e.g. Social Media"/></label>
              <label>Display order<input type="number" min="0" value={categoryDraft.display_order} onChange={e=>setCategoryDraft({...categoryDraft,display_order:e.target.value})}/></label>
              <label className="pd-wide">Image URL<input type="url" value={categoryDraft.image_url} onChange={e=>setCategoryDraft({...categoryDraft,image_url:e.target.value})} placeholder="https://…"/></label>
              <label className="pd-wide">Description<textarea rows={2} value={categoryDraft.description} onChange={e=>setCategoryDraft({...categoryDraft,description:e.target.value})} placeholder="What customers can find here"/></label>
              <label style={{display:"flex",alignItems:"center",gap:8}}><input type="checkbox" checked={categoryDraft.is_featured} onChange={e=>setCategoryDraft({...categoryDraft,is_featured:e.target.checked})}/> Feature category</label>
            </div><div className="pd-editor-actions"><button className="pd-primary" disabled={busy||!categoryDraft.name.trim()}>{busy?"Saving…":editingCategory?"Save category":"Create category"}</button></div></form>
          </section>
          <div className="pd-toolbar" style={{marginTop:18}}><input value={categorySearch} onChange={e=>setCategorySearch(e.target.value)} placeholder="Search categories…" aria-label="Search categories"/><button className="pd-quiet" onClick={()=>void loadData()}>↻ Refresh</button></div>
          {selectedCategoryId ? (()=>{const c=categories.find(x=>x.id===selectedCategoryId); if(!c)return null; const assigned=products.filter(p=>p.category_id===c.id); const children=subcategories.filter(sc=>sc.category_id===c.id); return <section className="pd-table-card" style={{marginTop:16}}>
            <div className="pd-table-head"><div><button className="pd-quiet" onClick={()=>setSelectedCategoryId(null)}>← All categories</button><h2 style={{marginTop:10}}>{c.name}</h2><p>{c.description||"Manage products and subcategories in this category."}</p></div><span className={"pd-status "+(c.is_active===false?"pd-archived":"pd-active")}>{c.is_active===false?"Hidden":"Published"}</span></div>
            <div className="pd-stats"><article><span>Products</span><strong>{assigned.length}</strong></article><article><span>Subcategories</span><strong>{children.length}</strong></article></div>
            <div className="pd-editor" style={{marginTop:14}}><h3>Subcategories</h3><form onSubmit={saveSubcategory} className="pd-inline-form"><input required value={subcategoryName} onChange={e=>setSubcategoryName(e.target.value)} placeholder="New subcategory name"/><button className="pd-primary" disabled={busy||!subcategoryName.trim()}>＋ Add</button></form>
              {children.map(sc=><article className="pd-product-row" key={sc.id}><div className="pd-product-info"><strong>{sc.name}</strong></div><button className="pd-delete" onClick={()=>void deleteSubcategory(sc)}>Delete</button></article>)}
            </div>
            <div className="pd-table-head" style={{marginTop:18}}><div><h2>Products in {c.name}</h2><p>Move products between categories.</p></div><button className="pd-quiet" onClick={startNew}>＋ Add product</button></div>
            {assigned.length===0?<div className="pd-empty">No products assigned yet.</div>:<div className="pd-product-list">{assigned.map(p=><article className="pd-product-row" key={p.id}><div className="pd-thumb">{p.image_url?<img src={p.image_url} alt=""/>:<CategoryIcon category={c.name} productName={p.name}/>}</div><div className="pd-product-info"><strong>{p.name}</strong><span>{money(p.price)}</span><small>{p.status}</small></div><select aria-label={"Move "+p.name+" to category"} value={p.category_id??""} onChange={e=>void moveProduct(p,e.target.value,null)}><option value="">Unassigned</option>{categories.map(x=><option key={x.id} value={x.id}>{x.name}</option>)}</select><select aria-label={"Assign "+p.name+" to subcategory"} value={p.subcategory_id??""} onChange={e=>void moveProduct(p,c.id,e.target.value||null)}><option value="">No subcategory</option>{children.map(sc=><option key={sc.id} value={sc.id}>{sc.name}</option>)}</select></article>)}</div>}
          </section>;})() : <section className="pd-table-card" style={{marginTop:16}}><div className="pd-table-head"><div><h2>All categories</h2><p>{categories.length} categories · sorted by display order</p></div></div>
            {categories.filter(c=>c.name.toLowerCase().includes(categorySearch.trim().toLowerCase())).sort((a,b)=>(a.display_order??0)-(b.display_order??0)||a.name.localeCompare(b.name)).map(c=><article className="pd-product-row" key={c.id}>
              <div className="pd-thumb">{c.image_url?<img src={c.image_url} alt=""/>:<CategoryIcon category={c.name} size={38}/>}</div>
              <div className="pd-product-info"><strong>{c.name} {c.is_featured&&<span className="pd-status pd-active">Featured</span>}</strong><span>{products.filter(p=>p.category_id===c.id).length} products · {subcategories.filter(sc=>sc.category_id===c.id).length} subcategories</span><small>{c.description||"/"+c.slug} · Order {c.display_order??0}</small></div>
              <div className="pd-actions"><button onClick={()=>setSelectedCategoryId(c.id)}>Manage</button><button onClick={()=>{setEditingCategory(c);setCategoryDraft({name:c.name,description:c.description??"",image_url:c.image_url??"",display_order:String(c.display_order??0),is_featured:Boolean(c.is_featured)});window.scrollTo({top:0,behavior:"smooth"});}}>Edit</button><button onClick={()=>void setCategoryFlag(c,"is_featured",!c.is_featured)}>{c.is_featured?"Unfeature":"Feature"}</button><button onClick={()=>void setCategoryFlag(c,"is_active",c.is_active===false)}>{c.is_active===false?"Publish":"Hide"}</button><button className="pd-delete" onClick={()=>void deleteCategory(c)}>Delete</button></div>
            </article>)}
          </section>}
        </> : activeTab === "orders" ? <section className="pd-table-card" style={{marginTop:24}}>
          <div className="pd-table-head"><div><span className="pd-kicker">CUSTOMER PAYMENTS</span><h2>Orders & receipts</h2><p>Review submitted receipts before approving payment.</p></div><button className="pd-quiet" onClick={() => void loadOrders()} disabled={ordersLoading}>{ordersLoading ? "Loading…" : "↻ Refresh"}</button></div>
          {error && <div className="pd-alert pd-error" role="alert">{error}</div>}{notice && <div className="pd-alert pd-success">{notice}</div>}
          <div className="pd-toolbar"><select aria-label="Filter orders" value={orderFilter} onChange={e => setOrderFilter(e.target.value)}><option value="all">All orders</option><option value="pending">Awaiting payment</option><option value="verified">Verified</option><option value="rejected">Rejected</option></select><span style={{color:"#aeb7c4",fontSize:13}}>{orders.length} recent orders</span></div>
          {ordersLoading ? <div className="pd-empty">Loading customer orders…</div> : orders.filter(o => orderFilter === "all" || o.payment_status === orderFilter).length === 0 ? <div className="pd-empty"><h3>No orders found</h3><p>New customer orders with payment receipts will appear here.</p></div> :
          <div className="pd-product-list">{orders.filter(o => orderFilter === "all" || o.payment_status === orderFilter).map(o => <article key={o.id} className="pd-product-row" style={{alignItems:"flex-start",flexWrap:"wrap",gap:14}}>
            <div className="pd-product-info" style={{minWidth:220,flex:"1 1 240px"}}>
              <strong>Order #{o.order_number}</strong><span>{o.customer_name} · {o.customer_phone}</span><small>{new Date(o.created_at).toLocaleString()} · {o.payment_method === "usdt_bep20" ? "USDT BEP20" : "Bank transfer"}</small>
              {o.customer_email && <small>{o.customer_email}</small>}
              {o.payment_reference && <small>Reference: {o.payment_reference}</small>}
              <div style={{marginTop:8}}>{(o.items ?? []).map(i => <small key={i.id} style={{display:"block"}}>{i.product_name} × {i.quantity} — {money(Number(i.line_total ?? i.unit_price))}</small>)}</div>
              <strong style={{display:"block",marginTop:8,color:"#c8ff91"}}>{money(Number(o.total_amount))}</strong>
              
            </div>
            <div style={{display:"grid",gap:8,justifyItems:"end"}}>
              {o.receipt_url ? <a href={o.receipt_url} target="_blank" rel="noreferrer" className="pd-quiet" style={{display:"inline-flex",textDecoration:"none"}}>🧾 Receipt ↗</a> : <span className="pd-quiet" style={{opacity:.6}}>No receipt</span>}
              <span className={"pd-status " + (o.payment_status === "verified" ? "pd-active" : o.payment_status === "rejected" ? "pd-archived" : "pd-draft")}>{o.payment_status || "pending"}</span>
              {o.payment_status !== "verified" && o.payment_status !== "rejected" && <><button className="pd-primary" disabled={orderBusy === o.id} onClick={() => void decideOrder(o,"verified")}>{orderBusy === o.id ? "Updating…" : "Verify payment"}</button><button className="pd-delete" disabled={orderBusy === o.id} onClick={() => void decideOrder(o,"rejected")}>Reject payment</button></>}
            </div>
          </article>)}</div>}
        </section> : <>
        <div className="pd-stats"><article><span>Total products</span><strong>{stats.total}</strong><small>Across your catalogue</small></article><article><span>Published</span><strong>{stats.active}</strong><small>Visible to customers</small></article><article><span>Drafts</span><strong>{stats.drafts}</strong><small>Not on the storefront</small></article><article><span>Low stock</span><strong>{stats.low}</strong><small>5 units or fewer</small></article></div>
        {notice && <div className="pd-alert pd-success">{notice}</div>}{error && <div className="pd-alert pd-error">{error}</div>}
        <div className="pd-toolbar"><input aria-label="Search products" placeholder="Search product name or description…" value={query} onChange={e => setQuery(e.target.value)} /><select aria-label="Filter by status" value={statusFilter} onChange={e => setStatusFilter(e.target.value)}><option value="all">All statuses</option><option value="active">Published</option><option value="draft">Drafts</option><option value="archived">Archived</option></select><select aria-label="Filter by category" value={categoryFilter} onChange={e => setCategoryFilter(e.target.value)}><option value="all">All categories</option>{categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select></div>
        {editorOpen && <form className="pd-editor" onSubmit={saveProduct}><div className="pd-editor-head"><div><span className="pd-kicker">{editing ? "UPDATE LISTING" : "NEW LISTING"}</span><h2>{editing ? "Edit product" : "Add a product"}</h2></div><button type="button" className="pd-quiet" onClick={() => setEditorOpen(false)}>Close</button></div><div className="pd-form-grid">
          <label>Product name<input required value={draft.name} onChange={e => setDraft({...draft,name:e.target.value})} /></label><label>Wholesale price (₦)<input required type="number" min="0" step="1" value={draft.wholesale_price} onChange={e => setDraft({...draft,wholesale_price:e.target.value})} placeholder="Your reseller buying price" /></label><label>Recommended retail price (₦)<input required type="number" min="0" step="1" value={draft.recommended_retail_price || draft.price} onChange={e => setDraft({...draft,recommended_retail_price:e.target.value,price:e.target.value})} placeholder="Customer selling price" /></label>
          <div className="pd-wide" style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(180px,1fr))",gap:10,padding:14,border:"1px solid #2b3a50",borderRadius:12,background:"#101b2a"}}><div><small style={{display:"block",color:"#9eacbd"}}>RESELLER MARGIN</small><strong style={{fontSize:20,color:Number(draft.recommended_retail_price||draft.price)>=Number(draft.wholesale_price||0)?"#c8ff91":"#ff9c9c"}}>{draft.wholesale_price!==""&&(draft.recommended_retail_price||draft.price)!==""?money(Number(draft.recommended_retail_price||draft.price)-Number(draft.wholesale_price)):"Enter both prices"}</strong></div><div><small style={{display:"block",color:"#9eacbd"}}>MARGIN RATE</small><strong style={{fontSize:20}}>{draft.wholesale_price!==""&&Number(draft.recommended_retail_price||draft.price)>0?((Number(draft.recommended_retail_price||draft.price)-Number(draft.wholesale_price))/Number(draft.recommended_retail_price||draft.price)*100).toFixed(1)+"%":"—"}</strong></div><small style={{color:"#aeb7c4",alignSelf:"center"}}>Margin is an estimate: recommended retail price minus wholesale price. Resellers can set their own selling price.</small></div>
          <label>Category<select required value={draft.category_id} onChange={e => setDraft({...draft,category_id:e.target.value})}><option value="">Choose a category</option>{categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
          <label>Stock quantity<input type="number" min="0" placeholder="Blank = unlimited" value={draft.stock_quantity} onChange={e => setDraft({...draft,stock_quantity:e.target.value})} /></label>
          <label>Available slots<input type="number" min="0" placeholder="Blank = unlimited" value={draft.slots_available} onChange={e => setDraft({...draft,slots_available:e.target.value})} /></label><label>Quality<select value={draft.quality} onChange={e => setDraft({...draft,quality:e.target.value})}><option>Premium</option><option>Standard</option><option>Basic</option></select></label>
          <label className="pd-wide">Image URL<input type="url" placeholder="https://…" value={draft.image_url} onChange={e => setDraft({...draft,image_url:e.target.value})} /></label><label className="pd-wide">Description<textarea rows={3} value={draft.description} onChange={e => setDraft({...draft,description:e.target.value})} /></label>
          <label>Status<select value={draft.status} onChange={e => setDraft({...draft,status:e.target.value as Draft["status"]})}><option value="draft">Save as draft</option><option value="active">Publish now</option></select></label>
        </div><div className="pd-editor-actions"><button type="button" className="pd-quiet" onClick={() => setEditorOpen(false)}>Cancel</button><button className="pd-primary" disabled={busy}>{busy ? "Saving…" : editing ? "Save changes" : "Create product"}</button></div></form>}
        <section className="pd-table-card"><div className="pd-table-head"><div><h2>All products</h2><p>{visibleProducts.length} listing{visibleProducts.length === 1 ? "" : "s"} shown</p></div><button className="pd-quiet" onClick={() => void loadData()}>↻ Refresh</button></div>
          {visibleProducts.length === 0 ? <div className="pd-empty"><span>▦</span><h3>No products found</h3><p>Add a product or change your filters.</p><button className="pd-primary" onClick={startNew}>Add your first product</button></div> : <div className="pd-product-list">{visibleProducts.map(p => <div key={p.id}>
            <article className="pd-product-row"><div className="pd-thumb">{p.image_url ? <img src={p.image_url} alt="" /> : <CategoryIcon category={p.category?.[0]?.name} productName={p.name} size={44} />}</div><div className="pd-product-info"><strong>{p.name}</strong><span>{p.category?.[0]?.name ?? "Uncategorised"} · {p.wholesale_price == null ? "Wholesale price not set" : "Wholesale "+money(Number(p.wholesale_price))} · Retail {money(Number(p.recommended_retail_price ?? p.price))}</span><small>{p.stock_quantity === null ? "Unlimited stock" : p.stock_quantity + " in stock"} · Slots: {p.slots_available ?? "Unlimited"} · Quality: {p.quality}</small></div><span className={"pd-status pd-" + p.status}>{p.status}</span><div className="pd-actions"><button onClick={() => startEdit(p)}>Edit</button><select aria-label={"Change status for " + p.name} value={p.status} disabled={busy} onChange={e => void changeStatus(p,e.target.value as Product["status"])}><option value="active">Published</option><option value="draft">Draft</option><option value="archived">Archived</option></select><button className="pd-delete" onClick={() => void removeProduct(p)}>Delete</button><button onClick={() => { setSelectedProductId(selectedProductId === p.id ? null : p.id); setEditingServiceId(null); setServiceDraft(emptyService); }}>Services ({subProducts.filter(s => s.product_id === p.id).length})</button></div></article>
            {selectedProductId === p.id && <section className="pd-editor" style={{margin:"0 0 18px"}}><div className="pd-editor-head"><div><span className="pd-kicker">SUB-PRODUCTS / SERVICES</span><h2>Services inside {p.name}</h2></div><button className="pd-quiet" onClick={() => setSelectedProductId(null)}>Close</button></div>
              <form onSubmit={saveService}><div className="pd-form-grid"><label>Service name<input required value={serviceDraft.name} onChange={e => setServiceDraft({...serviceDraft,name:e.target.value})} placeholder="e.g. Facebook Followers" /></label><label>Price (₦)<input required type="number" min="0" value={serviceDraft.price} onChange={e => setServiceDraft({...serviceDraft,price:e.target.value})} /></label><label>Stock quantity<input type="number" min="0" placeholder="Blank = unlimited" value={serviceDraft.stock_quantity} onChange={e => setServiceDraft({...serviceDraft,stock_quantity:e.target.value})} /></label><label>Available slots<input type="number" min="0" placeholder="Blank = unlimited" value={serviceDraft.available_slots} onChange={e => setServiceDraft({...serviceDraft,available_slots:e.target.value})} /></label><label>Quality<select value={serviceDraft.quality} onChange={e => setServiceDraft({...serviceDraft,quality:e.target.value})}><option>Premium</option><option>Standard</option><option>Basic</option></select></label><label className="pd-wide">Image URL<input type="url" value={serviceDraft.image_url} onChange={e => setServiceDraft({...serviceDraft,image_url:e.target.value})} placeholder="https://…" /></label><label className="pd-wide">Description<textarea rows={2} value={serviceDraft.description} onChange={e => setServiceDraft({...serviceDraft,description:e.target.value})} /></label><label>Status<select value={serviceDraft.status} onChange={e => setServiceDraft({...serviceDraft,status:e.target.value as ServiceDraft["status"]})}><option value="draft">Draft</option><option value="active">Publish</option></select></label></div><div className="pd-editor-actions"><button type="button" className="pd-quiet" onClick={() => {setEditingServiceId(null);setServiceDraft(emptyService);}}>Clear</button><button className="pd-primary" disabled={busy}>{busy ? "Saving…" : editingServiceId ? "Update service" : "Add service"}</button></div></form>
              <div className="pd-product-list">{subProducts.filter(s => s.product_id === p.id).map(s => <article className="pd-product-row" key={s.id}><div className="pd-product-info"><strong>{s.name}</strong><span>{money(s.price)}</span><small>Stock: {s.stock_quantity ?? "Unlimited"} · Slots: {s.available_slots ?? "Unlimited"} · Quality: {s.quality} · {s.status}</small></div><div className="pd-actions"><button onClick={() => editService(s)}>Edit</button><button className="pd-delete" onClick={() => void deleteService(s)}>Delete</button></div></article>)}</div>
            </section>}
          </div>)}</div>}
        </section></>}<p className="pd-footer-note">{activeTab === "orders" ? "Payment decisions are synced with the order inventory system." : "Product changes are saved directly to your PlugMarket catalogue."}</p>
      </section>
    </div>
  </main>;
}
