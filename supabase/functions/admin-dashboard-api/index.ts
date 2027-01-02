import "jsr:@supabase/functions-js/edge-runtime.d.ts";

const TOKENS = [Deno.env.get("TELEGRAM_BOT_TOKEN_SHOPNIGERIA") ?? "", Deno.env.get("TELEGRAM_BOT_TOKEN") ?? ""].filter(Boolean);
const ADMIN_ID = "8250238899";
const DB_URL = Deno.env.get("SUPABASE_URL") ?? "https://khqecvuauvsrqvmebsae.supabase.co";
const DB_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? Deno.env.get("PLUGMARKET_SERVICE_ROLE_KEY") ?? "";
const allowedOrigins = new Set([
  "https://digital-marketplace-topaz-ten.vercel.app",
  "https://digital-marketplace-topaz.vercel.app",
  "https://digital-marketplace-topaz.vercel.app",
]);
const corsFor = (origin: string) => ({
  "Access-Control-Allow-Origin": allowedOrigins.has(origin) ? origin : "https://digital-marketplace-topaz-ten.vercel.app",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Vary": "Origin",
});
const reply = (data: unknown, status = 200, origin = "") => new Response(JSON.stringify(data), {
  status, headers: { ...corsFor(origin), "Content-Type": "application/json" },
});
const hex = (bytes: ArrayBuffer) => Array.from(new Uint8Array(bytes)).map(b => b.toString(16).padStart(2, "0")).join("");
async function hmac(key: ArrayBuffer | Uint8Array, value: string) {
  const cryptoKey = await crypto.subtle.importKey("raw", key, { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return crypto.subtle.sign("HMAC", cryptoKey, new TextEncoder().encode(value));
}
async function verifyInitData(initData: string) {
  if (!TOKENS.length || !initData || initData.length > 8192) return false;
  const params = new URLSearchParams(initData);
  const receivedHash = params.get("hash") ?? "";
  if (!/^[a-f0-9]{64}$/i.test(receivedHash)) return false;
  const authDate = Number(params.get("auth_date"));
  if (!Number.isFinite(authDate) || Math.abs(Date.now() / 1000 - authDate) > 86400) return false;
  const entries = Array.from(params.entries()).filter(([k]) => k !== "hash").sort(([a], [b]) => a.localeCompare(b));
  const checkString = entries.map(([k, v]) => k + "=" + v).join("\n");
  try {
    const user = JSON.parse(params.get("user") ?? "{}");
    if (String(user.id ?? "") !== ADMIN_ID) return false;
  } catch { return false; }
  for (const token of TOKENS) {
    const secret = await hmac(new TextEncoder().encode("WebAppData"), token);
    const calculated = hex(await hmac(secret, checkString));
    if (calculated.length !== receivedHash.length) continue;
    let diff = 0;
    for (let i = 0; i < calculated.length; i++) diff |= calculated.charCodeAt(i) ^ receivedHash.toLowerCase().charCodeAt(i);
    if (diff === 0) return true;
  }
  return false;
}
async function db(path: string, method = "GET", body?: unknown) {
  if (!DB_KEY) throw new Error("Admin database configuration is missing.");
  const response = await fetch(DB_URL + "/rest/v1/" + path, {
    method,
    headers: {
      apikey: DB_KEY,
      Authorization: "Bearer " + DB_KEY,
      "Content-Type": "application/json",
      Prefer: "return=representation",
    },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
  const text = await response.text();
  if (!response.ok) {
    let detail = text;
    try { const parsed = JSON.parse(text); detail = parsed.message ?? parsed.details ?? parsed.hint ?? parsed.code ?? text; } catch {}
    throw new Error("Database request failed (" + response.status + "): " + String(detail).slice(0, 240));
  }
  return text ? JSON.parse(text) : [];
}
const safeId = (value: unknown) => {
  const id = String(value ?? "");
  if (!/^[0-9a-f-]{36}$/i.test(id)) throw new Error("Invalid record ID.");
  return id;
};
const productFields = ["name", "slug", "description", "price", "wholesale_price", "recommended_retail_price", "category_id", "subcategory_id", "image_url", "stock_quantity", "slots_available", "quality", "status"];
const serviceFields = ["product_id", "name", "slug", "description", "price", "image_url", "stock_quantity", "available_slots", "quality", "status"];
const categoryFields = ["name", "slug", "description", "image_url", "display_order", "is_featured", "is_active"];
function pick(source: Record<string, unknown>, allowed: string[]) {
  const out: Record<string, unknown> = {};
  for (const key of allowed) if (Object.hasOwn(source, key)) out[key] = source[key];
  return out;
}
Deno.serve(async (req: Request) => {
  const origin = req.headers.get("origin") ?? "";
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsFor(origin) });
  if (req.method !== "POST") return reply({ error: "Method not allowed." }, 405, origin);
  if (origin && !allowedOrigins.has(origin)) return reply({ error: "Origin not allowed." }, 403, origin);
  try {
    const input = await req.json();
    if (!(await verifyInitData(String(input.initData ?? "")))) return reply({ error: "Open the admin dashboard from the official PlugMarket admin bot to continue." }, 401, origin);
    const action = String(input.action ?? "");
    let data: unknown;
    switch (action) {
      case "load": {
        const [products, categories, subProducts, subcategories] = await Promise.all([
          db("products?select=id,name,slug,description,image_url,price,wholesale_price,recommended_retail_price,stock_quantity,slots_available,quality,status,category_id,subcategory_id,category:categories(name),created_at&order=created_at.desc"),
          db("categories?select=id,name,slug,description,image_url,display_order,is_featured,is_active&order=display_order.asc,name.asc"),
          db("sub_products?select=*&order=created_at.desc"),
          db("subcategories?select=id,category_id,name,slug,description,display_order,is_active&order=display_order.asc,name.asc"),
        ]);
        data = { products, categories, subProducts, subcategories };
        break;
      }
      case "save_category": {
        const payload = pick(input.payload ?? {}, categoryFields);
        if (!payload.name || !payload.slug) throw new Error("Enter a category name.");
        data = input.id ? await db("categories?id=eq." + safeId(input.id), "PATCH", payload) : await db("categories", "POST", payload);
        break;
      }

      case "category_update": {
        const payload = pick(input.payload ?? {}, ["description", "image_url", "display_order", "is_featured", "is_active"]);
        data = await db("categories?id=eq." + safeId(input.id), "PATCH", payload);
        break;
      }
      case "delete_category": {
        const id = safeId(input.id);
        const linked = await db("products?select=id&category_id=eq." + id + "&limit=1");
        if (linked.length) throw new Error("This category still has products. Move them first.");
        data = await db("categories?id=eq." + id, "DELETE");
        break;
      }
      case "move_product_category": {
        const id = safeId(input.id);
        const categoryId = input.category_id == null || input.category_id === "" ? null : safeId(input.category_id);
        const subcategoryId = input.subcategory_id == null || input.subcategory_id === "" ? null : safeId(input.subcategory_id);
        if (subcategoryId) {
          if (!categoryId) throw new Error("Choose a category before assigning a subcategory.");
          const match = await db("subcategories?select=id&id=eq." + subcategoryId + "&category_id=eq." + categoryId + "&limit=1");
          if (!match.length) throw new Error("That subcategory does not belong to the selected category.");
        }
        data = await db("products?id=eq." + id, "PATCH", { category_id: categoryId, subcategory_id: subcategoryId });
        break;
      }
      case "save_subcategory": {
        const payload = pick(input.payload ?? {}, ["category_id", "name", "slug", "description", "display_order", "is_active"]);
        if (!payload.category_id || !payload.name || !payload.slug) throw new Error("Enter a subcategory name.");
        payload.category_id = safeId(payload.category_id);
        data = await db("subcategories", "POST", payload);
        break;
      }
      case "delete_subcategory": {
        data = await db("subcategories?id=eq." + safeId(input.id), "DELETE");
        break;
      }
      case "save_product": {
        const payload = pick(input.payload ?? {}, productFields);
        if (!payload.name || !payload.slug || !payload.category_id || !Number.isFinite(Number(payload.price)) || Number(payload.price) < 0) throw new Error("Enter a valid product name, price, and category.");
        data = input.id ? await db("products?id=eq." + safeId(input.id), "PATCH", payload) : await db("products", "POST", payload);
        break;
      }
      case "delete_product":
        data = await db("products?id=eq." + safeId(input.id), "DELETE");
        break;
      case "save_service": {
        const payload = pick(input.payload ?? {}, serviceFields);
        if (!payload.product_id || !payload.name || !payload.slug || !Number.isFinite(Number(payload.price)) || Number(payload.price) < 0) throw new Error("Enter a valid service name and price.");
        payload.product_id = safeId(payload.product_id);
        data = input.id ? await db("sub_products?id=eq." + safeId(input.id), "PATCH", payload) : await db("sub_products", "POST", payload);
        break;
      }
      case "delete_service":
        data = await db("sub_products?id=eq." + safeId(input.id), "DELETE");
        break;
      case "set_status": {
        const status = String(input.status ?? "");
        if (!["active", "draft", "archived"].includes(status)) throw new Error("Invalid product status.");
        data = await db("products?id=eq." + safeId(input.id), "PATCH", { status });
        break;
      }
      case "reseller_stock_orders_load": {
        const orders = await db("reseller_stock_orders?select=id,order_number,reseller_id,total_amount,status,payment_reference,receipt_url,admin_note,created_at,reseller:reseller_accounts(display_name,reseller_code)&order=created_at.desc&limit=200");
        const enriched = await Promise.all(orders.map(async (order: Record<string, unknown>) => {
          const items = await db("reseller_stock_order_items?select=id,product_name,unit_wholesale_price,quantity,line_total&stock_order_id=eq." + safeId(order.id));
          return { ...order, items };
        }));
        data = enriched;
        break;
      }
      case "reseller_stock_order_update": {
        const id = safeId(input.id);
        const decision = String(input.decision ?? "");
        if (!["approved", "rejected"].includes(decision)) throw new Error("Choose approve or reject.");
        const current = await db("reseller_stock_orders?select=id,status&id=eq." + id);
        if (!current.length) throw new Error("Wholesale order not found.");
        if (current[0].status !== "payment_submitted") throw new Error("Only orders with a submitted payment reference can be reviewed.");
        data = await db("reseller_stock_orders?id=eq." + id, "PATCH", {
          status: decision,
          admin_note: String(input.admin_note ?? "").trim().slice(0, 500) || null
        });
        break;
      }
      case "domain_requests_load": {
        const requests = await db("domain_requests?select=id,reseller_id,request_type,domain_name,registration_years,requested_for,customer_name,customer_email,customer_phone,notes,status,quoted_price,admin_note,registrar_reference,created_at&order=created_at.desc&limit=500");
        const resellerIds = [...new Set(requests.map((row: Record<string, unknown>) => String(row.reseller_id)))];
        const resellers = resellerIds.length
          ? await db("reseller_accounts?select=user_id,display_name,reseller_code&user_id=in.(" + resellerIds.map(encodeURIComponent).join(",") + ")")
          : [];
        const resellerMap = new Map(resellers.map((row: Record<string, unknown>) => [String(row.user_id), row]));
        data = requests.map((row: Record<string, unknown>) => ({ ...row, reseller: resellerMap.get(String(row.reseller_id)) ?? null }));
        break;
      }
      case "domain_request_update": {
        const id = safeId(input.id);
        const status = String(input.status ?? "");
        if (!["pending","quoted","awaiting_payment","in_progress","completed","rejected"].includes(status)) throw new Error("Invalid domain request status.");
        const price = input.quoted_price === "" || input.quoted_price == null ? null : Number(input.quoted_price);
        if (price !== null && (!Number.isFinite(price) || price < 0)) throw new Error("Enter a valid quote amount.");
        data = await db("domain_requests?id=eq." + id, "PATCH", {
          status,
          quoted_price: price,
          admin_note: String(input.admin_note ?? "").trim().slice(0, 1000) || null,
          registrar_reference: String(input.registrar_reference ?? "").trim().slice(0, 250) || null,
          updated_at: new Date().toISOString(),
        });
        break;
      }
      case "suppliers_load": {
        const [suppliers, submissions] = await Promise.all([
          db("supplier_profiles?select=id,user_id,business_name,contact_email,country_code,website,business_description,status,admin_note,created_at&order=created_at.desc&limit=300"),
          db("supplier_product_submissions?select=id,supplier_id,category_id,product_name,description,image_url,requested_wholesale_price,recommended_retail_price,currency,available_quantity,fulfilment_method,supplier_product_reference,compliance_notes,status,admin_note,product_id,created_at&order=created_at.desc&limit=500"),
        ]);
        data = { suppliers, submissions };
        break;
      }
      case "supplier_profile_update": {
        const id = safeId(input.id);
        const status = String(input.status ?? "");
        if (!["approved", "rejected", "suspended"].includes(status)) throw new Error("Invalid supplier status.");
        const current = await db("supplier_profiles?select=id,status&id=eq." + id);
        if (!current.length) throw new Error("Supplier application not found.");
        data = await db("supplier_profiles?id=eq." + id, "PATCH", {
          status,
          admin_note: String(input.admin_note ?? "").trim().slice(0, 1000) || null,
          updated_at: new Date().toISOString(),
        });
        break;
      }
      case "supplier_submission_update": {
        const id = safeId(input.id);
        const decision = String(input.decision ?? "");
        if (!["approved", "rejected", "needs_changes"].includes(decision)) throw new Error("Invalid product submission decision.");
        const rows = await db("supplier_product_submissions?select=*&id=eq." + id);
        if (!rows.length) throw new Error("Supplier product submission not found.");
        const submission = rows[0] as Record<string, unknown>;
        let productId = submission.product_id ? safeId(submission.product_id) : null;
        if (decision === "approved" && !productId) {
          const base = String(submission.product_name ?? "supplier-product").toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 48) || "supplier-product";
          const slug = base + "-" + id.slice(0, 6);
          const price = Number(submission.requested_wholesale_price);
          if (!Number.isFinite(price) || price < 0) throw new Error("Submission has an invalid wholesale price.");
          const created = await db("products", "POST", {
            name: String(submission.product_name),
            slug,
            description: submission.description ?? null,
            price,
            wholesale_price: price,
            recommended_retail_price: submission.recommended_retail_price == null ? null : Number(submission.recommended_retail_price),
            currency: String(submission.currency ?? "USD"),
            category_id: safeId(submission.category_id),
            image_url: submission.image_url ?? null,
            stock_quantity: submission.available_quantity == null ? null : Number(submission.available_quantity),
            slots_available: null,
            quality: "Standard",
            status: "draft",
          });
          productId = safeId(created[0]?.id);
        }
        data = await db("supplier_product_submissions?id=eq." + id, "PATCH", {
          status: decision,
          product_id: productId,
          admin_note: String(input.admin_note ?? "").trim().slice(0, 1000) || null,
          reviewed_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        });
        break;
      }
      case "sales_analytics": {
        const [orders, items] = await Promise.all([
          db("orders?select=id,status,payment_status,total_amount,currency,created_at&order=created_at.desc&limit=5000"),
          db("order_items?select=order_id,product_name,quantity,line_total&limit=10000"),
        ]);
        data = { orders, items };
        break;
      }
      case "orders_load": {
        const orders = await db("orders?select=id,order_number,status,payment_status,total_amount,currency,customer_name,customer_email,customer_phone,created_at,payment_method,payment_reference,receipt_path,inventory_consumed_at&order=created_at.desc&limit=100");
        const enriched = await Promise.all(orders.map(async (order: Record<string, unknown>) => {
          const items = await db("order_items?select=id,product_name,unit_price,quantity,line_total,product_id,sub_product_id&order_id=eq." + safeId(order.id));
          let receiptUrl: string | null = null;
          if (typeof order.receipt_path === "string" && order.receipt_path) {
            const signed = await fetch(DB_URL + "/storage/v1/object/sign/payment-receipts/" + String(order.receipt_path).split("/").map(encodeURIComponent).join("/"), {
              method: "POST", headers: { apikey: DB_KEY, Authorization: "Bearer " + DB_KEY, "Content-Type": "application/json" }, body: JSON.stringify({ expiresIn: 900 }),
            });
            if (signed.ok) {
              const signedData = await signed.json();
              receiptUrl = DB_URL + "/storage/v1" + (signedData.signedURL ?? signedData.signedUrl ?? "");
            }
          }
          return { ...order, items, receipt_url: receiptUrl };
        }));
        data = enriched;
        break;
      }
      case "order_update": {
        const id = safeId(input.id);
        const decision = String(input.decision ?? "");
        if (!["verified", "rejected"].includes(decision)) throw new Error("Choose verify or reject.");
        const current = await db("orders?select=id,payment_status,status&id=eq." + id);
        if (!current.length) throw new Error("Order not found.");
        if (current[0].payment_status === decision) throw new Error("This order already has that payment decision.");
        data = await db("orders?id=eq." + id, "PATCH", decision === "verified"
          ? { payment_status: "verified", status: "paid" }
          : { payment_status: "rejected", status: "cancelled" });
        break;
      }
      default:
        return reply({ error: "Unknown admin action." }, 400, origin);
    }
    return reply({ data }, 200, origin);
  } catch (error) {
    return reply({ error: error instanceof Error ? error.message : "Admin request failed." }, 400, origin);
  }
});