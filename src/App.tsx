import { useEffect, useMemo, useRef, useState } from "react";
import { supabase } from "./lib/supabase";
import ProductDashboard from "./pages/ProductDashboard";
import AdminMiniApp from "./pages/AdminMiniApp";
import GrowthDashboard from "./pages/GrowthDashboard";
import ResellerDashboard from "./pages/ResellerDashboard";
import CategoryIcon from "./components/CategoryIcon";

type Language = "en" | "fr" | "es";
const translations: Record<Language, Record<string,string>> = { en: {}, fr: {"SECURE CHECKOUT":"PAIEMENT SÉCURISÉ","Checkout":"Paiement","Back to PlugMarket":"Retour à PlugMarket","Payment method":"Mode de paiement","Full name":"Nom complet","Email (optional)":"E-mail (facultatif)","Phone number":"Numéro de téléphone","Payment receipt":"Reçu de paiement","Submit order and receipt":"Envoyer la commande et le reçu","Submitting order…":"Envoi de la commande…","Order submitted":"Commande envoyée","Back to marketplace":"Retour à la boutique","THE MARKETPLACE":"LA BOUTIQUE","Categories.":"Catégories.","Get straight to it.":"Trouvez rapidement ce que vous cherchez.","Loading…":"Chargement…","Search services and products":"Rechercher des services et produits","All categories":"Toutes les catégories","In stock":"En stock","Out of stock":"Rupture de stock","Featured":"En vedette","View services":"Voir les services","Available":"Disponible","More information coming soon.":"Plus d’informations bientôt.","Loading products…":"Chargement des produits…","No matching products":"Aucun produit correspondant","Try another search or category.":"Essayez une autre recherche ou catégorie.","Back to categories":"Retour aux catégories","Unlimited stock":"Stock illimité","Buy":"Acheter","Buy now":"Acheter maintenant","Sold out":"Épuisé","Available services":"Services disponibles","Continue to checkout":"Passer au paiement","Continue browsing":"Continuer la navigation","Home":"Accueil","Catalog":"Catalogue","Search":"Rechercher","Favorites":"Favoris","Profile":"Profil"}, es: {"SECURE CHECKOUT":"PAGO SEGURO","Checkout":"Pago","Back to PlugMarket":"Volver a PlugMarket","Payment method":"Método de pago","Full name":"Nombre completo","Email (optional)":"Correo electrónico (opcional)","Phone number":"Número de teléfono","Payment receipt":"Comprobante de pago","Submit order and receipt":"Enviar pedido y comprobante","Submitting order…":"Enviando pedido…","Order submitted":"Pedido enviado","Back to marketplace":"Volver al mercado","THE MARKETPLACE":"EL MERCADO","Categories.":"Categorías.","Get straight to it.":"Encuentra lo que necesitas.","Loading…":"Cargando…","Search services and products":"Buscar servicios y productos","All categories":"Todas las categorías","In stock":"Disponible","Out of stock":"Agotado","Featured":"Destacado","View services":"Ver servicios","Available":"Disponible","More information coming soon.":"Más información próximamente.","Loading products…":"Cargando productos…","No matching products":"No hay productos coincidentes","Try another search or category.":"Prueba otra búsqueda o categoría.","Back to categories":"Volver a categorías","Unlimited stock":"Stock ilimitado","Buy":"Comprar","Buy now":"Comprar ahora","Sold out":"Agotado","Available services":"Servicios disponibles","Continue to checkout":"Continuar al pago","Continue browsing":"Seguir explorando","Home":"Inicio","Catalog":"Catálogo","Search":"Buscar","Favorites":"Favoritos","Profile":"Perfil"} };
function tr(language: Language, value: string): string { return translations[language][value] ?? value; }

type Product = {
  id: string;
  name: string;
  description: string | null;
  image_url: string | null;
  price: number;
  stock_quantity: number | null;
  slots_available: number | null;
  quality: string;
  category_id: string | null;
  category: { name: string }[] | { name: string } | null;
  subcategory?: { name: string }[] | { name: string } | null;
  subcategory_id?: string | null;
  status: "active" | "draft" | "archived";
};

type SubProduct = { id:string; product_id:string; name:string; description:string|null; image_url:string|null; price:number; stock_quantity:number|null; available_slots:number|null; quality:string; status:"active"|"draft"|"archived" };
type Category = { id: string; name: string; slug: string; description?: string | null; image_url?: string | null; display_order?: number; is_featured?: boolean };
const relationName = (value: { name: string } | { name: string }[] | null | undefined) =>
  Array.isArray(value) ? value[0]?.name : value?.name;

const hasAvailableStock = (stockQuantity: number | null, slots: number | null) => (stockQuantity === null || stockQuantity > 0) && (slots === null || slots > 0);
const getRemaining = (stockQuantity: number | null, slots: number | null) => { const limits = [stockQuantity, slots].filter((value): value is number => value !== null); return limits.length ? Math.min(...limits) : null; };

const money = (amount: number) =>
  new Intl.NumberFormat("en-NG", {
    style: "currency",
    currency: "NGN",
    maximumFractionDigits: 0,
  }).format(amount);

