import { createHmac, timingSafeEqual } from "node:crypto";

type Req = { method?: string; body?: { password?: unknown }; headers?: { cookie?: string } };
type Res = {
  setHeader: (name: string, value: string) => void;
  status: (code: number) => Res;
  json: (body: unknown) => void;
};

const COOKIE = "pm_admin_session";
const SESSION_MS = 12 * 60 * 60 * 1000;

function signature(expires: string, secret: string) {
  return createHmac("sha256", secret).update("plugmarket-admin:" + expires).digest("hex");
}

function validSession(cookieHeader: string | undefined, secret: string) {
  const cookie = (cookieHeader || "").split(";").map(part => part.trim()).find(part => part.startsWith(COOKIE + "="));
  if (!cookie) return false;
  const value = decodeURIComponent(cookie.slice(COOKIE.length + 1));
  const [expires, supplied] = value.split(".");
  const expiry = Number(expires);
  if (!Number.isSafeInteger(expiry) || expiry <= Date.now() || expiry > Date.now() + SESSION_MS + 60_000 || !supplied) return false;
  const expected = Buffer.from(signature(expires, secret));
  const actual = Buffer.from(supplied);
  return expected.length === actual.length && timingSafeEqual(expected, actual);
}

export default function handler(req: Req, res: Res) {
  res.setHeader("Cache-Control", "no-store");
  const secret = process.env.PLUGMARKET_ADMIN_PASSWORD;
  if (req.method === "GET") return res.status(secret && validSession(req.headers?.cookie, secret) ? 200 : 401).json({ ok: !!secret && validSession(req.headers?.cookie, secret) });
  if (req.method === "DELETE") {
    res.setHeader("Set-Cookie", COOKIE + "=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0");
    return res.status(200).json({ ok: true });
  }
  if (req.method !== "POST") return res.status(405).json({ ok: false });
  const supplied = typeof req.body?.password === "string" ? req.body.password : "";
  if (!secret || !supplied) return res.status(401).json({ ok: false });
  const a = Buffer.from(secret);
  const b = Buffer.from(supplied);
  const valid = a.length === b.length && timingSafeEqual(a, b);
  if (!valid) return res.status(401).json({ ok: false });
  const expires = String(Date.now() + SESSION_MS);
  const value = expires + "." + signature(expires, secret);
  res.setHeader("Set-Cookie", COOKIE + "=" + encodeURIComponent(value) + "; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=43200");
  return res.status(200).json({ ok: true });
}
