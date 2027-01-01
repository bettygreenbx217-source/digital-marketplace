import { createHmac, timingSafeEqual } from "node:crypto";
import { handleUpload } from "@vercel/blob/client";

const COOKIE = "pm_admin_session";
const SESSION_MS = 12 * 60 * 60 * 1000;

function hasValidAdminSession(cookieHeader: string | undefined) {
  const secret = process.env.PLUGMARKET_ADMIN_PASSWORD;
  if (!secret) return false;
  const cookie = (cookieHeader || "").split(";").map(part => part.trim()).find(part => part.startsWith(COOKIE + "="));
  if (!cookie) return false;
  let value = "";
  try { value = decodeURIComponent(cookie.slice(COOKIE.length + 1)); } catch { return false; }
  const [expires, supplied] = value.split(".");
  const expiry = Number(expires);
  if (!Number.isSafeInteger(expiry) || expiry <= Date.now() || expiry > Date.now() + SESSION_MS + 60_000 || !supplied) return false;
  const expected = Buffer.from(createHmac("sha256", secret).update("plugmarket-admin:" + expires).digest("hex"));
  const actual = Buffer.from(supplied);
  return expected.length === actual.length && timingSafeEqual(expected, actual);
}

export default async function handler(req: any, res: any) {
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });
  if (!hasValidAdminSession(req.headers?.cookie)) return res.status(401).json({ error: "Admin sign-in required" });
  try {
    const result = await handleUpload({
      request: req,
      body: req.body,
      onBeforeGenerateToken: async (pathname: string) => {
        if (pathname !== "plugmarket/promo.mp4") throw new Error("Only the PlugMarket promo video can be uploaded here.");
        if (!hasValidAdminSession(req.headers?.cookie)) throw new Error("Admin session expired. Sign in again.");
        return {
          allowedContentTypes: ["video/mp4"],
          maximumSizeInBytes: 250 * 1024 * 1024,
          addRandomSuffix: false,
          allowOverwrite: true,
        };
      },
    });
    return res.status(200).json(result);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Video upload failed.";
    return res.status(400).json({ error: message });
  }
}
