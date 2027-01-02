import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });


async function telegramUserId(initData: string): Promise<number> {
 const token=Deno.env.get("TELEGRAM_BOT_TOKEN")??"";
 if(!token||!initData) throw new Error("Open PlugMarket from the Telegram bot to place an order.");
 const params=new URLSearchParams(initData); const supplied=params.get("hash")||""; params.delete("hash");
 const check=[...params.entries()].sort(([a],[b])=>a.localeCompare(b)).map(([k,v])=>k+"="+v).join("\n");
 const key=await crypto.subtle.importKey("raw",new TextEncoder().encode("WebAppData"),{name:"HMAC",hash:"SHA-256"},false,["sign"]);
 const secret=new Uint8Array(await crypto.subtle.sign("HMAC",key,new TextEncoder().encode(token)));
 const dataKey=await crypto.subtle.importKey("raw",secret,{name:"HMAC",hash:"SHA-256"},false,["sign"]);
 const actual=[...new Uint8Array(await crypto.subtle.sign("HMAC",dataKey,new TextEncoder().encode(check)))].map(v=>v.toString(16).padStart(2,"0")).join("");
 let diff=actual.length^supplied.length;
 for(let i=0;i<Math.max(actual.length,supplied.length);i++) diff|=(actual.charCodeAt(i)||0)^(supplied.charCodeAt(i)||0);
 if(!supplied||diff!==0) throw new Error("Telegram verification failed. Reopen PlugMarket from the bot.");
 const authDate=Number(params.get("auth_date")||0);
 if(!authDate||Math.abs(Date.now()/1000-authDate)>86400) throw new Error("Telegram session expired. Reopen PlugMarket from the bot.");
 const user=JSON.parse(params.get("user")||"{}"); if(!user?.id) throw new Error("Telegram account ID is missing.");
 return Number(user.id);
}
Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  try {
    const url = Deno.env.get("SUPABASE_URL") ?? "https://khqecvuauvsrqvmebsae.supabase.co";
    const key = Deno.env.get("PLUGMARKET_SERVICE_ROLE_KEY");
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
    if (!key) return json({ error: "Order service is not configured." }, 500);
    const admin = createClient(url, key, { auth: { persistSession: false } });

    let authenticatedUserId: string | null = null;
    const authorization = req.headers.get("Authorization") || "";
    const accessToken = authorization.match(/^Bearer\s+(.+)$/i)?.[1];
    if (accessToken && anonKey) {
      const authClient = createClient(url, anonKey, { auth: { persistSession: false, autoRefreshToken: false } });
      const { data: userData, error: userError } = await authClient.auth.getUser(accessToken);
      if (!userError && userData.user) authenticatedUserId = userData.user.id;
    }

    const body = await req.json();
    const { product_id, sub_product_id, customer_name, customer_email, customer_phone, payment_method, payment_reference, receipt_name, receipt_type, receipt_base64, telegram_init_data, reseller_id } = body ?? {};
    const telegram_user_id = await telegramUserId(String(telegram_init_data ?? ""));
    const selectedMethod = payment_method === "usdt_bep20" ? "usdt_bep20" : "manual_bank_transfer";
    if (!product_id || !customer_name?.trim() || !customer_phone?.trim() || !receipt_base64 || !receipt_name || !receipt_type) {
      return json({ error: "Complete your contact details and upload your payment receipt." }, 400);
    }
    if (![ "image/jpeg", "image/png", "image/webp", "application/pdf" ].includes(receipt_type)) {
      return json({ error: "Receipt must be a JPG, PNG, WEBP or PDF file." }, 400);
    }
    const cleanBase64 = String(receipt_base64).replace(/^data:[^;]+;base64,/, "");
    const binary = Uint8Array.from(atob(cleanBase64), (c) => c.charCodeAt(0));
    if (!binary.length || binary.length > 5 * 1024 * 1024) return json({ error: "Receipt must be smaller than 5 MB." }, 400);

    const { data: product, error: productError } = await admin.from("products")
      .select("id,name,price,recommended_retail_price,stock_quantity,slots_available,status").eq("id", product_id).single();
    if (productError || !product || product.status !== "active") return json({ error: "This product is not available." }, 404);

    if (!reseller_id) return json({ error: "Customers must place orders through an approved reseller storefront." }, 400);
    const { data: reseller, error: resellerError } = await admin.from("reseller_accounts")
      .select("user_id,status").eq("user_id", reseller_id).eq("status", "approved").maybeSingle();
    if (resellerError || !reseller) return json({ error: "This reseller account is not approved." }, 403);
    const { data: store, error: storeError } = await admin.from("reseller_stores")
      .select("reseller_id,is_published").eq("reseller_id", reseller_id).eq("is_published", true).maybeSingle();
    if (storeError || !store) return json({ error: "This reseller storefront is not available." }, 404);
    const { data: resellerStock, error: resellerStockError } = await admin.from("reseller_inventory")
      .select("reseller_id,product_id,quantity,retail_price").eq("reseller_id", reseller_id).eq("product_id", product.id).maybeSingle();
    if (resellerStockError || !resellerStock || Number(resellerStock.quantity) < 1) return json({ error: "This reseller is out of stock for this product." }, 409);
    if (sub_product_id) return json({ error: "This service option is not yet enabled for reseller storefront checkout." }, 400);

    let selectedName = product.name;
    let selectedPrice = Number(resellerStock.retail_price ?? product.recommended_retail_price ?? product.price);
    let selectedServiceId: string | null = null;
    if (sub_product_id) {
      const { data: service, error: serviceError } = await admin.from("sub_products")
        .select("id,product_id,name,price,stock_quantity,available_slots,status")
        .eq("id", sub_product_id).eq("product_id", product.id).single();
      if (serviceError || !service || service.status !== "active") return json({ error: "This service is not available." }, 404);
      if ((service.stock_quantity !== null && service.stock_quantity < 1) || (service.available_slots !== null && service.available_slots < 1)) {
        return json({ error: "This service is currently out of stock or has no available slots." }, 409);
      }
      selectedName = service.name;
      selectedPrice = Number(service.price);
      selectedServiceId = service.id;
    }

    const orderPayload = {
      user_id: authenticatedUserId,
      reseller_id: reseller_id || null,
      telegram_user_id,
      status: "pending",
      payment_status: "pending",
      payment_method: selectedMethod,
      payment_reference: String(payment_reference ?? "").trim() || null,
      total_amount: selectedPrice,
      currency: "NGN",
      customer_name: String(customer_name).trim().slice(0, 120),
      customer_email: String(customer_email ?? "").trim().slice(0, 200) || null,
      customer_phone: String(customer_phone).trim().slice(0, 40),
    };
    const { data: order, error: orderError } = await admin.from("orders").insert(orderPayload).select("id,order_number,total_amount").single();
    if (orderError || !order) throw orderError ?? new Error("Could not create order.");

    const ext = receipt_type === "application/pdf" ? "pdf" : receipt_type.split("/")[1];
    const path = `${order.id}/receipt.${ext}`;
    const { error: uploadError } = await admin.storage.from("payment-receipts").upload(path, binary, {
      contentType: receipt_type, upsert: false,
    });
    if (uploadError) {
      await admin.from("orders").delete().eq("id", order.id);
      throw uploadError;
    }

    const { error: itemError } = await admin.from("order_items").insert({
      order_id: order.id, product_id: product.id, sub_product_id: selectedServiceId,
      product_name: selectedName, unit_price: selectedPrice, quantity: 1,
    });
    if (itemError) {
      await admin.storage.from("payment-receipts").remove([path]);
      await admin.from("orders").delete().eq("id", order.id);
      throw itemError;
    }
    const { error: receiptUpdateError } = await admin.from("orders").update({ receipt_path: path }).eq("id", order.id);
    if (receiptUpdateError) throw receiptUpdateError;

    return json({ success: true, order_number: order.order_number, total_amount: order.total_amount, message: "Order submitted. Your payment is awaiting manual verification." });
  } catch (error) {
    console.error("submit-order error", error);
    return json({ error: "We couldn't submit your order. Please try again or contact support." }, 500);
  }
});