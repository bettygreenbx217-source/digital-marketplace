import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import CategoryIcon from "../components/CategoryIcon";

declare global { interface TelegramWebApp { initData?: string; openTelegramLink?: (url: string) => void } interface Window { Telegram?: { WebApp?: TelegramWebApp } } }
const ADMIN_API = "https://khqecvuauvsrqvmebsae.supabase.co/functions/v1/admin-dashboard-api";
async function adminRequest(action: string, extra: Record<string, unknown> = {}) {
  if (sessionStorage.getItem("pm_admin_unlocked") !== "1") throw new Error("Unlock the admin dashboard first.");
  const initData = window.Telegram?.WebApp?.initData ?? "";
  if (!initData) throw new Error("Open this dashboard from the ShopNigeria_bot Telegram button.");
  const response = await fetch(ADMIN_API, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ initData, action, ...extra }) });
  const result = await response.json();
  if (!response.ok) throw new Error(result.error ?? "Admin request failed.");
  return result.data;
}
type Category = { id: string; name: string; slug: string };
type Product = { id: string; name: string; slug: string; description: string | null; image_url: string | null; price: number; stock_quantity: number | null; slots_available?: number; status: "active" | "draft" | "archived"; category_id: string | null; category?: { name: string }[] | null; created_at: string };
type SubProduct = { id: string; product_id: string; name: string; slug: string; description: string | null; price: number; image_url: string | null; stock_quantity: number | null; available_slots: number | null; status: "active" | "draft" | "archived" };
type Draft = { name: string; description: string; price: string; category_id: string; image_url: string; stock_quantity: string; slots_available: string; status: "active" | "draft" };
type ServiceDraft = { name: string; description: string; price: string; image_url: string; stock_quantity: string; available_slots: string; status: "active" | "draft" };
const emptyDraft: Draft = { name: "", description: "", price: "", category_id: "", image_url: "", stock_quantity: "", slots_available: "0", status: "draft" };
const emptyService: ServiceDraft = { name: "", description: "", price: "", image_url: "", stock_quantity: "", available_slots: "", status: "draft" };
const slugify = (s: string) => s.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const money = (v: number) => new Intl.NumberFormat("en-NG", { style: "currency", currency: "NGN", maximumFractionDigits: 0 }).format(Number(v || 0));

