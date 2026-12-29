import { useEffect, useMemo, useState } from "react";
import { supabase } from "./lib/supabase";

type Product = {
  id: string;
  name: string;
  description: string | null;
  price: number;
  category: { name: string }[] | null;
  status: "active";
};

type Category = { id: string; name: string; slug: string };

const money = (amount: number) =>
  new Intl.NumberFormat("en-NG", {
    style: "currency",
    currency: "NGN",
    maximumFractionDigits: 0,
  }).format(amount);

export default function App() {
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [activeCategory, setActiveCategory] = useState("All");
  const [search, setSearch] = useState("");
  const [activeTab, setActiveTab] = useState("Home");
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");

  useEffect(() => {
    const webApp = (window as Window & {
      Telegram?: { WebApp?: { ready: () => void; expand: () => void } };
    }).Telegram?.WebApp;
    webApp?.ready();
    webApp?.expand();
  }, []);

  useEffect(() => {
    let cancelled = false;

    async function loadMarketplace() {
      setLoading(true);
      setLoadError("");

      const [categoryResult, productResult] = await Promise.all([
        supabase
          .from("categories")
          .select("id,name,slug")
          .eq("is_active", true)
          .order("name"),
        supabase
          .from("products")
          .select("id,name,description,price,category:categories(name),status")
          .eq("status", "active")
          .order("created_at", { ascending: false }),
      ]);

      if (cancelled) return;

      if (categoryResult.error || productResult.error) {
        setLoadError(
          categoryResult.error?.message ||
            productResult.error?.message ||
            "Could not load the marketplace."
        );
      } else {
        setCategories(categoryResult.data ?? []);
        setProducts((productResult.data ?? []) as Product[]);
      }

      setLoading(false);
    }

    loadMarketplace();
    return () => {
      cancelled = true;
    };
  }, []);

  const categoryNames = ["All", ...categories.map((category) => category.name)];

  const visibleProducts = useMemo(() => {
    const query = search.trim().toLowerCase();
    return products.filter((product) => {
      const productCategory = product.category?.[0]?.name ?? "Other";
      const matchesCategory =
        activeCategory === "All" || productCategory === activeCategory;
      const matchesSearch =
        !query ||
        product.name.toLowerCase().includes(query) ||
        (product.description ?? "").toLowerCase().includes(query);
      return matchesCategory && matchesSearch;
    });
  }, [products, activeCategory, search]);

  return (
    <main className="app-shell">
      <header className="topbar">
        <a className="brand" href="#home">
          <span className="brand-mark">P</span>
          <span>plug<span className="brand-light">market</span></span>
        </a>
        <button className="avatar-button" aria-label="Profile">U</button>
      </header>

      <section className="hero" id="home">
        <div className="hero-copy">
          <span className="eyebrow"><i className="status-dot" /> YOUR DIGITAL BUSINESS HUB</span>
          <h1>Everything your<br />business needs<span>.</span></h1>
          <p>Discover useful digital services and business resources in one place.</p>
          <a className="hero-link" href="#catalog">Explore marketplace <b>↗</b></a>
        </div>
        <div className="hero-art" aria-hidden="true">
          <div className="orbit orbit-one" />
          <div className="orbit orbit-two" />
          <div className="hero-cube">P<span>+</span></div>
          <div className="float-chip chip-one">✉ Digital tools</div>
          <div className="float-chip chip-two">↗ Business</div>
        </div>
      </section>

      <section className="trust-strip">
        <div><span>✓</span> Curated services</div>
        <div><span>⌁</span> Clear pricing</div>
        <div><span>◈</span> Support available</div>
      </section>

      <section className="catalog-section" id="catalog">
        <div className="section-heading">
          <div><span className="eyebrow">THE MARKETPLACE</span><h2>Find what you need</h2></div>
          <span className="result-count">{loading ? "Loading…" : `${visibleProducts.length} items`}</span>
        </div>

        <label className="search-box">
          <span>⌕</span>
          <input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search services and products"
            aria-label="Search products"
          />
          {search && <button onClick={() => setSearch("")} aria-label="Clear search">×</button>}
        </label>

        <div className="category-row">
          {categoryNames.map((category) => (
            <button
              key={category}
              className={activeCategory === category ? "category-pill active" : "category-pill"}
              onClick={() => setActiveCategory(category)}
            >
              {category}
            </button>
          ))}
        </div>

        {loadError && (
          <div className="empty-state">
            <h3>We couldn't load the marketplace</h3>
            <p>{loadError}</p>
            <p>Check the Supabase connection and table access policies.</p>
          </div>
        )}

        {loading && !loadError && (
          <div className="empty-state"><h3>Loading products…</h3><p>Connecting to the marketplace.</p></div>
        )}

        {!loading && !loadError && (
          <>
            <div className="product-grid">
              {visibleProducts.map((product) => (
                <article className="product-card" key={product.id}>
                  <div className="product-card-top">
                    <div className="product-icon">◇</div>
                    <span className="product-tag">Available</span>
                  </div>
                  <span className="product-category">{product.category?.[0]?.name ?? "Digital product"}</span>
                  <h3>{product.name}</h3>
                  <p>{product.description || "More information coming soon."}</p>
                  <div className="product-card-bottom">
                    <strong>{money(Number(product.price))}</strong>
                    <button
                      className="arrow-button"
                      aria-label={`View ${product.name}`}
                      onClick={() => window.alert("Product enquiries and secure checkout will be added next.")}
                    >↗</button>
                  </div>
                </article>
              ))}
            </div>
            {visibleProducts.length === 0 && (
              <div className="empty-state">
                <span>⌕</span>
                <h3>{products.length === 0 ? "The catalogue is ready" : "No matching products"}</h3>
                <p>
                  {products.length === 0
                    ? "Your Supabase connection is working. Add active products in Supabase to show them here."
                    : "Try another search or category."}
                </p>
              </div>
            )}
          </>
        )}
      </section>

      <section className="seller-banner">
        <div><span className="eyebrow">GROW WITH US</span><h2>Have a service to offer?</h2><p>Seller onboarding will open after verification is ready.</p></div>
        <span className="seller-arrow">↗</span>
      </section>

      <nav className="bottom-nav" aria-label="Main navigation">
        {["Home", "Search", "Orders", "Profile"].map((tab) => (
          <button
            key={tab}
            className={activeTab === tab ? "nav-item selected" : "nav-item"}
            onClick={() => {
              setActiveTab(tab);
              if (tab === "Search") document.getElementById("catalog")?.scrollIntoView({ behavior: "smooth" });
              if (tab === "Orders" || tab === "Profile") {
                window.alert(`${tab} will be available after customer accounts are connected.`);
              }
            }}
          >
            <span>{tab === "Home" ? "⌂" : tab === "Search" ? "⌕" : tab === "Orders" ? "▤" : "◉"}</span>
            {tab}
          </button>
        ))}
      </nav>
    </main>
  );
}
