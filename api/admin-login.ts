import { timingSafeEqual } from "node:crypto";

type Req = { method?: string; body?: { password?: unknown } };
type Res = {
  setHeader: (name: string, value: string) => void;
  status: (code: number) => Res;
  json: (body: unknown) => void;
};

export default function handler(req: Req, res: Res) {
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "POST") return res.status(405).json({ ok: false });
  const expected = process.env.PLUGMARKET_ADMIN_PASSWORD;
  const supplied = typeof req.body?.password === "string" ? req.body.password : "";
  if (!expected || !supplied) return res.status(401).json({ ok: false });
  const a = Buffer.from(expected);
  const b = Buffer.from(supplied);
  const valid = a.length === b.length && timingSafeEqual(a, b);
  return res.status(valid ? 200 : 401).json({ ok: valid });
}
