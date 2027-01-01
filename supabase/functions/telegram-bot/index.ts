import "jsr:@supabase/functions-js/edge-runtime.d.ts";

const BOT_TOKEN = Deno.env.get("TELEGRAM_BOT_TOKEN") ?? "";
const WEBHOOK_SECRET = Deno.env.get("TELEGRAM_WEBHOOK_SECRET") ?? "";
const SUPABASE_URL = Deno.env.get("SUPABASE_URL") ?? "https://khqecvuauvsrqvmebsae.supabase.co";
const SUPABASE_KEY = Deno.env.get("SUPABASE_ANON_KEY") ?? "";
const STATE_KEY = Deno.env.get("PLUGMARKET_SERVICE_ROLE_KEY") ?? Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
const APP_URL = "https://digital-marketplace-topaz-ten.vercel.app/";
const CHECKOUT_URL = "https://digital-marketplace-topaz-ten.vercel.app/checkout";
const FUNCTION_URL = "https://khqecvuauvsrqvmebsae.supabase.co/functions/v1/telegram-bot";

function json(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), { status, headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" } });
}
function esc(s: unknown): string {
  return String(s ?? "").replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
}
async function telegram(method: string, payload: Record<string, unknown>) {
  if (!BOT_TOKEN) throw new Error("Bot token is missing");
  const r = await fetch(`https://api.telegram.org/bot${BOT_TOKEN}/${method}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
  const data = await r.json();
  if (!r.ok || !data.ok) throw new Error(`Telegram API error: ${method}`);
  return data;
}
async function clearPreviousMenu(chatId: number) {
  if (!STATE_KEY) return;
  const headers = { apikey: STATE_KEY, Authorization: `Bearer ${STATE_KEY}`, "Content-Type": "application/json" };
  const base = `${SUPABASE_URL}/rest/v1/telegram_menu_state?chat_id=eq.${chatId}`;
  try {
    const found = await fetch(base + "&select=message_id", { headers });
    if (found.ok) {
      const rows = await found.json();
      if (rows[0]?.message_id) {
        try { await telegram("deleteMessage", { chat_id: chatId, message_id: rows[0].message_id }); } catch { /* already removed or no longer deletable */ }
      }
    }
    await fetch(base, { method: "DELETE", headers });
  } catch (e) { console.error("Could not clear previous bot menu", e); }
}
async function rememberMenu(chatId: number, messageId: number) {
  if (!STATE_KEY || !messageId) return;
  try {
    await fetch(`${SUPABASE_URL}/rest/v1/telegram_menu_state?on_conflict=chat_id`, {
      method: "POST",
      headers: { apikey: STATE_KEY, Authorization: `Bearer ${STATE_KEY}`, "Content-Type": "application/json", Prefer: "resolution=merge-duplicates" },
      body: JSON.stringify({ chat_id: chatId, message_id: messageId, updated_at: new Date().toISOString() })
    });
  } catch (e) { console.error("Could not remember bot menu", e); }
}
type CustomerLanguage = "en" | "fr" | "es";
async function getCustomerLanguage(chatId: number): Promise<CustomerLanguage> {
 if (!STATE_KEY) return "en";
 try { const r = await fetch(SUPABASE_URL + "/rest/v1/telegram_user_preferences?chat_id=eq." + chatId + "&select=language&limit=1", {headers:{apikey:STATE_KEY,Authorization:"Bearer " + STATE_KEY}}); if (!r.ok) return "en"; const rows = await r.json(); const lang = rows[0]?.language; return lang === "fr" || lang === "es" ? lang : "en"; } catch { return "en"; }
}
async function saveCustomerLanguage(chatId: number, language: CustomerLanguage) {
 const r = await fetch(SUPABASE_URL + "/rest/v1/telegram_user_preferences?on_conflict=chat_id", {method:"POST",headers:{apikey:STATE_KEY,Authorization:"Bearer " + STATE_KEY,"Content-Type":"application/json",Prefer:"resolution=merge-duplicates,return=minimal"},body:JSON.stringify({chat_id:chatId,language,updated_at:new Date().toISOString()})}); if (!r.ok) throw new Error("Could not save language preference");
}
async function send(chatId: number, text: string, keyboard?: unknown) {
  await clearPreviousMenu(chatId);
  const result = await telegram("sendMessage", { chat_id: chatId, text, parse_mode: "HTML", ...(keyboard ? { reply_markup: keyboard } : {}) });
  await rememberMenu(chatId, result.result?.message_id);
}
async function edit(chatId: number, messageId: number, text: string, keyboard?: unknown) {
  await telegram("editMessageText", { chat_id: chatId, message_id: messageId, text, parse_mode: "HTML", ...(keyboard ? { reply_markup: keyboard } : {}) });
  await rememberMenu(chatId, messageId);
}
const home = (lang: CustomerLanguage = "en") => ({
  keyboard: [
    [{ text: lang === "fr" ? "🏠 Accueil" : lang === "es" ? "🏠 Inicio" : "🏠 Home" }, { text: lang === "fr" ? "🏬 Boutique" : lang === "es" ? "🏬 Tienda" : "🏬 Shop" }],
    [{ text: lang === "fr" ? "🔎 Rechercher" : lang === "es" ? "🔎 Buscar" : "🔎 Search" }, { text: lang === "fr" ? "🛍️ Mes commandes" : lang === "es" ? "🛍️ Mis pedidos" : "🛍️ My orders" }],
    [{ text: lang === "fr" ? "💳 Portefeuille" : lang === "es" ? "💳 Cartera" : "💳 Wallet" }, { text: lang === "fr" ? "👤 Mon compte" : lang === "es" ? "👤 Mi cuenta" : "👤 My account" }],
    [{ text: lang === "fr" ? "💬 Assistance" : lang === "es" ? "💬 Ayuda" : "💬 Support" }, { text: lang === "fr" ? "🌐 Langue" : lang === "es" ? "🌐 Idioma" : "🌐 Language" }],
    [{ text: lang === "fr" ? "🚀 Ouvrir PlugMarket" : lang === "es" ? "🚀 Abrir PlugMarket" : "🚀 Open PlugMarket", web_app: { url: APP_URL } }]
  ],
  resize_keyboard: true,
  is_persistent: true,
  one_time_keyboard: false,
  input_field_placeholder: lang === "fr" ? "Choisissez une option" : lang === "es" ? "Elige una opción" : "Choose an option"
});
const back = () => ({ inline_keyboard: [[{ text: "⬅️ Main menu", callback_data: "home" }, { text: "🚀 Open PlugMarket", web_app: { url: APP_URL } }]] });
async function db(path: string) {
  if (!SUPABASE_KEY) throw new Error("Supabase anon key is not available in function environment");
  const r = await fetch(`${SUPABASE_URL}/rest/v1/${path}`, { headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${SUPABASE_KEY}` } });
  if (!r.ok) throw new Error(`Supabase read failed: ${r.status}`);
  return await r.json();
}
async function products(filter = "") {
  const query = filter || "status=eq.active&select=id,name,description,price,currency,stock_quantity,category_id&order=created_at.desc&limit=12";
  return await db(`products?${query}`);
}
function stockLabel(p: any): string {
  const amount = p.stock_quantity !== null && p.stock_quantity !== undefined
    ? Number(p.stock_quantity)
    : (p.slots_available !== null && p.slots_available !== undefined ? Number(p.slots_available) : null);
  if (amount === null) return "✅ Available";
  return amount > 0 ? "✅ Available" : "❌ Sold out";
}
function productEmoji(name: string): string {
  const n = name.toLowerCase();
  if (n.includes("chatgpt")) return "🤖";
  if (n.includes("spotify")) return "🎵";
  if (n.includes("netflix")) return "🎬";
  if (n.includes("capcut")) return "✂️";
  if (n.includes("gmail")) return "📧";
  if (n.includes("facebook")) return "📘";
  if (n.includes("instagram")) return "📸";
  if (n.includes("youtube")) return "▶️";
  return "📦";
}
function catalogMessage(rows: any[]): string {
  const date = new Intl.DateTimeFormat("en-NG", { timeZone: "Africa/Lagos", month: "long", day: "numeric" }).format(new Date());
  const lines = rows.map((p: any) => "• " + esc(productEmoji(String(p.name || "")) + " " + String(p.name || "Offer")) + "\\n  " + esc(stockLabel(p)));
  return "🛍 <b>PLUGMARKET OFFERS</b>\\n<pre>Offer          " + date + "       Stock\\n────────────────────────────────────\\n" + lines.join("\\n") + "\\n────────────────────────────────────</pre>Tap a price below to view the offer and buy.";
}
async function showCatalog(chatId: number, messageId?: number) {
  const rows = await db("products?status=eq.active&select=id,name,description,price,currency,stock_quantity,slots_available,category_id&order=created_at.desc&limit=12");
  if (!rows.length) return messageId ? edit(chatId, messageId, "🛍 No active products are available right now.", back()) : send(chatId, "🛍 No active products are available right now.", back());
  const buttons = rows.map((p: any) => [{ text: "₦" + Number(p.price).toLocaleString("en-NG") + " · " + String(p.name).slice(0, 32), callback_data: "product:" + p.id }]);
  buttons.push([{ text: "⬅️ Main menu", callback_data: "home" }]);
  const text = catalogMessage(rows);
  return messageId ? edit(chatId, messageId, text, { inline_keyboard: buttons }) : send(chatId, text, { inline_keyboard: buttons });
}
function categoryLogoDomain(name: string): string {
  const n = name.toLowerCase();
  if (n.includes("facebook")) return "facebook.com";
  if (n.includes("instagram")) return "instagram.com";
  if (n.includes("gmail") || n.includes("email")) return "gmail.com";
  if (n.includes("outlook")) return "outlook.com";
  if (n.includes("linkedin") || n.includes("recruitment")) return "linkedin.com";
  if (n.includes("pinterest")) return "pinterest.com";
  if (n.includes("snapchat")) return "snapchat.com";
  if (n.includes("tiktok")) return "tiktok.com";
  if (n.includes("youtube")) return "youtube.com";
  if (n === "x services" || n.includes("international social")) return "x.com";
  if (n.includes("gift")) return "amazon.com";
  if (n.includes("design")) return "canva.com";
  if (n.includes("template")) return "notion.so";
  if (n.includes("subscription")) return "spotify.com";
  if (n.includes("real estate")) return "zillow.com";
  if (n.includes("lead")) return "hubspot.com";
  if (n.includes("business")) return "microsoft.com";
  return "google.com";
}
async function showCategories(chatId: number, messageId?: number) {
  const rows = await db("categories?select=id,name&is_active=eq.true&order=name.asc&limit=30");
  if (!rows.length) return messageId ? edit(chatId, messageId, "No active categories are available.", back()) : send(chatId, "No active categories are available.", back());
  const buttons: any[] = [];
  for (let i = 0; i < rows.length; i += 2) {
    const pair = rows.slice(i, i + 2).map((c: any) => ({ text: String(c.name).slice(0, 28), callback_data: "category:" + c.id }));
    buttons.push(pair);
  }
  buttons.push([{ text: "🛍 All offers", callback_data: "catalog" }, { text: "⬅️ Main menu", callback_data: "home" }]);
  const text = "📂 <b>Browse PlugMarket categories</b>\\nChoose a category to see its available offers:";
  return messageId ? edit(chatId, messageId, text, { inline_keyboard: buttons }) : send(chatId, text, { inline_keyboard: buttons });
}
async function showCategory(chatId: number, messageId: number, id: string) {
  const rows = await products(`category_id=eq.${encodeURIComponent(id)}&status=eq.active&select=id,name,description,price,currency,stock_quantity,slots_available&order=created_at.desc&limit=12`);
  if (!rows.length) return edit(chatId, messageId, "No active products in this category yet.", back());
  const buttons = rows.map((p: any) => [{ text: "₦" + Number(p.price).toLocaleString("en-NG") + " · " + String(p.name).slice(0, 32), callback_data: "product:" + p.id }]);
  buttons.push([{ text: "⬅️ Categories", callback_data: "categories" }]);
  return edit(chatId, messageId, catalogMessage(rows), { inline_keyboard: buttons });
}
function productImage(p: any): string | null {
  if (typeof p.image_url === "string" && /^https:\/\//i.test(p.image_url)) return p.image_url;
  const n = String(p.name || "").toLowerCase();
  const brands: [string, string][] = [
    ["gmail", "gmail.com"], ["outlook", "outlook.com"], ["facebook", "facebook.com"],
    ["instagram", "instagram.com"], ["tiktok", "tiktok.com"], ["youtube", "youtube.com"],
    ["linkedin", "linkedin.com"], ["pinterest", "pinterest.com"], ["snapchat", "snapchat.com"],
    ["twitter", "x.com"]
  ];
  const match = brands.find(([word]) => n.includes(word));
  return match ? "https://www.google.com/s2/favicons?domain=" + match[1] + "&sz=256" : null;
}
async function showProduct(chatId: number, messageId: number, id: string) {
  const rows = await db(`products?id=eq.${encodeURIComponent(id)}&status=eq.active&select=id,name,description,price,currency,stock_quantity,image_url&limit=1`);
  if (!rows.length) return edit(chatId, messageId, "Sorry, this product is no longer available.", back());
  const p = rows[0];
  const stock = p.stock_quantity === null ? "Availability: check before ordering" : Number(p.stock_quantity) > 0 ? `In stock: ${p.stock_quantity}` : "Currently out of stock";
  const caption = `<b>${esc(p.name)}</b>\\n\\n${esc(p.description || "Digital product from PlugMarket.")}\\n\\n💰 Price: <b>₦${Number(p.price).toLocaleString("en-NG")}</b>\\n📦 ${esc(stock)}`;
  const checkoutUrl = new URL(CHECKOUT_URL);
  checkoutUrl.searchParams.set("product", String(p.id));
  checkoutUrl.searchParams.set("pm", "20261229b");
  const keyboard = { inline_keyboard: [
    [{ text: "🛒 Continue to checkout", web_app: { url: checkoutUrl.toString() } }],
    [{ text: "🛍 More products", callback_data: "catalog" }, { text: "⬅️ Main menu", callback_data: "home" }]
  ] };
  const photo = productImage(p);
  if (photo) {
    try {
      try { await telegram("deleteMessage", { chat_id: chatId, message_id: messageId }); } catch { /* continue with photo */ }
      const photoResult = await telegram("sendPhoto", { chat_id: chatId, photo, caption, parse_mode: "HTML", reply_markup: keyboard });
      await rememberMenu(chatId, photoResult.result?.message_id);
      return photoResult;
    } catch (e) { console.error("Product image unavailable; using text details", e); }
  }
  return edit(chatId, messageId, caption, keyboard);
}
async function answerCallback(id: string) {
  await telegram("answerCallbackQuery", { callback_query_id: id });
}
Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok");
  if (req.method === "GET") {
    try {
      if (!BOT_TOKEN || !WEBHOOK_SECRET) return json({ ok: false, error: "Bot configuration is incomplete." }, 500);
      const result = await telegram("setWebhook", { url: FUNCTION_URL, secret_token: WEBHOOK_SECRET, allowed_updates: ["message", "callback_query"], drop_pending_updates: false });
      return json({ ok: true, message: "PlugMarket webhook connected. Button clicks are enabled.", webhook: result.result });
    } catch (e) {
      console.error("Automatic webhook registration failed", e);
      return json({ ok: false, error: "Webhook registration failed. Check Supabase function logs." }, 502);
    }
  }
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);
  if (req.headers.get("x-setup-secret") === WEBHOOK_SECRET && WEBHOOK_SECRET) {
    try {
      const body = await req.json().catch(() => ({}));
      if (body?.action !== "register_webhook") return json({ error: "Unsupported setup action" }, 400);
      const result = await telegram("setWebhook", { url: FUNCTION_URL, secret_token: WEBHOOK_SECRET, allowed_updates: ["message", "callback_query"], drop_pending_updates: false });
      return json({ ok: true, telegram: result.result, webhook_url: FUNCTION_URL });
    } catch (e) { console.error("Webhook setup failed", e); return json({ ok: false, error: "Webhook registration failed. Check function logs." }, 502); }
  }
  if (!WEBHOOK_SECRET || req.headers.get("x-telegram-bot-api-secret-token") !== WEBHOOK_SECRET) return json({ error: "Unauthorized" }, 401);
  if (!BOT_TOKEN) return json({ error: "Bot token missing" }, 500);
  try {
    const update = await req.json();
    if (update.callback_query) {
      const q = update.callback_query;
      const chatId = Number(q.message?.chat?.id);
      const messageId = Number(q.message?.message_id);
      const data = String(q.data || "");
      await answerCallback(q.id);
      if (!chatId || !messageId) return new Response("OK");
      const language = await getCustomerLanguage(chatId);
      if (data.startsWith("language:")) { const selected = data.slice(9) as CustomerLanguage; if (selected === "en" || selected === "fr" || selected === "es") { await saveCustomerLanguage(chatId, selected); const message = selected === "fr" ? "Langue mise à jour avec succès." : selected === "es" ? "Idioma actualizado correctamente." : "Language updated successfully."; return await send(chatId, message, home(selected)), new Response("OK"); } }
      if (data === "home") return await send(chatId, "👋 <b>Welcome to PlugMarket!</b>\nChoose what you'd like to do:", home(language)), new Response("OK");
      if (data === "catalog" || data === "featured") return await showCatalog(chatId, messageId), new Response("OK");
      if (data === "categories") return await showCategories(chatId, messageId), new Response("OK");
      if (data.startsWith("category:")) return await showCategory(chatId, messageId, data.slice(9)), new Response("OK");
      if (data.startsWith("product:")) return await showProduct(chatId, messageId, data.slice(8)), new Response("OK");
      const pages: Record<string, string> = {
        search: "🔎 <b>Search products</b>\nSend /search followed by a product name. Example: /search gift card",
        orders: "📦 <b>My orders</b>\nOpen your PlugMarket customer profile to view orders placed with this Telegram account.",
        payments: "💳 <b>Payments</b>\nCheckout and payment options are available securely inside PlugMarket. We haven't enabled Telegram payment collection yet.",
        account: "👤 <b>My account</b>\nYour Telegram account is your PlugMarket account. Open the Mini App to view or update your profile.",
        promotions: "🎁 <b>Promotions</b>\nNo active promotion has been published yet. Check back soon!",
        help: "💬 <b>PlugMarket support</b>\nUse /start for the main menu, /catalog to browse, or /search followed by a product name. For account and payment help, open PlugMarket."
      };
      return await edit(chatId, messageId, pages[data] || "Choose an option from the menu.", back()), new Response("OK");
    }
    const m = update.message;
    if (!m?.chat?.id || typeof m.text !== "string") return new Response("OK");
    const chatId = Number(m.chat.id);
    const language = await getCustomerLanguage(chatId);
    const text = m.text.trim();
    const command = text.split(/\s+/)[0].split("@")[0].toLowerCase();
    const name = esc(m.from?.first_name || "there");
    const menuText = text.replace(/[🏠🏬🔎🛍️💳👤💬🌐]/gu, "").trim().toLowerCase();
    if (menuText === "home") return await send(chatId, "👋 <b>Welcome to PlugMarket!</b>\\nChoose what you'd like to do:", home(language)), new Response("OK");
    if (menuText === "shop") return await showCatalog(chatId), new Response("OK");
    if (menuText === "search") return await send(chatId, "🔎 <b>Search products</b>\\nSend /search followed by a product name. Example: /search gift card", back()), new Response("OK");
    if (menuText === "my orders") return await send(chatId, "📦 <b>My orders</b>\\nOpen your PlugMarket customer profile to view orders placed with this Telegram account.", back()), new Response("OK");
    if (menuText === "wallet") return await send(chatId, "💳 <b>Wallet & payments</b>\\nCheckout and payment options are available securely inside PlugMarket.", back()), new Response("OK");
    if (menuText === "my account") return await send(chatId, "👤 <b>My account</b>\\nYour Telegram account is your PlugMarket account. Open the Mini App to view or update your profile.", back()), new Response("OK");
    if (menuText === "support") return await send(chatId, "💬 <b>PlugMarket support</b>\\nUse /help for assistance or open PlugMarket for account and payment help.", back()), new Response("OK");
    if (menuText === "language") return await send(chatId, "🌐 <b>Language</b>\\nEnglish is currently selected.", back()), new Response("OK");
    if (command === "/start" || command === "/menu") return await send(chatId, `👋 <b>Welcome to PlugMarket, ${name}!</b>\nYour digital marketplace, right here on Telegram.\n\nChoose an option below:`, home(language)), new Response("OK");
    if (command === "/catalog" || command === "/products") return await showCatalog(chatId), new Response("OK");
    if (command === "/categories") return await showCategories(chatId), new Response("OK");
    if (command === "/search") {
      const term = text.slice(command.length).trim();
      if (!term) return await send(chatId, "🔎 Send your search like this: /search gift card", back()), new Response("OK");
      const safe = term.replace(/[,%()]/g, " ").trim().slice(0, 60);
      const rows = await products(`status=eq.active&name=ilike.*${encodeURIComponent(safe)}*&select=id,name,price&limit=10`);
      if (!rows.length) return await send(chatId, `No products found for <b>${esc(term)}</b>.`, back()), new Response("OK");
      const buttons = rows.map((p: any) => [{ text: `${String(p.name).slice(0, 42)} · ₦${Number(p.price).toLocaleString("en-NG")}`, callback_data: `product:${p.id}` }]);
      buttons.push([{ text: "⬅️ Main menu", callback_data: "home" }]);
      return await send(chatId, "🔎 <b>Search results</b>", { inline_keyboard: buttons }), new Response("OK");
    }
    if (command === "/orders") return await send(chatId, "📦 To view your secure order history and tracking, open PlugMarket and sign in with the same account used at checkout.", back()), new Response("OK");
    if (command === "/help") return await send(chatId, "💬 <b>PlugMarket Help</b>\n/start — Main menu\n/catalog — Browse products\n/categories — Browse categories\n/search product name — Search\n/orders — Order guidance", back()), new Response("OK");
    return await send(chatId, "I can help you shop on PlugMarket. Choose an option below or send /help.", home(language)), new Response("OK");
  } catch (e) {
    console.error("Bot update failed", e);
    return new Response("OK");
  }
});