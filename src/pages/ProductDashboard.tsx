import { useCallback, useEffect, useMemo, useState } from "react";
import { supabase } from "../lib/supabase";
import CategoryIcon from "../components/CategoryIcon";

type Category = { id: string; name: string; slug: string };
type Product = {
  id: string; name: string; slug: string; description: string | null;
  image_url: string | null; price: number; stock_quantity: number | null;
  status: "active" | "draft" | "archived"; category_id: string | null;
  category?: { name: string }[] | null; created_at: string;
};
type SubProduct = { id:string; product_id:string; name:string; slug:string; description:string|null; price:number; image_url:string|null; stock_quantity:number|null; available_slots:number|null; status:"active"|"draft"|"archived" };
type ServiceDraft = { name:string; description:string; price:string; image_url:string; stock_quantity:string; available_slots:string; status:"active"|"draft" };
const emptyService: ServiceDraft = { name:"", description:"", price:"", image_url:"", stock_quantity:"", available_slots:"", status:"draft" };
type Draft = {
  name: string; description: string; price: string; category_id: string;
  image_url: string; stock_quantity: string; status: "active" | "draft";
};
const emptyDraft: Draft = { name: "", description: "", price: "", category_id: "", image_url: "", stock_quantity: "", status: "draft" };
const money = (value: number) => new Intl.NumberFormat("en-NG", { style: "currency", currency: "NGN", maximumFractionDigits: 0 }).format(Number(value || 0));
const slugify = (value: string) => value.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