export default function App() {
  const currentPath = window.location.pathname.replace(/\/+$/, "") || "/";
  if (currentPath === "/admin") return <AdminMiniApp />;
  if (currentPath === "/dashboard/products") return <ProductDashboard />;
  if (currentPath === "/reseller" || currentPath === "/reseller/dashboard") return <ResellerDashboard />;
  const growthRoute = currentPath.match(/^\/grow\/(seller|affiliate|partner|advertiser|logistics)$/);
  if (growthRoute) return <GrowthDashboard program={growthRoute[1] as "seller" | "affiliate" | "partner" | "advertiser" | "logistics"} />;
  const [referralCode] = useState(() => { const params = new URLSearchParams(window.location.search); const incoming = (params.get("ref") || "").trim().toUpperCase(); if (incoming) window.localStorage.setItem("plugmarket-referral-code", incoming); return incoming || window.localStorage.getItem("plugmarket-referral-code") || ""; });
  const [language, setLanguage] = useState<Language>(() => { const saved = window.localStorage.getItem("plugmarket-language"); return saved === "fr" || saved === "es" ? saved : "en"; });
  const t = (value: string) => tr(language, value);
  useEffect(() => { window.localStorage.setItem("plugmarket-language", language); }, [language]);

  const originalTextNodes = useRef(new WeakMap<Node, string>());
  const translatedTextNodes = useRef(new WeakMap<Node, string>());
  const originalAttributes = useRef(new WeakMap<Element, Record<string, string>>());
  const translatedAttributes = useRef(new WeakMap<Element, Record<string, string>>());

  // Translate every customer-facing text node, including new catalog content,
  // while keeping the original English text so language switching is reversible.
  useEffect(() => {
    const cacheKey = "plugmarket-auto-translation-cache-v1";
    let cache: Record<string, string> = {};
    try { cache = JSON.parse(window.localStorage.getItem(cacheKey) || "{}"); } catch { cache = {}; }
    let stopped = false;
    const pending = new Map<string, Array<(value: string) => void>>();
    let translating = false;
    const languageCode = language === "fr" ? "fr" : language === "es" ? "es" : "en";

    const translate = (source: string): Promise<string> => {
      const clean = source.trim();
      if (!clean || languageCode === "en" || new TextEncoder().encode(clean).length > 480) return Promise.resolve(source);
      const key = languageCode + "|" + clean;
      if (cache[key]) return Promise.resolve(cache[key]);
      return new Promise((resolve) => {
        const waiters = pending.get(key) || [];
        waiters.push(resolve);
        pending.set(key, waiters);
        void processQueue();
      });
    };

    async function processQueue() {
      if (translating || stopped) return;
      translating = true;
      while (pending.size && !stopped) {
        const [key, waiters] = pending.entries().next().value as [string, Array<(value: string) => void>];
        pending.delete(key);
        const source = key.slice(3);
        let result = source;
        try {
          const params = new URLSearchParams({ q: source, langpair: "en|" + languageCode });
          const response = await fetch("https://api.mymemory.translated.net/get?" + params.toString());
          if (response.ok) {
            const data = await response.json();
            if (Number(data?.responseStatus) === 200 && typeof data?.responseData?.translatedText === "string") {
              const decoded = document.createElement("textarea");
              decoded.innerHTML = data.responseData.translatedText;
              result = decoded.value || source;
            }
          }
        } catch {
          result = source;
        }
        if (result !== source) {
          cache[key] = result;
          try { window.localStorage.setItem(cacheKey, JSON.stringify(cache)); } catch { /* cache is optional */ }
        }
        waiters.forEach(resolve => resolve(result));
      }
      translating = false;
    }

    const excluded = (node: Node): boolean => {
      const parent = node.parentElement;
      return !parent || Boolean(parent.closest("script,style,textarea,input,select,option,code,.brand,.admin-panel,.admin-overlay"));
    };

    const translateNode = async (node: Text) => {
      if (excluded(node)) return;
      const current = node.nodeValue || "";
      let original = originalTextNodes.current.get(node);
      if (original === undefined || (current !== translatedTextNodes.current.get(node) && current !== original)) {
        original = current;
        originalTextNodes.current.set(node, original);
      }
      if (languageCode === "en") {
        if (current !== original) node.nodeValue = original;
        translatedTextNodes.current.set(node, original);
        return;
      }
      if (!original.trim() || translatedTextNodes.current.get(node) === current) return;
      if (Object.values(translations).some((dictionary) => Object.values(dictionary).includes(original!))) { translatedTextNodes.current.set(node, current); return; }
      const result = await translate(original);
      if (!stopped && node.isConnected && (node.nodeValue === original || node.nodeValue === translatedTextNodes.current.get(node))) {
        node.nodeValue = result;
        translatedTextNodes.current.set(node, result);
      }
    };

    const translateAttributes = async (element: Element) => {
      if (element.closest("script,style,.brand,.admin-panel,.admin-overlay")) return;
      const names = ["placeholder", "aria-label", "title"];
      let originals = originalAttributes.current.get(element);
      if (!originals) { originals = {}; originalAttributes.current.set(element, originals); }
      let applied = translatedAttributes.current.get(element);
      if (!applied) { applied = {}; translatedAttributes.current.set(element, applied); }
      for (const name of names) {
        const current = element.getAttribute(name);
        if (current === null) continue;
        if (originals[name] === undefined || (current !== applied[name] && current !== originals[name])) originals[name] = current;
        if (languageCode === "en") {
          if (current !== originals[name]) element.setAttribute(name, originals[name]);
          applied[name] = originals[name];
        } else if (current !== applied[name]) {
          const result = await translate(originals[name]);
          if (!stopped && element.isConnected && (element.getAttribute(name) === originals[name] || element.getAttribute(name) === applied[name])) {
            element.setAttribute(name, result);
            applied[name] = result;
          }
        }
      }
    };

    const scan = (root: Node) => {
      if (root.nodeType === Node.TEXT_NODE) { void translateNode(root as Text); return; }
      if (root.nodeType === Node.ELEMENT_NODE) void translateAttributes(root as Element);
      const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
      let node: Node | null;
      while ((node = walker.nextNode())) void translateNode(node as Text);
      if (root instanceof Element) root.querySelectorAll("*").forEach(element => void translateAttributes(element));
    };

    scan(document.body);
    const observer = new MutationObserver(records => {
      for (const record of records) {
        if (record.type === "characterData" && record.target instanceof Text) void translateNode(record.target);
        record.addedNodes.forEach(node => scan(node));
        if (record.type === "attributes" && record.target instanceof Element) void translateAttributes(record.target);
      }
    });
    observer.observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ["placeholder", "aria-label", "title"] });
    return () => { stopped = true; observer.disconnect(); };
  }, [language]);

  const languageSelector = <label className="language-pill" style={{display:"inline-flex",alignItems:"center",gap:6}} aria-label="Language"><span aria-hidden="true">🌐</span><select aria-label="Language" value={language} onChange={(event) => setLanguage(event.target.value as Language)} style={{border:0,background:"transparent",color:"inherit",fontWeight:700,outline:"none"}}><option value="en" style={{color:"#111"}}>🇬🇧 English</option><option value="fr" style={{color:"#111"}}>🇫🇷 Français</option><option value="es" style={{color:"#111"}}>🇪🇸 Español</option></select></label>;
  const [products, setProducts] = useState<Product[]>([]);
  const [subProducts, setSubProducts] = useState<SubProduct[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [activeCategory, setActiveCategory] = useState("All");
  const [selectedCategory, setSelectedCategory] = useState<Category | null>(null);
  const [search, setSearch] = useState("");
  const searchInputRef = useRef<HTMLInputElement>(null);
  const [activeTab, setActiveTab] = useState("Home");
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [sessionUser, setSessionUser] = useState<{ id: string; email?: string } | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [adminOpen, setAdminOpen] = useState(false);
  const [adminProducts, setAdminProducts] = useState<Product[]>([]);
  const [authEmail, setAuthEmail] = useState("");
  const [authPassword, setAuthPassword] = useState("");
  const [adminMessage, setAdminMessage] = useState("");
  const [adminBusy, setAdminBusy] = useState(false);
  const [newProduct, setNewProduct] = useState({ name: "", description: "", price: "", category_id: "", image_url: "", stock_quantity: "" });
  const [checkoutName, setCheckoutName] = useState("");
  const [checkoutEmail, setCheckoutEmail] = useState("");
  const [checkoutPhone, setCheckoutPhone] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<"manual_bank_transfer" | "usdt_bep20">("manual_bank_transfer");
  const [paymentReference, setPaymentReference] = useState("");
  const [receiptFile, setReceiptFile] = useState<File | null>(null);
  const [checkoutBusy, setCheckoutBusy] = useState(false);
  const [checkoutMessage, setCheckoutMessage] = useState("");
  const [submittedOrder, setSubmittedOrder] = useState("");
  const [customerProfileOpen, setCustomerProfileOpen] = useState(false);
  const [telegramCustomerId, setTelegramCustomerId] = useState("");
  const [telegramInitData, setTelegramInitData] = useState("");
  const [customerBusy, setCustomerBusy] = useState(false);
  const [customerMessage, setCustomerMessage] = useState("");
  const [customerProfile, setCustomerProfile] = useState<{ full_name: string; phone: string }>({ full_name: "", phone: "" });
  const [customerOrders, setCustomerOrders] = useState<Array<{ id: string; order_number: string; total_amount: number; status: string; payment_status: string; created_at: string }>>([]);
  const [growthType, setGrowthType] = useState<"seller" | "affiliate" | "partner" | "advertiser" | "logistics" | null>(null);
  const [growthForm, setGrowthForm] = useState({ full_name: "", business_name: "", email: "", phone: "", website: "", details: "" });
  const [growthBusy, setGrowthBusy] = useState(false);
  const [growthMessage, setGrowthMessage] = useState("");
  const [growthApplications, setGrowthApplications] = useState<Array<{id:string;application_type:string;full_name:string;business_name:string|null;email:string|null;phone:string;status:string;created_at:string}>>([]);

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

      const [categoryResult, productResult, serviceResult] = await Promise.all([
        supabase.from("categories").select("id,name,slug,description,image_url,display_order,is_featured").eq("is_active", true).order("display_order").order("name"),
        supabase.from("products").select("id,name,description,image_url,price,stock_quantity,slots_available,quality,category_id,category:categories(name),subcategory:subcategories(name),subcategory_id,status").eq("status", "active").order("created_at", { ascending: false }),
        supabase.from("sub_products").select("id,product_id,name,description,image_url,price,stock_quantity,available_slots,quality,status").eq("status", "active").order("created_at", { ascending: false }),
      ]);

      if (cancelled) return;

      if (categoryResult.error || productResult.error || serviceResult.error) {
        setLoadError(categoryResult.error?.message || productResult.error?.message || serviceResult.error?.message || "Could not load the marketplace.");
      } else {
        setCategories(categoryResult.data ?? []);
        setProducts((productResult.data ?? []) as Product[]);
        setSubProducts((serviceResult.data ?? []) as SubProduct[]);
      }

      setLoading(false);
    }

    loadMarketplace();

    // Keep the customer storefront synchronized with admin catalog changes.
    const channel = supabase
      .channel("plugmarket-catalog-live")
      .on("postgres_changes", { event: "*", schema: "public", table: "products" }, () => {
        void loadMarketplace();
      })
      .on("postgres_changes", { event: "*", schema: "public", table: "categories" }, () => {
        void loadMarketplace();
      })
      .on("postgres_changes", { event: "*", schema: "public", table: "sub_products" }, () => {
        void loadMarketplace();
      })
      .subscribe();

    return () => {
      cancelled = true;
      void supabase.removeChannel(channel);
    };
  }, []);

  useEffect(() => {
    let alive = true;
    supabase.auth.getSession().then(async ({ data }) => {
      if (!alive || !data.session?.user) return;
      setSessionUser({ id: data.session.user.id, email: data.session.user.email });
      const { data: allowed } = await supabase.rpc("is_plugmarket_admin");
      if (alive) setIsAdmin(Boolean(allowed));
    });
    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      setSessionUser(session?.user ? { id: session.user.id, email: session.user.email } : null);
      if (!session?.user) setIsAdmin(false);
      else {
        setTimeout(async () => {
          const { data: allowed } = await supabase.rpc("is_plugmarket_admin");
          if (alive) setIsAdmin(Boolean(allowed));
        }, 0);
      }
    });
    return () => { alive = false; listener.subscription.unsubscribe(); };
  }, []);

  async function submitGrowthApplication(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!growthType) return;
    setGrowthBusy(true);
    setGrowthMessage("");
    const { error } = await supabase.from("growth_applications").insert({
      application_type: growthType,
      full_name: growthForm.full_name.trim(),
      business_name: growthForm.business_name.trim() || null,
      email: growthForm.email.trim() || null,
      phone: growthForm.phone.trim(),
      website: growthForm.website.trim() || null,
      details: growthForm.details.trim(),
      status: "pending"
    });
    if (error) setGrowthMessage("We couldn't submit your application. Please try again.");
    else {
      setGrowthMessage("Application received! Our team will review it and contact you.");
      setGrowthForm({ full_name: "", business_name: "", email: "", phone: "", website: "", details: "" });
    }
    setGrowthBusy(false);
  }

  async function loadGrowthApplications() {
    const { data, error } = await supabase.from("growth_applications")
      .select("id,application_type,full_name,business_name,email,phone,status,created_at")
      .order("created_at", { ascending: false }).limit(100);
    if (!error) setGrowthApplications(data ?? []);
  }

  async function updateGrowthApplicationStatus(id: string, status: "reviewing" | "approved" | "rejected") {
    const { error } = await supabase.from("growth_applications").update({ status }).eq("id", id);
    if (error) setAdminMessage(error.message);
    else {
      setGrowthApplications(current => current.map(item => item.id === id ? { ...item, status } : item));
      setAdminMessage("Application status updated.");
    }
  }

  async function loadAdminProducts() {
    const { data, error } = await supabase
      .from("products")
      .select("id,name,description,image_url,price,category:categories(name),status")
      .order("created_at", { ascending: false });
    if (error) setAdminMessage(error.message);
    else setAdminProducts((data ?? []) as Product[]);
  }

  async function handleAdminLogin(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setAdminBusy(true);
    setAdminMessage("");
    const { error } = await supabase.auth.signInWithPassword({ email: authEmail, password: authPassword });
    if (error) setAdminMessage(error.message);
    else {
      const { data: allowed, error: roleError } = await supabase.rpc("is_plugmarket_admin");
      if (roleError || !allowed) {
        await supabase.auth.signOut();
        setAdminMessage("This account does not have PlugMarket admin access.");
      } else {
        setIsAdmin(true);
        setAuthPassword("");
        setAdminMessage("Welcome to your admin dashboard.");
        await loadAdminProducts();
        await loadGrowthApplications();
      }
    }
    setAdminBusy(false);
  }

  async function handleAddProduct(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setAdminBusy(true);
    setAdminMessage("");
    const slug = newProduct.name.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
    const { data, error } = await supabase.from("products").insert({
      name: newProduct.name.trim(),
      slug,
      description: newProduct.description.trim() || null,
      price: Number(newProduct.price),
      category_id: newProduct.category_id || null,
      image_url: newProduct.image_url.trim() || null,
      stock_quantity: newProduct.stock_quantity === "" ? null : Number(newProduct.stock_quantity),
      status: "active"
    }).select("id,name,description,image_url,price,category:categories(name),status").single();
    if (error) setAdminMessage(error.message);
    else {
      setAdminMessage("Product published successfully.");
      setNewProduct({ name: "", description: "", price: "", category_id: "", image_url: "", stock_quantity: "" });
      await loadAdminProducts();
      setProducts((current) => [data as Product, ...current]);
    }
    setAdminBusy(false);
  }

  async function changeProductStatus(product: Product, status: "active" | "draft" | "archived") {
    const { error } = await supabase.from("products").update({ status }).eq("id", product.id);
    if (error) setAdminMessage(error.message);
    else {
      setAdminMessage("Product status updated.");
      await loadAdminProducts();
      setProducts((current) => status === "active"
        ? current.some((item) => item.id === product.id) ? current : [{ ...product, status }, ...current]
        : current.filter((item) => item.id !== product.id));
    }
  }

  useEffect(() => {
    const webApp = (window as Window & { Telegram?: { WebApp?: { initData?: string; initDataUnsafe?: { user?: { id?: number } } } } }).Telegram?.WebApp;
    const initData = webApp?.initData || "";
    setTelegramInitData(initData);
    setTelegramCustomerId(webApp?.initDataUnsafe?.user?.id ? String(webApp.initDataUnsafe.user.id) : "");
  }, []);

  async function loadTelegramCustomerAccount() {
    if (!telegramInitData) { setCustomerMessage("Open PlugMarket from the Telegram bot so we can identify your Telegram account."); return; }
    setCustomerBusy(true); setCustomerMessage("");
    try {
      const { data, error } = await supabase.functions.invoke("customer-account-api", { body: { action: "profile", telegram_init_data: telegramInitData } });
      if (error) throw error;
      if (!data?.success) throw new Error(data?.error || "Could not load your Telegram profile.");
      const profile = { full_name: data.profile.full_name || "", phone: data.profile.phone || "" };
      setCustomerProfile(profile); setCheckoutName(profile.full_name); setCheckoutPhone(profile.phone);
      setTelegramCustomerId(String(data.profile.telegram_id));
      const orders = await supabase.functions.invoke("customer-account-api", { body: { action: "orders", telegram_init_data: telegramInitData } });
      if (!orders.error && orders.data?.success) setCustomerOrders(orders.data.orders || []);
    } catch (error) { setCustomerMessage(error instanceof Error ? error.message : "Could not load your Telegram account."); }
    finally { setCustomerBusy(false); }
  }

  async function saveCustomerProfile(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!telegramInitData) { setCustomerMessage("Open PlugMarket from the Telegram bot to update your account."); return; }
    setCustomerBusy(true); setCustomerMessage("");
    try {
      const { data, error } = await supabase.functions.invoke("customer-account-api", { body: {
        action: "save_profile", telegram_init_data: telegramInitData,
        full_name: customerProfile.full_name, phone: customerProfile.phone
      }});
      if (error) throw error;
      if (!data?.success) throw new Error(data?.error || "Could not save your profile.");
      setCustomerProfile({ full_name: data.profile.full_name, phone: data.profile.phone });
      setCheckoutName(data.profile.full_name); setCheckoutPhone(data.profile.phone);
      setCustomerMessage("Your profile has been saved.");
    } catch (error) { setCustomerMessage(error instanceof Error ? error.message : "Could not save your profile."); }
    finally { setCustomerBusy(false); }
  }

  async function signOutCustomer() { setCustomerProfileOpen(false); setCustomerMessage(""); }

  const checkoutParams = new URLSearchParams(window.location.search);
  const checkoutProductId = checkoutParams.get("product");
  const checkoutServiceId = checkoutParams.get("service");
  const isCheckoutRoute = window.location.pathname.replace(/\/+$/, "") === "/checkout";
  const checkoutProduct = products.find((product) => product.id === checkoutProductId);
  const checkoutService = subProducts.find((service) => service.id === checkoutServiceId && service.product_id === checkoutProductId);

  const categoryNames = ["All", ...categories.map((category) => category.name)];

  const visibleProducts = useMemo(() => {
    const normalizeSearchText = (value: string) =>
      value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLocaleLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
    const normalizedQuery = normalizeSearchText(search);
    const searchAliases: Record<string, string[]> = {
      "ai assistant": ["chatgpt", "claude", "gemini", "artificial intelligence"],
      "artificial intelligence": ["ai", "chatgpt", "claude", "gemini"],
      "chat gpt": ["chatgpt", "openai", "ai assistant"],
      "movie streaming": ["netflix", "showmax", "prime video", "streaming"],
      "video streaming": ["netflix", "showmax", "prime video"],
      "music streaming": ["spotify", "apple music", "music"],
      "virtual number": ["phone number", "sms number", "verification number"],
      "phone verification": ["sms", "virtual number", "verification number"],
      "cloud storage": ["google drive", "icloud", "dropbox"],
      "social media": ["instagram", "facebook", "tiktok", "x"],
    };
    const queryVariants = [normalizedQuery, ...(searchAliases[normalizedQuery] ?? [])]
      .map(normalizeSearchText)
      .filter(Boolean);
    const queryTokenSets = queryVariants.map((variant) => variant.split(/\s+/).filter(Boolean));
    return products.filter((product) => {
      const category = categories.find((item) => item.id === product.category_id);
      const productCategory = category?.name ?? (Array.isArray(product.category) ? product.category[0]?.name : product.category?.name) ?? "Other";
      const subcategoryName = Array.isArray(product.subcategory) ? product.subcategory[0]?.name : product.subcategory?.name;
      const services = subProducts.filter((service) => service.product_id === product.id);
      const searchableText = normalizeSearchText([
        product.name,
        product.description ?? "",
        productCategory,
        category?.slug ?? "",
        subcategoryName ?? "",
        ...services.flatMap((service) => [service.name, service.description ?? ""]),
      ].join(" "));
      const matchesSearch = queryTokenSets.length === 0 || queryTokenSets.some((tokens) => tokens.every((token) => searchableText.includes(token)));
      const matchesCategory = queryTokenSets.length > 0 || activeCategory === "All" || productCategory === activeCategory;
      return matchesCategory && matchesSearch;
    });
  }, [products, subProducts, categories, activeCategory, search]);


  async function handleCheckoutSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!checkoutProduct || (subProducts.some(s => s.product_id === checkoutProduct.id) && !checkoutService) || !receiptFile) { setCheckoutMessage("Choose an available service and attach your payment receipt."); return; }
    if (receiptFile.size > 5 * 1024 * 1024) { setCheckoutMessage("Receipt must be smaller than 5 MB."); return; }
    setCheckoutBusy(true);
    setCheckoutMessage("");
    try {
      const bytes = new Uint8Array(await receiptFile.arrayBuffer());
      let binary = "";
      for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
      const result = await supabase.functions.invoke("submit-order", { body: {
        product_id: checkoutProduct.id, sub_product_id: checkoutService?.id ?? null, customer_name: checkoutName, customer_email: checkoutEmail,
        customer_phone: checkoutPhone, payment_method: paymentMethod, payment_reference: paymentReference,
        receipt_name: receiptFile.name, receipt_type: receiptFile.type, receipt_base64: btoa(binary), telegram_init_data: telegramInitData, referral_code: referralCode
      }});
      if (result.error) throw result.error;
      if (!result.data?.success) throw new Error(result.data?.error || "Order submission failed.");
      setSubmittedOrder(result.data.order_number);
      setCheckoutMessage("Your order and receipt have been submitted. Payment is awaiting manual verification.");
    } catch (error) {
      setCheckoutMessage(error instanceof Error ? error.message : "Could not submit your order. Please try again.");
    } finally { setCheckoutBusy(false); }
  }

  if (isCheckoutRoute) {
    return (
      <main className="app-shell" style={{ minHeight: "100vh", paddingBottom: 40 }}>
        <header className="topbar">
          <a className="brand" href="/">
            <span className="brand-mark">P</span>
            <span>plug<span className="brand-light">market</span></span>
          </a>
          {languageSelector}
        </header>
        <section style={{ maxWidth: 620, margin: "48px auto", padding: 24, border: "1px solid #ffffff20", borderRadius: 18, background: "#111620" }}>
          <span className="eyebrow">PLUGMARKET ORDER</span>
          <h1 style={{ font: '600 30px "Space Grotesk"', margin: "12px 0" }}>{t("Checkout")}</h1>
          {loading ? <p style={{ color: "#aeb7c4" }}>Loading your selected product…</p> :
            loadError ? <p style={{ color: "#ffb4b4" }}>{loadError}</p> :
            (!checkoutProduct || (checkoutProduct && subProducts.some(s => s.product_id === checkoutProduct.id) && !checkoutService)) ? <div>
              <p style={{ color: "#aeb7c4", lineHeight: 1.7 }}>{!checkoutProduct ? "We couldn't identify the product for this checkout." : "This product has separate services. Please return and choose the service you want."}</p>
              <a className="hero-link" href="/">{t("Back to PlugMarket")}</a>
            </div> : <div>
              {checkoutProduct.image_url && <img src={checkoutProduct.image_url} alt={checkoutProduct.name} style={{ width: "100%", maxHeight: 220, objectFit: "cover", borderRadius: 12, margin: "16px 0" }} />}
              <p style={{ color: "#b7f36b", fontSize: 11, textTransform: "uppercase", letterSpacing: 1 }}>{relationName(checkoutProduct.category) ?? "Digital product"}</p>
              <h2 style={{ font: '600 22px "Space Grotesk"', margin: "8px 0" }}>{checkoutService?.name ?? checkoutProduct.name}</h2>
              <p style={{ color: "#aeb7c4", lineHeight: 1.7 }}>{checkoutService?.description || checkoutProduct.description || "Digital product from PlugMarket."}</p>
              <p style={{color:"#aeb7c4",fontSize:12}}>Quality: {checkoutService?.quality ?? checkoutProduct.quality} · Stock: {checkoutService ? checkoutService.stock_quantity ?? "Unlimited" : checkoutProduct.stock_quantity ?? "Unlimited"} · Slots: {checkoutService ? checkoutService.available_slots ?? "Unlimited" : checkoutProduct.slots_available ?? "Unlimited"}</p>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "18px 0", marginTop: 16, borderTop: "1px solid #ffffff18", borderBottom: "1px solid #ffffff18" }}>
                <span style={{ color: "#aeb7c4" }}>Total</span>
                <strong style={{ font: '600 24px "Space Grotesk"' }}>{money(Number(checkoutService?.price ?? checkoutProduct.price))}</strong>
              </div>

              {!submittedOrder ? <form onSubmit={handleCheckoutSubmit} style={{ display: "grid", gap: 13, marginTop: 22 }}>
                <label style={{ display: "grid", gap: 6, color: "#aeb7c4", fontSize: 12 }}>Payment method
                  <select value={paymentMethod} onChange={(e) => setPaymentMethod(e.target.value as "manual_bank_transfer" | "usdt_bep20")} style={{ padding: 12, borderRadius: 8, border: "1px solid #ffffff25", background: "#0b111a", color: "white" }}>
                    <option value="manual_bank_transfer">PalmPay bank transfer (NGN)</option>
                    <option value="usdt_bep20">USDT (BEP20)</option>
                  </select>
                </label>
                {paymentMethod === "manual_bank_transfer" ? <div style={{ padding: 16, borderRadius: 12, border: "1px solid #b7f36b40", background: "#b7f36b0d" }}>
                  <span className="eyebrow">PALMPAY TRANSFER</span>
                  <p style={{ margin: "10px 0 5px", color: "#aeb7c4", fontSize: 12 }}>Transfer the exact NGN amount to:</p>
                  <strong style={{ display: "block", fontSize: 16 }}>PalmPay · 8074146975</strong>
                  <strong style={{ display: "block", marginTop: 4, color: "#c8ff91" }}>Better Friday</strong>
                  <p style={{ margin: "9px 0 0", color: "#aeb7c4", fontSize: 11 }}>Upload your transfer receipt. Your order stays pending until payment is verified.</p>
                </div> : <div style={{ padding: 16, borderRadius: 12, border: "1px solid #f0b84b55", background: "#f0b84b0d" }}>
                  <span className="eyebrow">USDT · BNB SMART CHAIN (BEP20)</span>
                  <p style={{ margin: "10px 0 5px", color: "#aeb7c4", fontSize: 12 }}>USDT receiving address:</p>
                  <strong style={{ display: "block", overflowWrap: "anywhere", fontSize: 14, color: "#f6d28b" }}>0x596375c6D2061eaB0c8B3cDD466e03f98E1a2DB3</strong>
                  <button type="button" onClick={() => navigator.clipboard?.writeText("0x596375c6D2061eaB0c8B3cDD466e03f98E1a2DB3")} style={{ marginTop: 10, padding: "8px 12px", borderRadius: 8, border: "1px solid #f0b84b66", background: "transparent", color: "#f6d28b" }}>Copy wallet address</button>
                  <p style={{ margin: "10px 0 0", color: "#ffcf8a", fontSize: 11, lineHeight: 1.6 }}>Send USDT on BEP20 only. Do not use ERC20 or TRC20. Confirm the exact USDT amount for this NGN order with PlugMarket support before transferring. Your order remains pending until the transaction is verified.</p>
                </div>}
                <label style={{ display: "grid", gap: 6, color: "#aeb7c4", fontSize: 12 }}>Full name
                  <input required value={checkoutName} onChange={(e) => setCheckoutName(e.target.value)} autoComplete="name" style={{ padding: 12, borderRadius: 8, border: "1px solid #ffffff25", background: "#0b111a", color: "white" }} />
                </label>
                <label style={{ display: "grid", gap: 6, color: "#aeb7c4", fontSize: 12 }}>Email (optional)
                  <input type="email" value={checkoutEmail} onChange={(e) => setCheckoutEmail(e.target.value)} autoComplete="email" style={{ padding: 12, borderRadius: 8, border: "1px solid #ffffff25", background: "#0b111a", color: "white" }} />
                </label>
                <label style={{ display: "grid", gap: 6, color: "#aeb7c4", fontSize: 12 }}>Phone number
                  <input required type="tel" value={checkoutPhone} onChange={(e) => setCheckoutPhone(e.target.value)} autoComplete="tel" style={{ padding: 12, borderRadius: 8, border: "1px solid #ffffff25", background: "#0b111a", color: "white" }} />
                </label>
                <label style={{ display: "grid", gap: 6, color: "#aeb7c4", fontSize: 12 }}>{paymentMethod === "usdt_bep20" ? "USDT transaction hash" : "Transfer reference"} (optional)
                  <input value={paymentReference} onChange={(e) => setPaymentReference(e.target.value)} placeholder="PalmPay transaction reference" style={{ padding: 12, borderRadius: 8, border: "1px solid #ffffff25", background: "#0b111a", color: "white" }} />
                </label>
                <label style={{ display: "grid", gap: 7, color: "#aeb7c4", fontSize: 12 }}>Payment receipt
                  <span style={{ color: "#7f8b9b", fontSize: 10 }}>JPG, PNG, WEBP or PDF · maximum 5 MB</span>
                  <input required type="file" accept="image/jpeg,image/png,image/webp,application/pdf" onChange={(e) => setReceiptFile(e.target.files?.[0] ?? null)} style={{ width: "100%", padding: 10, borderRadius: 8, border: "1px dashed #ffffff35", background: "#0b111a", color: "#d8e0ea", fontSize: 11 }} />
                  {receiptFile && <span style={{ color: "#c8ff91", fontSize: 11 }}>Selected: {receiptFile.name}</span>}
                </label>
                <button type="submit" disabled={checkoutBusy} style={{ padding: 14, border: 0, borderRadius: 10, background: "#b7f36b", color: "#11170c", fontWeight: 700, opacity: checkoutBusy ? .65 : 1 }}>{checkoutBusy ? "Submitting order…" : "Submit order and receipt"}</button>
                {checkoutMessage && <p role="status" style={{ margin: 0, color: checkoutMessage.includes("submitted") ? "#c8ff91" : "#ffb4b4", fontSize: 12, lineHeight: 1.6 }}>{checkoutMessage}</p>}
              </form> : <div style={{ marginTop: 22, padding: 18, borderRadius: 12, background: "#b7f36b14", color: "#d5e8c2", lineHeight: 1.7 }}>
                <strong style={{ display: "block", fontSize: 17, color: "#c8ff91" }}>{t("Order submitted")}</strong>
                <p style={{ margin: "8px 0" }}>Order number: <strong>{submittedOrder}</strong></p>
                Your receipt has been received. We will verify the transfer before processing your order.
              </div>}
              <a className="hero-link" href="/" style={{ marginTop: 20 }}>{t("Back to marketplace")}</a>
            </div>}
        </section>
      </main>
    );
  }

  return (
    <main className="app-shell">
      <header className="topbar">
        <a className="brand" href="#home">
          <span className="brand-mark">P</span>
          <span>plug<span className="brand-light">market</span></span>
        </a>
        {languageSelector}
          <a className="reseller-entry-link" href="/reseller">Become a reseller ↗</a>
      </header>

      {!selectedCategory && <>
      <section className="featured-section" aria-label="Featured services"><div className="featured-track">{products.slice(0,8).map((product)=><button className="featured-card" key={product.id} onClick={()=>setSelectedProduct(product)}><span className="featured-icon"><CategoryIcon category={relationName(product.category)} productName={product.name} size={42}/></span><span className="featured-copy"><strong>{product.name}</strong><small>From {money(Number(product.price))}</small></span><span className="featured-view">View</span></button>)}{products.length===0&&<div className="featured-empty">Discover digital tools and services for your business.</div>}</div></section>
      <section className="catalog-section" id="catalog">
        <div className="section-heading">
          <div><span className="eyebrow">{t("THE MARKETPLACE")}</span><h2>Categories. <span className="muted-heading">{t("Get straight to it.")}</span></h2></div>
          <span className="result-count">{loading ? "Loading…" : `${visibleProducts.length} items`}</span>
        </div>

        <div className="category-grid">
          {categoryNames.map((category) => (
            <button
              key={category}
              type="button"
              aria-pressed={activeCategory === category}
              className={activeCategory === category ? "category-card active" : "category-card"}
              onClick={() => {
                const chosen = categories.find((item) => item.name === category);
                if (chosen) { setSelectedCategory(chosen); setActiveCategory(category); setSearch(""); }
                else { setActiveCategory("All"); }
              }}
            >
              <span className="category-card-icon">
                {category === "All" ? <span className="all-category-mark">✦</span> : categories.find(item => item.name === category)?.image_url ? <img src={categories.find(item => item.name === category)?.image_url ?? ""} alt="" style={{width:66,height:66,objectFit:"cover",borderRadius:16}} /> : <CategoryIcon category={category} size={48} />}
              </span>
              <span className="category-card-name">{category === "All" ? "All categories" : category}</span>
              {(() => {
                const categoryProducts = category === "All" ? products : products.filter((p) => p.category_id === categories.find((item) => item.name === category)?.id);
                const inStockCount = categoryProducts.filter((p) => {
                  const services = subProducts.filter((service) => service.product_id === p.id);
                  return services.length > 0
                    ? services.some((service) => hasAvailableStock(service.stock_quantity, service.available_slots))
                    : hasAvailableStock(p.stock_quantity, p.slots_available);
                }).length;
                const stockLabel = categoryProducts.length === 0 ? "No products" : inStockCount > 0 ? "In stock" : "Out of stock";
                return <>
                  <span className="category-card-count">{categoryProducts.length} {categoryProducts.length === 1 ? "product" : "products"}</span>
                  <span className="category-card-stock" style={{display:"inline-flex",alignItems:"center",gap:5,fontSize:10,fontWeight:700,color:categoryProducts.length === 0 ? "#91a0b4" : inStockCount > 0 ? "#b7f36b" : "#ff8b8b"}}>
                    <span style={{width:6,height:6,borderRadius:"50%",background:categoryProducts.length === 0 ? "#91a0b4" : inStockCount > 0 ? "#b7f36b" : "#ff8b8b"}} />
                    {stockLabel}
                  </span>
                </>;
              })()}
              {category !== "All" && categories.find(item => item.name === category)?.is_featured && <span className="category-featured-label">{t("Featured")}</span>}
              <span className="category-card-arrow" aria-hidden="true">↗</span>
            </button>
          ))}
        </div>

        <label className="search-box">
          <span>⌕</span>
          <input
            ref={searchInputRef}
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder={t("Search services, products and categories")}
            aria-label="Search products, services and categories"
            type="search"
            autoComplete="off"
          />
          {search && <button onClick={() => setSearch("")} aria-label="Clear search">×</button>}
        </label>

        {loadError && (
          <div className="empty-state">
            <h3>We couldn't load the marketplace</h3>
            <p>{loadError}</p>
            <p>Check the Supabase connection and table access policies.</p>
          </div>
        )}

        {loading && !loadError && (
          <div className="empty-state"><h3>{t("Loading products…")}</h3><p>Connecting to the marketplace.</p></div>
        )}

        {!loading && !loadError && (
          <>
            <div className="product-grid">
              {visibleProducts.map((product) => (
                <article className="product-card" key={product.id}>
                  <div className="product-card-top">
                    <div className="product-icon"><CategoryIcon category={relationName(product.category)} productName={product.name} size={42} /></div>
                    <span className="product-tag">{subProducts.some((service) => service.product_id === product.id) ? (subProducts.some((service) => service.product_id === product.id && hasAvailableStock(service.stock_quantity, service.available_slots)) ? "Services in stock" : "Out of stock") : (hasAvailableStock(product.stock_quantity, product.slots_available) ? (product.stock_quantity === null && product.slots_available === null ? "Available" : `${product.stock_quantity ?? product.slots_available} in stock`) : "Out of stock")}</span>
                  </div>
                  <span className="product-category">{relationName(product.category) ?? "Digital product"}</span>
                  <h3>{product.name}</h3>
                  <p>{product.description || "More information coming soon."}</p><small style={{display:"block",fontSize:11,color:"#aeb7c4",marginTop:5}}>Quality: {product.quality}</small>
                  <div className="product-card-bottom">
                    <strong>{subProducts.some(s => s.product_id === product.id) ? "View services" : money(Number(product.price))}</strong>
                    <button
                      className="arrow-button"
                      aria-label={"View " + product.name}
                      onClick={() => setSelectedProduct(product)}
                    ><span aria-hidden="true" style={{ display: "inline-grid", placeItems: "center", width: 20, height: 20, borderRadius: 6, background: "#102039", color: "#b7f36b", marginRight: 5 }}><svg viewBox="0 0 24 24" width="15" height="15" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M6 19V5h7a5 5 0 0 1 0 10H6" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"/></svg></span>↗</button>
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
      </>}

      {selectedCategory && (
        <section className="catalog-section" style={{paddingTop:28,minHeight:"70vh"}}>
          <button type="button" className="hero-link" onClick={() => setSelectedCategory(null)} style={{background:"transparent",border:0,cursor:"pointer",marginBottom:20}}>← Back to categories</button>
          <div className="section-heading">
            <div><span className="eyebrow">BROWSE CATEGORY</span><h2>{selectedCategory.name}</h2><p className="muted-heading">{selectedCategory.description || "Choose a product to explore its available services."}</p></div>
            <span className="result-count">{products.filter(p => p.category_id === selectedCategory.id).length} products</span>
          </div>
          <div style={{display:"grid",gap:16,marginTop:22}}>
            {products.filter(p => p.category_id === selectedCategory.id).map(product => {
              const services = subProducts.filter(s => s.product_id === product.id);
              return <article key={product.id} className="product-card" style={{padding:18}}>
                <div style={{display:"flex",alignItems:"center",gap:14}}>
                  <div className="product-icon">{product.image_url ? <img src={product.image_url} alt="" style={{width:52,height:52,objectFit:"cover",borderRadius:12}}/> : <CategoryIcon category={selectedCategory.name} productName={product.name} size={42}/>}</div>
                  <div style={{flex:1,minWidth:0}}><span className="product-category">{selectedCategory.name}{relationName(product.subcategory) ? " / " + relationName(product.subcategory) : ""}</span><h3 style={{margin:"4px 0"}}>{product.name}</h3><p style={{margin:0}}>{product.description || "Choose an available option below."}</p><small style={{display:"block",fontSize:10,color:"#aeb7c4",marginTop:4}}>Quality: {product.quality}</small></div>
                </div>
                {services.length ? <div style={{display:"grid",gap:10,marginTop:16}}>
                  <strong style={{fontSize:13,color:"#c8ff91"}}>{services.length} available options</strong>
                  {services.map(service => {
                    const remaining = getRemaining(service.stock_quantity, service.available_slots);
                    const unavailable = !hasAvailableStock(service.stock_quantity, service.available_slots);
                    return <div key={service.id} style={{display:"flex",alignItems:"center",gap:12,padding:12,border:"1px solid #ffffff18",borderRadius:12,background:"#0b1422"}}>
                      {service.image_url ? <img src={service.image_url} alt="" style={{width:48,height:48,objectFit:"cover",borderRadius:9}}/> : <CategoryIcon category={selectedCategory.name} productName={service.name} size={42}/>}
                      <div style={{flex:1,minWidth:0}}><strong style={{fontSize:13}}>{service.name}</strong><p style={{fontSize:11,margin:"4px 0",color:"#aeb7c4"}}>{service.description || "Digital service"}</p><small style={{display:"block",fontSize:10,color:"#aeb7c4"}}>Quality: {service.quality}</small><strong style={{fontSize:13,color:"#c8ff91"}}>{money(Number(service.price))}</strong><small style={{display:"block",fontSize:10,marginTop:4,color:remaining===0?"#ff8b8b":"#aeb7c4"}}>{remaining === null ? "Unlimited stock" : remaining === 0 ? "Out of stock" : `${remaining} in stock`}</small></div>
                      <a href={unavailable ? undefined : "/checkout?product="+encodeURIComponent(product.id)+"&service="+encodeURIComponent(service.id)} aria-disabled={unavailable} style={{padding:"9px 12px",borderRadius:9,background:unavailable?"#374151":"#b7f36b",color:unavailable?"#9ca3af":"#102039",fontSize:12,fontWeight:700,textDecoration:"none",pointerEvents:unavailable?"none":"auto"}}>{unavailable ? "Sold out" : "Buy"}</a>
                    </div>;
                  })}
                </div> : <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",gap:12,marginTop:16,borderTop:"1px solid #ffffff18",paddingTop:14}}><div><strong>{money(Number(product.price))}</strong><small style={{display:"block",fontSize:11,marginTop:5,color:!hasAvailableStock(product.stock_quantity, product.slots_available)?"#ff8b8b":"#aeb7c4"}}>{!hasAvailableStock(product.stock_quantity, product.slots_available) ? "Out of stock" : getRemaining(product.stock_quantity, product.slots_available) === null ? "Unlimited stock" : `${getRemaining(product.stock_quantity, product.slots_available)} available`}</small></div><a aria-disabled={!hasAvailableStock(product.stock_quantity, product.slots_available)} href={!hasAvailableStock(product.stock_quantity, product.slots_available) ? undefined : "/checkout?product="+encodeURIComponent(product.id)} style={{padding:"10px 16px",borderRadius:9,background:!hasAvailableStock(product.stock_quantity, product.slots_available)?"#374151":"#b7f36b",color:!hasAvailableStock(product.stock_quantity, product.slots_available)?"#9ca3af":"#102039",fontWeight:700,textDecoration:"none",pointerEvents:!hasAvailableStock(product.stock_quantity, product.slots_available)?"none":"auto"}}>{!hasAvailableStock(product.stock_quantity, product.slots_available) ? "Sold out" : "Buy now"}</a></div>}
              </article>;
            })}
            {products.filter(p => p.category_id === selectedCategory.id).length === 0 && <div className="empty-state"><h3>No products in this category yet</h3><p>New listings will appear here when published.</p></div>}
          </div>
        </section>
      )}

      {selectedProduct && (
        <div role="presentation" onClick={() => setSelectedProduct(null)} style={{ position: "fixed", inset: 0, zIndex: 1000, background: "rgba(5, 10, 20, .78)", display: "grid", placeItems: "center", padding: 18, overflowY: "auto" }}>
          <section role="dialog" aria-modal="true" aria-labelledby="product-dialog-title" onClick={(event) => event.stopPropagation()} style={{ position: "relative", width: "min(100%, 520px)", maxHeight: "90vh", overflowY: "auto", background: "#111827", color: "#f8fafc", border: "1px solid rgba(255,255,255,.12)", borderRadius: 22, padding: 22, boxShadow: "0 24px 80px rgba(0,0,0,.45)" }}>
            <button onClick={() => setSelectedProduct(null)} aria-label="Close product details" style={{ position: "absolute", top: 14, right: 14, border: 0, borderRadius: 99, width: 36, height: 36, background: "#263244", color: "white", fontSize: 22, cursor: "pointer" }}>×</button>
            {selectedProduct.image_url ? <img src={selectedProduct.image_url} alt={selectedProduct.name} style={{ width: "100%", maxHeight: 230, objectFit: "cover", borderRadius: 14, marginBottom: 18 }} /> : <div aria-hidden="true" style={{ height: 150, borderRadius: 14, marginBottom: 18, display: "grid", placeItems: "center", background: "linear-gradient(135deg,#263b58,#182536)" }}><CategoryIcon category={relationName(selectedProduct.category)} productName={selectedProduct.name} size={76} /></div>}
            <span className="product-category">{relationName(selectedProduct.category) ?? "Digital product"}</span>
            <h2 id="product-dialog-title" style={{ fontSize: 25, margin: "8px 0 10px" }}>{selectedProduct.name}</h2>
            <p style={{ color: "#cbd5e1", lineHeight: 1.7, whiteSpace: "pre-wrap" }}>{selectedProduct.description || "Choose one of the available services below."}</p>
            {subProducts.filter(s => s.product_id === selectedProduct.id).length > 0 ? <div style={{display:"grid",gap:10,marginTop:18}}>
              <h3 style={{margin:"4px 0",fontSize:16}}>{t("Available services")}</h3>
              {subProducts.filter(s => s.product_id === selectedProduct.id).map(service => {
                const unavailable = !hasAvailableStock(service.stock_quantity, service.available_slots);
                return <article key={service.id} style={{display:"flex",gap:12,alignItems:"center",padding:12,border:"1px solid #ffffff1c",borderRadius:13,background:"#0b1422"}}>
                  {service.image_url ? <img src={service.image_url} alt="" style={{width:52,height:52,objectFit:"cover",borderRadius:9}}/> : <CategoryIcon category={relationName(selectedProduct.category)} productName={service.name} size={48}/>}
                  <div style={{flex:1,minWidth:0}}><strong>{service.name}</strong><p style={{margin:"4px 0",fontSize:12,color:"#aeb7c4"}}>{service.description || "Available service"}</p><strong style={{color:"#c8ff91"}}>{money(Number(service.price))}</strong><p style={{margin:"3px 0 0",fontSize:10,color:"#91a0b4"}}>Stock: {service.stock_quantity ?? "Unlimited"} · Slots: {service.available_slots ?? "Unlimited"}</p></div>
                  <a aria-disabled={unavailable} href={unavailable ? undefined : "/checkout?product="+encodeURIComponent(selectedProduct.id)+"&service="+encodeURIComponent(service.id)} style={{padding:"9px 12px",borderRadius:9,background:unavailable?"#374151":"#b7f36b",color:unavailable?"#9ca3af":"#102039",fontSize:12,fontWeight:700,textDecoration:"none",pointerEvents:unavailable?"none":"auto"}}>{unavailable ? "Sold out" : "Buy"}</a>
                </article>;
              })}
            </div> : <div style={{marginTop:16}}><strong style={{fontSize:23}}>{money(Number(selectedProduct.price))}</strong><a aria-disabled={!hasAvailableStock(selectedProduct.stock_quantity, selectedProduct.slots_available)} href={!hasAvailableStock(selectedProduct.stock_quantity, selectedProduct.slots_available) ? undefined : "/checkout?product="+encodeURIComponent(selectedProduct.id)} style={{display:"flex",justifyContent:"center",marginTop:14,padding:13,borderRadius:12,background:!hasAvailableStock(selectedProduct.stock_quantity, selectedProduct.slots_available)?"#374151":"#b7f36b",color:!hasAvailableStock(selectedProduct.stock_quantity, selectedProduct.slots_available)?"#9ca3af":"#102039",fontWeight:700,textDecoration:"none",pointerEvents:!hasAvailableStock(selectedProduct.stock_quantity, selectedProduct.slots_available)?"none":"auto"}}>{hasAvailableStock(selectedProduct.stock_quantity, selectedProduct.slots_available) ? "Continue to checkout" : "Sold out"}</a></div>}
            <button onClick={() => setSelectedProduct(null)} style={{ width: "100%", marginTop: 10, padding: "13px 16px", border: "1px solid #ffffff20", borderRadius: 12, background: "transparent", color: "#cbd5e1", fontWeight: 600, cursor: "pointer" }}>{t("Continue browsing")}</button>
          </section>
        </div>
      )}

      {adminOpen && (
        <div className="admin-overlay" onClick={() => setAdminOpen(false)}>
          <section className="admin-panel" role="dialog" aria-modal="true" aria-label="PlugMarket admin" onClick={(event) => event.stopPropagation()}>
            <div className="admin-panel-head">
              <div><span className="eyebrow">PLUGMARKET CONTROL</span><h2>Admin dashboard</h2></div>
              <button className="admin-close" onClick={() => setAdminOpen(false)} aria-label="Close">×</button>
            </div>
            {!isAdmin ? (
              <form className="admin-form" onSubmit={handleAdminLogin}>
                <p>Sign in with the Supabase user account you added as the administrator.</p>
                <label>Email<input type="email" value={authEmail} onChange={(e) => setAuthEmail(e.target.value)} required autoComplete="username" /></label>
                <label>Password<input type="password" value={authPassword} onChange={(e) => setAuthPassword(e.target.value)} required autoComplete="current-password" /></label>
                <button className="admin-primary" disabled={adminBusy}>{adminBusy ? "Signing in…" : "Sign in to admin"}</button>
              </form>
            ) : (
              <>
                <div className="admin-account"><span>Signed in as {sessionUser?.email}</span><button onClick={async () => { await supabase.auth.signOut(); setAdminOpen(false); }}>Sign out</button></div>
                <form className="admin-form" onSubmit={handleAddProduct}>
                  <h3>Add a product</h3>
                  <label>Product name<input value={newProduct.name} onChange={(e) => setNewProduct({ ...newProduct, name: e.target.value })} required /></label>
                  <label>Price (₦)<input type="number" min="0" step="1" value={newProduct.price} onChange={(e) => setNewProduct({ ...newProduct, price: e.target.value })} required /></label>
                  <label>Category<select value={newProduct.category_id} onChange={(e) => setNewProduct({ ...newProduct, category_id: e.target.value })}><option value="">Choose a category</option>{categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}</select></label>
                  <label>Description<textarea rows={3} value={newProduct.description} onChange={(e) => setNewProduct({ ...newProduct, description: e.target.value })} /></label>
                  <label>Image URL (optional)<input type="url" value={newProduct.image_url} onChange={(e) => setNewProduct({ ...newProduct, image_url: e.target.value })} placeholder="https://…" /></label>
                  <label>Stock quantity (optional)<input type="number" min="0" step="1" value={newProduct.stock_quantity} onChange={(e) => setNewProduct({ ...newProduct, stock_quantity: e.target.value })} /></label>
                  <button className="admin-primary" disabled={adminBusy}>{adminBusy ? "Publishing…" : "Publish product"}</button>
                </form>
                <div className="growth-admin-list"><h3>Growth applications ({growthApplications.length})</h3>
                  {growthApplications.map(item => <article className="growth-admin-row" key={item.id}><div><strong>{item.application_type} · {item.full_name}</strong><small>{item.business_name || "Individual"} · {item.phone}{item.email ? " · " + item.email : ""}</small><small>{new Date(item.created_at).toLocaleString()}</small></div><select aria-label={"Update application status for " + item.full_name} value={item.status} onChange={e => void updateGrowthApplicationStatus(item.id,e.target.value as "reviewing"|"approved"|"rejected")}><option value="pending">Pending</option><option value="reviewing">Reviewing</option><option value="approved">Approved</option><option value="rejected">Rejected</option></select></article>)}
                  {growthApplications.length === 0 && <p className="admin-muted">No applications received yet.</p>}
                </div>
                <div className="admin-products"><h3>Manage products ({adminProducts.length})</h3>
                  {adminProducts.map((product) => <div className="admin-product-row" key={product.id}><div><strong>{product.name}</strong><small>{money(Number(product.price))} · {product.status}</small></div><select aria-label={"Change status for " + product.name} value={product.status} onChange={(e) => changeProductStatus(product, e.target.value as "active" | "draft" | "archived")}><option value="active">Active</option><option value="draft">Draft</option><option value="archived">Archived</option></select></div>)}
                  {adminProducts.length === 0 && <p className="admin-muted">No products yet.</p>}
                </div>
              </>
            )}
            {adminMessage && <p className="admin-message" role="status">{adminMessage}</p>}
          </section>
        </div>
      )}

      {customerProfileOpen && (
        <div className="admin-overlay" onClick={() => setCustomerProfileOpen(false)}>
          <section className="customer-account-panel" role="dialog" aria-modal="true" aria-label="Customer account" onClick={(event) => event.stopPropagation()}>
            <div className="admin-panel-head">
              <div><span className="eyebrow">PLUGMARKET CUSTOMER</span><h2>My Telegram account</h2></div>
              <button className="admin-close" onClick={() => setCustomerProfileOpen(false)} aria-label="Close">×</button>
            </div>
            {telegramCustomerId ? (
              <>
                <div className="customer-account-identity"><span className="customer-account-avatar">{(customerProfile.full_name || "T").slice(0,1).toUpperCase()}</span><div><strong>{customerProfile.full_name || "Telegram customer"}</strong><small>Telegram ID: {telegramCustomerId}</small></div></div>
                <form className="admin-form" onSubmit={saveCustomerProfile}>
                  <h3>Personal information</h3>
                  <label>Full name<input value={customerProfile.full_name} onChange={(event) => setCustomerProfile({ ...customerProfile, full_name: event.target.value })} required autoComplete="name" /></label>
                  <label>Phone number<input type="tel" value={customerProfile.phone} onChange={(event) => setCustomerProfile({ ...customerProfile, phone: event.target.value })} autoComplete="tel" /></label>
                  <button className="admin-primary" disabled={customerBusy}>{customerBusy ? "Saving…" : "Save profile"}</button>
                </form>
                <div className="customer-orders">
                  <div className="customer-orders-heading"><h3>My orders</h3><span>{customerOrders.length}</span></div>
                  {customerOrders.length ? customerOrders.map((order) => (
                    <article className="customer-order-row" key={order.id}>
                      <div><strong>#{order.order_number}</strong><small>{new Date(order.created_at).toLocaleDateString()}</small></div>
                      <div className="customer-order-meta"><strong>{money(Number(order.total_amount))}</strong><small>{order.payment_status || order.status}</small></div>
                    </article>
                  )) : <p className="admin-muted">Your orders will appear here after you place an order while signed in.</p>}
                </div>
                <button className="customer-signout" onClick={() => void signOutCustomer()}>Close profile</button>
              </>
            ) : (
              <div className="customer-telegram-login">
                <span className="customer-telegram-icon">✈</span>
                <h3>Continue with Telegram</h3>
                <p className="customer-account-intro">Your Telegram account is your PlugMarket customer account. No Google login, email registration or password needed.</p>
                <button className="admin-primary" disabled={customerBusy || !telegramInitData} onClick={() => void loadTelegramCustomerAccount()}>
                  {customerBusy ? "Connecting…" : "Connect Telegram account"}
                </button>
                {!telegramInitData && <p className="admin-muted">Open this Mini App using the Open PlugMarket button in the customer Telegram bot.</p>}
              </div>
            )}
            {customerMessage && <p className="admin-message" role="status">{customerMessage}</p>}
          </section>
        </div>
      )}

      <section className="growth-section" aria-labelledby="growth-title">
        <div className="growth-heading"><span className="eyebrow">GROW WITH US</span><h2 id="growth-title">Build something bigger with PlugMarket.</h2><p>Whether you sell, refer customers or help businesses grow, there is a place for you here.</p></div>
        <div className="growth-grid">
          {([
            ["seller","Sell on PlugMarket","List your digital products and services and manage customer orders.","▣"],
            ["affiliate","Earn with PlugMarket","Refer customers and earn commissions on qualifying sales.","↗"],
            ["partner","Become a Partner","Work with us to bring useful products and services to more people.","◇"],
            ["advertiser","Advertise with Us","Promote your brand, store or offers to the PlugMarket audience.","◉"],
            ["logistics","Join as a Logistics Partner","Help sellers deliver orders and support customers.","⌁"]
          ] as const).map(([type,title,description,icon]) => <button className="growth-card" key={type} type="button" onClick={() => { setGrowthType(type); setGrowthMessage(""); }}>
            <span className="growth-card-icon">{icon}</span><span className="growth-card-copy"><strong>{title}</strong><small>{description}</small><em>Apply now ↗</em></span>
          </button>)}
        </div>
      </section>

      {growthType && <div className="admin-overlay growth-overlay" onClick={() => setGrowthType(null)}>
        <section className="growth-modal" role="dialog" aria-modal="true" aria-labelledby="growth-form-title" onClick={(event) => event.stopPropagation()}>
          <div className="admin-panel-head"><div><span className="eyebrow">GROW WITH PLUGMARKET</span><h2 id="growth-form-title">{({seller:"Seller application",affiliate:"Affiliate application",partner:"Partnership application",advertiser:"Advertising enquiry",logistics:"Logistics partner application"} as const)[growthType]}</h2></div><button className="admin-close" onClick={() => setGrowthType(null)} aria-label="Close">×</button></div>
          <p className="growth-form-intro">Tell us a little about yourself. Applications are reviewed by the PlugMarket team before any account or partnership is activated.</p>
          <a className="growth-dashboard-preview-link" href={"/grow/" + growthType}>Preview the dedicated dashboard for this program ↗</a>
          <form className="admin-form" onSubmit={submitGrowthApplication}>
            <label>Full name<input required minLength={2} maxLength={100} value={growthForm.full_name} onChange={e => setGrowthForm({...growthForm,full_name:e.target.value})} autoComplete="name"/></label>
            <label>Business or brand name <span>(optional)</span><input maxLength={120} value={growthForm.business_name} onChange={e => setGrowthForm({...growthForm,business_name:e.target.value})}/></label>
            <label>Email address <span>(optional)</span><input type="email" maxLength={254} value={growthForm.email} onChange={e => setGrowthForm({...growthForm,email:e.target.value})} autoComplete="email"/></label>
            <label>Phone / WhatsApp number<input required minLength={6} maxLength={30} value={growthForm.phone} onChange={e => setGrowthForm({...growthForm,phone:e.target.value})} autoComplete="tel"/></label>
            <label>Website or social profile <span>(optional)</span><input type="url" maxLength={500} placeholder="https://" value={growthForm.website} onChange={e => setGrowthForm({...growthForm,website:e.target.value})}/></label>
            <label>{growthType === "seller" ? "What products or services do you want to sell?" : growthType === "affiliate" ? "How do you plan to refer customers?" : growthType === "advertiser" ? "What would you like to promote?" : growthType === "logistics" ? "Which locations and delivery services do you cover?" : "Tell us about the partnership you have in mind."}<textarea required minLength={10} maxLength={2000} rows={4} value={growthForm.details} onChange={e => setGrowthForm({...growthForm,details:e.target.value})}/></label>
            <button className="admin-primary" disabled={growthBusy}>{growthBusy ? "Submitting…" : "Submit application"}</button>
            {growthMessage && <p className="growth-message" role="status">{growthMessage}</p>}
          </form>
        </section>
      </div>}

      <nav className="bottom-nav" aria-label="Main navigation">
        {["Home", "Catalog", "Search", "Favorites", "Profile"].map((tab) => (
          <button
            key={tab}
            className={activeTab === tab ? "nav-item selected" : "nav-item"}
            onClick={() => {
              setActiveTab(tab);
              if (tab === "Catalog" || tab === "Search") {
                if (tab === "Search") {
                  setSelectedCategory(null);
                  setActiveCategory("All");
                }
                document.getElementById("catalog")?.scrollIntoView({ behavior: "smooth", block: "start" });
                if (tab === "Search") window.setTimeout(() => searchInputRef.current?.focus(), 450);
              }
              if (tab === "Profile") {
                setCustomerProfileOpen(true);
                void loadTelegramCustomerAccount();
              }
              if (tab === "Favorites") {
                setCustomerMessage("Sign in to save your favourite products.");
                setCustomerProfileOpen(true);
                void loadTelegramCustomerAccount();
              }
            }}
          >
            <span>{tab === "Home" ? "⌂" : tab === "Catalog" ? "▦" : tab === "Search" ? "⌕" : tab === "Favorites" ? "♡" : "♙"}</span>
            {tab}
          </button>
        ))}
      </nav>
    </main>
  );
}
