import { list } from "@vercel/blob";

export default async function handler(req: any, res: any) {
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "GET" && req.method !== "HEAD") return res.status(405).json({ error: "Method not allowed" });
  try {
    const result = await list({ prefix: "plugmarket/promo.mp4", limit: 10 });
    const video = result.blobs.find(blob => blob.pathname === "plugmarket/promo.mp4");
    if (!video) return res.status(404).json({ error: "The PlugMarket promotional video has not been uploaded yet." });
    res.setHeader("Location", video.url);
    return res.status(307).end();
  } catch {
    return res.status(503).json({ error: "Promotional video is temporarily unavailable." });
  }
}