export default function ProductDashboard() {
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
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

  const loadData = useCallback(async () => {
    const data = await adminRequest("load");
    setProducts((data.products ?? []) as Product[]);
    setCategories((data.categories ?? []) as Category[]);
    setSubProducts((data.subProducts ?? []) as SubProduct[]);
  }, []);

  useEffect(() => {
    let live = true;
    (async () => {
      try { await loadData(); }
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

  function startNew() { setEditing(null); setDraft(emptyDraft); setEditorOpen(true); setError(""); setNotice(""); }
  function startEdit(p: Product) {
    setEditing(p);
    setDraft({ name: p.name, description: p.description ?? "", price: String(p.price), category_id: p.category_id ?? "", image_url: p.image_url ?? "", stock_quantity: p.stock_quantity === null ? "" : String(p.stock_quantity), slots_available: String(p.slots_available ?? 0), status: p.status === "active" ? "active" : "draft" });
    setEditorOpen(true); setError(""); setNotice("");
  }
  async function saveProduct(e: FormEvent<HTMLFormElement>) {
    e.preventDefault(); setBusy(true); setError(""); setNotice("");
    try {
      const payload = { name: draft.name.trim(), slug: slugify(draft.name), description: draft.description.trim() || null, price: Number(draft.price), category_id: draft.category_id || null, image_url: draft.image_url.trim() || null, stock_quantity: draft.stock_quantity === "" ? null : Number(draft.stock_quantity), slots_available: Number(draft.slots_available || 0), status: draft.status };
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
    setServiceDraft({ name: s.name, description: s.description ?? "", price: String(s.price), image_url: s.image_url ?? "", stock_quantity: s.stock_quantity === null ? "" : String(s.stock_quantity), available_slots: s.available_slots === null ? "" : String(s.available_slots), status: s.status === "active" ? "active" : "draft" });
  }
  async function saveService(e: FormEvent<HTMLFormElement>) {
    e.preventDefault(); if (!selectedProductId) return;
    setBusy(true); setError(""); setNotice("");
    try {
      const payload = { product_id: selectedProductId, name: serviceDraft.name.trim(), slug: slugify(serviceDraft.name), description: serviceDraft.description.trim() || null, price: Number(serviceDraft.price), image_url: serviceDraft.image_url.trim() || null, stock_quantity: serviceDraft.stock_quantity === "" ? null : Number(serviceDraft.stock_quantity), available_slots: serviceDraft.available_slots === "" ? null : Number(serviceDraft.available_slots), status: serviceDraft.status };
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

  if (checking) return <main className="pd-page"><div className="pd-loading">Verifying Telegram admin access…</div></main>;
  if (error && products.length === 0) return <main className="pd-page pd-auth-wrap"><section className="pd-auth"><a className="pd-brand" href="/admin"><span className="pd-mark">P</span> PlugMarket <span>/ Admin</span></a><span className="pd-kicker">TELEGRAM ADMIN VERIFICATION</span><h1>Product catalogue</h1><p>{error}</p><a className="pd-back" href="/admin">← Back to admin dashboard</a></section></main>;

  return <main className="pd-page">
    <header className="pd-topbar"><a className="pd-brand" href="/admin"><span className="pd-mark">P</span> PlugMarket <span>/ Admin</span></a><div className="pd-user"><span>Verified Telegram admin</span><button onClick={() => { window.location.href = "/admin"; }}>Admin home</button></div></header>
    <div className="pd-layout">
      <aside className="pd-sidebar"><span className="pd-kicker">WORKSPACE</span><a className="pd-side-active" href="/dashboard/products">▦　Product catalogue</a><a href="/">↗　View marketplace</a><div className="pd-side-note"><b>Catalogue control</b><p>Manage products, services, stock and slots.</p></div></aside>
      <section className="pd-content">
        <div className="pd-heading"><div><span className="pd-kicker">OVERVIEW / PRODUCTS</span><h1>Product catalogue</h1><p>Manage your listings, prices and stock from one place.</p></div><button className="pd-primary pd-add" onClick={startNew}>＋ Add product</button></div>
        <div className="pd-stats"><article><span>Total products</span><strong>{stats.total}</strong><small>Across your catalogue</small></article><article><span>Published</span><strong>{stats.active}</strong><small>Visible to customers</small></article><article><span>Drafts</span><strong>{stats.drafts}</strong><small>Not on the storefront</small></article><article><span>Low stock</span><strong>{stats.low}</strong><small>5 units or fewer</small></article></div>
        {notice && <div className="pd-alert pd-success">{notice}</div>}{error && <div className="pd-alert pd-error">{error}</div>}
        <div className="pd-toolbar"><input aria-label="Search products" placeholder="Search product name or description…" value={query} onChange={e => setQuery(e.target.value)} /><select aria-label="Filter by status" value={statusFilter} onChange={e => setStatusFilter(e.target.value)}><option value="all">All statuses</option><option value="active">Published</option><option value="draft">Drafts</option><option value="archived">Archived</option></select><select aria-label="Filter by category" value={categoryFilter} onChange={e => setCategoryFilter(e.target.value)}><option value="all">All categories</option>{categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select></div>
        {editorOpen && <form className="pd-editor" onSubmit={saveProduct}><div className="pd-editor-head"><div><span className="pd-kicker">{editing ? "UPDATE LISTING" : "NEW LISTING"}</span><h2>{editing ? "Edit product" : "Add a product"}</h2></div><button type="button" className="pd-quiet" onClick={() => setEditorOpen(false)}>Close</button></div><div className="pd-form-grid">
          <label>Product name<input required value={draft.name} onChange={e => setDraft({...draft,name:e.target.value})} /></label><label>Price (₦)<input required type="number" min="0" step="1" value={draft.price} onChange={e => setDraft({...draft,price:e.target.value})} /></label>
          <label>Category<select value={draft.category_id} onChange={e => setDraft({...draft,category_id:e.target.value})}><option value="">Uncategorised</option>{categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
          <label>Stock quantity<input type="number" min="0" placeholder="Blank = unlimited" value={draft.stock_quantity} onChange={e => setDraft({...draft,stock_quantity:e.target.value})} /></label>
          <label>Available slots<input type="number" min="0" value={draft.slots_available} onChange={e => setDraft({...draft,slots_available:e.target.value})} /></label>
          <label className="pd-wide">Image URL<input type="url" placeholder="https://…" value={draft.image_url} onChange={e => setDraft({...draft,image_url:e.target.value})} /></label><label className="pd-wide">Description<textarea rows={3} value={draft.description} onChange={e => setDraft({...draft,description:e.target.value})} /></label>
          <label>Status<select value={draft.status} onChange={e => setDraft({...draft,status:e.target.value as Draft["status"]})}><option value="draft">Save as draft</option><option value="active">Publish now</option></select></label>
        </div><div className="pd-editor-actions"><button type="button" className="pd-quiet" onClick={() => setEditorOpen(false)}>Cancel</button><button className="pd-primary" disabled={busy}>{busy ? "Saving…" : editing ? "Save changes" : "Create product"}</button></div></form>}
        <section className="pd-table-card"><div className="pd-table-head"><div><h2>All products</h2><p>{visibleProducts.length} listing{visibleProducts.length === 1 ? "" : "s"} shown</p></div><button className="pd-quiet" onClick={() => void loadData()}>↻ Refresh</button></div>
          {visibleProducts.length === 0 ? <div className="pd-empty"><span>▦</span><h3>No products found</h3><p>Add a product or change your filters.</p><button className="pd-primary" onClick={startNew}>Add your first product</button></div> : <div className="pd-product-list">{visibleProducts.map(p => <div key={p.id}>
            <article className="pd-product-row"><div className="pd-thumb">{p.image_url ? <img src={p.image_url} alt="" /> : <CategoryIcon category={p.category?.[0]?.name} productName={p.name} size={44} />}</div><div className="pd-product-info"><strong>{p.name}</strong><span>{p.category?.[0]?.name ?? "Uncategorised"} · {money(p.price)}</span><small>{p.stock_quantity === null ? "Unlimited stock" : p.stock_quantity + " in stock"} · Slots: {p.slots_available ?? 0}</small></div><span className={"pd-status pd-" + p.status}>{p.status}</span><div className="pd-actions"><button onClick={() => startEdit(p)}>Edit</button><select aria-label={"Change status for " + p.name} value={p.status} disabled={busy} onChange={e => void changeStatus(p,e.target.value as Product["status"])}><option value="active">Published</option><option value="draft">Draft</option><option value="archived">Archived</option></select><button className="pd-delete" onClick={() => void removeProduct(p)}>Delete</button><button onClick={() => { setSelectedProductId(selectedProductId === p.id ? null : p.id); setEditingServiceId(null); setServiceDraft(emptyService); }}>Services ({subProducts.filter(s => s.product_id === p.id).length})</button></div></article>
            {selectedProductId === p.id && <section className="pd-editor" style={{margin:"0 0 18px"}}><div className="pd-editor-head"><div><span className="pd-kicker">SUB-PRODUCTS / SERVICES</span><h2>Services inside {p.name}</h2></div><button className="pd-quiet" onClick={() => setSelectedProductId(null)}>Close</button></div>
              <form onSubmit={saveService}><div className="pd-form-grid"><label>Service name<input required value={serviceDraft.name} onChange={e => setServiceDraft({...serviceDraft,name:e.target.value})} placeholder="e.g. Facebook Followers" /></label><label>Price (₦)<input required type="number" min="0" value={serviceDraft.price} onChange={e => setServiceDraft({...serviceDraft,price:e.target.value})} /></label><label>Stock quantity<input type="number" min="0" placeholder="Blank = unlimited" value={serviceDraft.stock_quantity} onChange={e => setServiceDraft({...serviceDraft,stock_quantity:e.target.value})} /></label><label>Available slots<input type="number" min="0" placeholder="Blank = unlimited" value={serviceDraft.available_slots} onChange={e => setServiceDraft({...serviceDraft,available_slots:e.target.value})} /></label><label className="pd-wide">Image URL<input type="url" value={serviceDraft.image_url} onChange={e => setServiceDraft({...serviceDraft,image_url:e.target.value})} placeholder="https://…" /></label><label className="pd-wide">Description<textarea rows={2} value={serviceDraft.description} onChange={e => setServiceDraft({...serviceDraft,description:e.target.value})} /></label><label>Status<select value={serviceDraft.status} onChange={e => setServiceDraft({...serviceDraft,status:e.target.value as ServiceDraft["status"]})}><option value="draft">Draft</option><option value="active">Publish</option></select></label></div><div className="pd-editor-actions"><button type="button" className="pd-quiet" onClick={() => {setEditingServiceId(null);setServiceDraft(emptyService);}}>Clear</button><button className="pd-primary" disabled={busy}>{busy ? "Saving…" : editingServiceId ? "Update service" : "Add service"}</button></div></form>
              <div className="pd-product-list">{subProducts.filter(s => s.product_id === p.id).map(s => <article className="pd-product-row" key={s.id}><div className="pd-product-info"><strong>{s.name}</strong><span>{money(s.price)}</span><small>Stock: {s.stock_quantity ?? "Unlimited"} · Slots: {s.available_slots ?? "Unlimited"} · {s.status}</small></div><div className="pd-actions"><button onClick={() => editService(s)}>Edit</button><button className="pd-delete" onClick={() => void deleteService(s)}>Delete</button></div></article>)}</div>
            </section>}
          </div>)}</div>}
        </section><p className="pd-footer-note">Product changes are saved directly to your PlugMarket catalogue.</p>
      </section>
    </div>
  </main>;
}