export default function ProductDashboard() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [userEmail, setUserEmail] = useState("");
  const [authorized, setAuthorized] = useState(false);
  const [checking, setChecking] = useState(true);
  const [busy, setBusy] = useState(false);
  const [products, setProducts] = useState<Product[]>([]);
  const [subProducts, setSubProducts] = useState<SubProduct[]>([]);
  const [selectedProductId, setSelectedProductId] = useState<string | null>(null);
  const [editingServiceId, setEditingServiceId] = useState<string | null>(null);
  const [serviceDraft, setServiceDraft] = useState<ServiceDraft>(emptyService);
  const [categories, setCategories] = useState<Category[]>([]);
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [editing, setEditing] = useState<Product | null>(null);
  const [editorOpen, setEditorOpen] = useState(false);
  const [draft, setDraft] = useState<Draft>(emptyDraft);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  const loadData = useCallback(async () => {
    const [p, c, s] = await Promise.all([
      supabase.from("products").select("id,name,slug,description,image_url,price,stock_quantity,status,category_id,category:categories(name),created_at").order("created_at", { ascending: false }),
      supabase.from("categories").select("id,name,slug").eq("is_active", true).order("name"),
      supabase.from("sub_products").select("*").order("created_at", { ascending: false })
    ]);
    if (p.error) throw p.error;
    if (c.error) throw c.error;
    if (s.error) throw s.error;
    setProducts((p.data ?? []) as Product[]);
    setCategories(c.data ?? []);
    setSubProducts((s.data ?? []) as SubProduct[]);
  }, []);

  const checkAdmin = useCallback(async () => {
    const { data: sessionData } = await supabase.auth.getSession();
    if (!sessionData.session?.user) { setAuthorized(false); setUserEmail(""); setChecking(false); return; }
    setUserEmail(sessionData.session.user.email ?? "");
    const { data, error: roleError } = await supabase.rpc("is_plugmarket_admin");
    setAuthorized(!roleError && Boolean(data));
    setChecking(false);
    if (!roleError && data) {
      try { await loadData(); } catch (e) { setError(e instanceof Error ? e.message : "Could not load products."); }
    }
  }, [loadData]);

  useEffect(() => {
    void checkAdmin();
    const { data: listener } = supabase.auth.onAuthStateChange(() => { void checkAdmin(); });
    return () => listener.subscription.unsubscribe();
  }, [checkAdmin]);

  const visibleProducts = useMemo(() => products.filter((p) => {
    const q = query.trim().toLowerCase();
    const matchesText = !q || p.name.toLowerCase().includes(q) || (p.description ?? "").toLowerCase().includes(q);
    const matchesStatus = statusFilter === "all" || p.status === statusFilter;
    const matchesCategory = categoryFilter === "all" || p.category_id === categoryFilter;
    return matchesText && matchesStatus && matchesCategory;
  }), [products, query, statusFilter, categoryFilter]);

  const stats = useMemo(() => ({
    total: products.length,
    active: products.filter(p => p.status === "active").length,
    drafts: products.filter(p => p.status === "draft").length,
    low: products.filter(p => p.stock_quantity !== null && p.stock_quantity <= 5 && p.status !== "archived").length
  }), [products]);

  async function signIn(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setError(""); setNotice("");
    const { error: authError } = await supabase.auth.signInWithPassword({ email, password });
    if (authError) { setError(authError.message); setBusy(false); return; }
    const { data, error: roleError } = await supabase.rpc("is_plugmarket_admin");
    if (roleError || !data) {
      await supabase.auth.signOut();
      setError("This account does not have PlugMarket administrator access.");
      setBusy(false); return;
    }
    setUserEmail(email); setAuthorized(true); setPassword("");
    try { await loadData(); } catch (e) { setError(e instanceof Error ? e.message : "Could not load products."); }
    setBusy(false);
  }

  function startNew() { setEditing(null); setDraft(emptyDraft); setEditorOpen(true); setNotice(""); setError(""); }
  function startEdit(product: Product) {
    setEditing(product);
    setDraft({ name: product.name, description: product.description ?? "", price: String(product.price), category_id: product.category_id ?? "", image_url: product.image_url ?? "", stock_quantity: product.stock_quantity === null ? "" : String(product.stock_quantity), status: product.status === "active" ? "active" : "draft" });
    setNotice(""); setError("");
  }

  async function saveProduct(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setError(""); setNotice("");
    const payload = {
      name: draft.name.trim(), slug: slugify(draft.name), description: draft.description.trim() || null,
      price: Number(draft.price), category_id: draft.category_id || null,
      image_url: draft.image_url.trim() || null,
      stock_quantity: draft.stock_quantity === "" ? null : Number(draft.stock_quantity),
      status: draft.status
    };
    const result = editing
      ? await supabase.from("products").update(payload).eq("id", editing.id)
      : await supabase.from("products").insert(payload);
    if (result.error) { setError(result.error.message); setBusy(false); return; }
    setNotice(editing ? "Product updated." : "Product created.");
    setEditing(null); setDraft(emptyDraft);
    try { await loadData(); } catch (e) { setError(e instanceof Error ? e.message : "Saved, but refresh failed."); }
    setBusy(false);
  }

  async function saveService(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedProductId) return;
    setBusy(true); setError(""); setNotice("");
    const payload = { product_id:selectedProductId, name:serviceDraft.name.trim(), slug:slugify(serviceDraft.name), description:serviceDraft.description.trim() || null, price:Number(serviceDraft.price), image_url:serviceDraft.image_url.trim() || null, stock_quantity:serviceDraft.stock_quantity === "" ? null : Number(serviceDraft.stock_quantity), available_slots:serviceDraft.available_slots === "" ? null : Number(serviceDraft.available_slots), status:serviceDraft.status };
    const result = editingServiceId
      ? await supabase.from("sub_products").update(payload).eq("id",editingServiceId)
      : await supabase.from("sub_products").insert(payload);
    if (result.error) setError(result.error.message);
    else { setNotice(editingServiceId ? "Service updated." : "Service added."); setEditingServiceId(null); setServiceDraft(emptyService); await loadData(); }
    setBusy(false);
  }

  function editService(service: SubProduct) {
    setEditingServiceId(service.id);
    setServiceDraft({ name:service.name, description:service.description ?? "", price:String(service.price), image_url:service.image_url ?? "", stock_quantity:service.stock_quantity === null ? "" : String(service.stock_quantity), available_slots:service.available_slots === null ? "" : String(service.available_slots), status:service.status === "active" ? "active" : "draft" });
  }

  async function deleteService(service: SubProduct) {
    if (!window.confirm("Delete service " + service.name + "?")) return;
    setBusy(true); const { error: e } = await supabase.from("sub_products").delete().eq("id",service.id);
    if (e) setError(e.message); else { setNotice("Service deleted."); await loadData(); }
    setBusy(false);
  }

  async function changeStatus(product: Product, status: Product["status"]) {
    setBusy(true); setError(""); setNotice("");
    const { error: updateError } = await supabase.from("products").update({ status }).eq("id", product.id);
    if (updateError) setError(updateError.message);
    else { setNotice(status === "active" ? "Product published." : status === "archived" ? "Product archived." : "Product moved to drafts."); await loadData(); }
    setBusy(false);
  }

  async function removeProduct(product: Product) {
    if (!window.confirm("Delete " + product.name + "? This cannot be undone.")) return;
    setBusy(true); setError(""); setNotice("");
    const { error: deleteError } = await supabase.from("products").delete().eq("id", product.id);
    if (deleteError) setError(deleteError.message);
    else { setNotice("Product deleted."); await loadData(); }
    setBusy(false);
  }

  if (checking) return <main className="pd-page"><div className="pd-loading">Opening product dashboard…</div></main>;
  if (!authorized) return (
    <main className="pd-page pd-auth-wrap">
      <form className="pd-auth" onSubmit={signIn}>
        <a className="pd-brand" href="/"> <span className="pd-mark">P</span> PlugMarket <span> / Admin</span></a>
        <span className="pd-kicker">PRIVATE WORKSPACE</span>
        <h1>Product catalogue</h1>
        <p>Sign in with your PlugMarket administrator account to manage products and inventory.</p>
        <label>Email address<input type="email" value={email} onChange={e => setEmail(e.target.value)} required autoComplete="username" /></label>
        <label>Password<input type="password" value={password} onChange={e => setPassword(e.target.value)} required autoComplete="current-password" /></label>
        {error && <div className="pd-alert pd-error">{error}</div>}
        <button className="pd-primary" disabled={busy}>{busy ? "Signing in…" : "Sign in to dashboard"}</button>
        <a className="pd-back" href="/">← Back to marketplace</a>
      </form>
    </main>
  );

  return (
    <main className="pd-page">
      <header className="pd-topbar">
        <a className="pd-brand" href="/"><span className="pd-mark">P</span> PlugMarket <span>/ Admin</span></a>
        <div className="pd-user"><span>{userEmail}</span><button onClick={async () => { await supabase.auth.signOut(); setAuthorized(false); }}>Sign out</button></div>
      </header>
      <div className="pd-layout">
        <aside className="pd-sidebar">
          <span className="pd-kicker">WORKSPACE</span>
          <a className="pd-side-active" href="/dashboard/products">▦　Product catalogue</a>
          <a href="/">↗　View marketplace</a>
          <div className="pd-side-note"><b>Catalogue control</b><p>Manage what customers see in your marketplace.</p></div>
        </aside>
        <section className="pd-content">
          <div className="pd-heading">
            <div><span className="pd-kicker">OVERVIEW / PRODUCTS</span><h1>Product catalogue</h1><p>Manage your listings, prices and stock from one place.</p></div>
            <button className="pd-primary pd-add" onClick={startNew}>＋ Add product</button>
          </div>
          <div className="pd-stats">
            <article><span>Total products</span><strong>{stats.total}</strong><small>Across your catalogue</small></article>
            <article><span>Published</span><strong>{stats.active}</strong><small>Visible to customers</small></article>
            <article><span>Drafts</span><strong>{stats.drafts}</strong><small>Not on the storefront</small></article>
            <article><span>Low stock</span><strong>{stats.low}</strong><small>5 units or fewer</small></article>
          </div>
          {notice && <div className="pd-alert pd-success">{notice}</div>}
          {error && <div className="pd-alert pd-error">{error}</div>}
          <div className="pd-toolbar">
            <input aria-label="Search products" placeholder="Search product name or description…" value={query} onChange={e => setQuery(e.target.value)} />
            <select aria-label="Filter by status" value={statusFilter} onChange={e => setStatusFilter(e.target.value)}><option value="all">All statuses</option><option value="active">Published</option><option value="draft">Drafts</option><option value="archived">Archived</option></select>
            <select aria-label="Filter by category" value={categoryFilter} onChange={e => setCategoryFilter(e.target.value)}><option value="all">All categories</option>{categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
          </div>
          {editorOpen ? (
            <form className="pd-editor" onSubmit={saveProduct}>
              <div className="pd-editor-head"><div><span className="pd-kicker">{editing ? "UPDATE LISTING" : "NEW LISTING"}</span><h2>{editing ? "Edit product" : "Add a product"}</h2></div><button type="button" className="pd-quiet" onClick={() => { setEditing(null); setDraft(emptyDraft); setEditorOpen(false); }}>Close</button></div>
              <div className="pd-form-grid">
                <label>Product name<input value={draft.name} onChange={e => setDraft({...draft,name:e.target.value})} required /></label>
                <label>Price (₦)<input type="number" min="0" step="1" value={draft.price} onChange={e => setDraft({...draft,price:e.target.value})} required /></label>
                <label>Category<select value={draft.category_id} onChange={e => setDraft({...draft,category_id:e.target.value})}><option value="">Uncategorised</option>{categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
                <label>Stock quantity<input type="number" min="0" step="1" placeholder="Leave blank for unlimited" value={draft.stock_quantity} onChange={e => setDraft({...draft,stock_quantity:e.target.value})} /></label>
                <label className="pd-wide">Image URL<input type="url" placeholder="https://…" value={draft.image_url} onChange={e => setDraft({...draft,image_url:e.target.value})} /></label>
                <label className="pd-wide">Description<textarea rows={3} value={draft.description} onChange={e => setDraft({...draft,description:e.target.value})} /></label>
                <label>Status<select value={draft.status} onChange={e => setDraft({...draft,status:e.target.value as Draft["status"]})}><option value="draft">Save as draft</option><option value="active">Publish now</option></select></label>
              </div>
              <div className="pd-editor-actions"><button type="button" className="pd-quiet" onClick={() => { setEditing(null); setDraft(emptyDraft); setEditorOpen(false); }}>Cancel</button><button className="pd-primary" disabled={busy}>{busy ? "Saving…" : editing ? "Save changes" : "Create product"}</button></div>
            </form>
          ) : null}
          <section className="pd-table-card">
            <div className="pd-table-head"><div><h2>All products</h2><p>{visibleProducts.length} listing{visibleProducts.length === 1 ? "" : "s"} shown</p></div><button className="pd-quiet" onClick={() => void loadData()}>↻ Refresh</button></div>
            {visibleProducts.length === 0 ? <div className="pd-empty"><span>▦</span><h3>No products found</h3><p>Add a product or change your filters.</p><button className="pd-primary" onClick={startNew}>Add your first product</button></div> :
              <div className="pd-product-list">
                {visibleProducts.map(product => (
                  <>
                  <article className="pd-product-row" key={product.id}>
                    <div className="pd-thumb">{product.image_url ? <img src={product.image_url} alt="" /> : <CategoryIcon category={product.category?.[0]?.name} productName={product.name} size={44} />}</div>
                    <div className="pd-product-info"><strong>{product.name}</strong><span>{product.category?.[0]?.name ?? "Uncategorised"} · {money(Number(product.price))}</span><small>{product.stock_quantity === null ? "Unlimited stock" : product.stock_quantity + " in stock"}</small></div>
                    <span className={"pd-status pd-" + product.status}>{product.status}</span>
                    <div className="pd-actions"><button onClick={() => startEdit(product)}>Edit</button><select aria-label={"Change status for " + product.name} value={product.status} disabled={busy} onChange={e => void changeStatus(product,e.target.value as Product["status"])}><option value="active">Published</option><option value="draft">Draft</option><option value="archived">Archived</option></select><button className="pd-delete" onClick={() => void removeProduct(product)}>Delete</button><button onClick={() => { setSelectedProductId(selectedProductId === product.id ? null : product.id); setEditingServiceId(null); setServiceDraft(emptyService); }}>Services ({subProducts.filter(s => s.product_id === product.id).length})</button></div>
                  </article>
                  {selectedProductId === product.id && <section className="pd-editor" style={{ margin:"0 0 18px" }}>
                    <div className="pd-editor-head"><div><span className="pd-kicker">SUB-PRODUCTS / SERVICES</span><h2>Services inside {product.name}</h2></div><button className="pd-quiet" onClick={() => setSelectedProductId(null)}>Close</button></div>
                    <form onSubmit={saveService}>
                      <div className="pd-form-grid">
                        <label>Service name<input required value={serviceDraft.name} onChange={e => setServiceDraft({...serviceDraft,name:e.target.value})} placeholder="e.g. Facebook Followers" /></label>
                        <label>Price (₦)<input required type="number" min="0" value={serviceDraft.price} onChange={e => setServiceDraft({...serviceDraft,price:e.target.value})} /></label>
                        <label>Stock quantity<input type="number" min="0" placeholder="Blank = unlimited" value={serviceDraft.stock_quantity} onChange={e => setServiceDraft({...serviceDraft,stock_quantity:e.target.value})} /></label>
                        <label>Available slots<input type="number" min="0" placeholder="Blank = unlimited" value={serviceDraft.available_slots} onChange={e => setServiceDraft({...serviceDraft,available_slots:e.target.value})} /></label>
                        <label className="pd-wide">Image URL<input type="url" value={serviceDraft.image_url} onChange={e => setServiceDraft({...serviceDraft,image_url:e.target.value})} placeholder="https://…" /></label>
                        <label className="pd-wide">Description<textarea rows={2} value={serviceDraft.description} onChange={e => setServiceDraft({...serviceDraft,description:e.target.value})} /></label>
                        <label>Status<select value={serviceDraft.status} onChange={e => setServiceDraft({...serviceDraft,status:e.target.value as ServiceDraft["status"]})}><option value="draft">Draft</option><option value="active">Publish</option></select></label>
                      </div>
                      <div className="pd-editor-actions"><button type="button" className="pd-quiet" onClick={() => {setEditingServiceId(null);setServiceDraft(emptyService);}}>Clear</button><button className="pd-primary" disabled={busy}>{busy ? "Saving…" : editingServiceId ? "Update service" : "Add service"}</button></div>
                    </form>
                    <div className="pd-product-list">{subProducts.filter(s => s.product_id === product.id).map(service => <article className="pd-product-row" key={service.id}><div className="pd-product-info"><strong>{service.name}</strong><span>{money(Number(service.price))}</span><small>Stock: {service.stock_quantity ?? "Unlimited"} · Slots: {service.available_slots ?? "Unlimited"} · {service.status}</small></div><div className="pd-actions"><button onClick={() => editService(service)}>Edit</button><button className="pd-delete" onClick={() => void deleteService(service)}>Delete</button></div></article>)}</div>
                  </section>}
                  </>
                ))}
              </div>}
          </section>
          <p className="pd-footer-note">Product changes are saved directly to your PlugMarket catalogue.</p>
        </section>
      </div>
    </main>
  );
}
