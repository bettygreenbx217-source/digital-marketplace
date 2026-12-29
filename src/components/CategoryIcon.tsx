import React from "react";

type Props = { category?: string | null; productName?: string | null; size?: number };

const brands: Array<{ match: RegExp; slug: string; color: string; label: string }> = [
  { match: /facebook/, slug: "facebook", color: "0866FF", label: "Facebook" },
  { match: /instagram/, slug: "instagram", color: "E4405F", label: "Instagram" },
  { match: /gmail|bulk email|email services/, slug: "gmail", color: "EA4335", label: "Gmail" },
  { match: /outlook|business email/, slug: "microsoftoutlook", color: "0078D4", label: "Outlook" },
  { match: /linkedin/, slug: "linkedin", color: "0A66C2", label: "LinkedIn" },
  { match: /pinterest/, slug: "pinterest", color: "BD081C", label: "Pinterest" },
  { match: /snapchat/, slug: "snapchat", color: "FFFC00", label: "Snapchat" },
  { match: /tiktok/, slug: "tiktok", color: "FFFFFF", label: "TikTok" },
  { match: /youtube/, slug: "youtube", color: "FF0033", label: "YouTube" },
  { match: /(^|\\s)x(\\s|$)|x services/, slug: "x", color: "FFFFFF", label: "X" },
];

const genericIcons: Array<{ match: RegExp; icon: string; label: string }> = [
  { match: /real estate/, icon: "building-2", label: "Real estate" },
  { match: /recruitment/, icon: "users", label: "Recruitment" },
  { match: /sales leads|business leads/, icon: "chart-no-axes-combined", label: "Business leads" },
  { match: /business tools/, icon: "briefcase-business", label: "Business tools" },
  { match: /design assets/, icon: "palette", label: "Design assets" },
  { match: /digital templates/, icon: "files", label: "Digital templates" },
  { match: /gift cards/, icon: "gift", label: "Gift cards" },
  { match: /subscriptions/, icon: "play-circle", label: "Subscriptions" },
  { match: /international social media/, icon: "globe", label: "Social media" },
];

export default function CategoryIcon({ category, productName, size = 44 }: Props) {
  const text = `${category ?? ""} ${productName ?? ""}`.toLowerCase();
  const brand = brands.find((item) => item.match.test(text));
  const generic = genericIcons.find((item) => item.match.test(text));
  const style: React.CSSProperties = {
    width: size, height: size, flex: `0 0 ${size}px`, borderRadius: Math.max(9, size * 0.23),
    display: "grid", placeItems: "center", overflow: "hidden",
    background: brand ? "#182333" : "#202d3e", border: "1px solid rgba(255,255,255,.09)",
  };
  if (brand) return <span style={style}><img src={`https://cdn.simpleicons.org/${brand.slug}/${brand.color}`} alt={brand.label + " logo"} loading="lazy" style={{ width: size * .62, height: size * .62, objectFit: "contain" }} /></span>;
  const icon = generic?.icon ?? "shapes";
  return <span style={style} aria-label={(generic?.label ?? category ?? "Product") + " icon"} role="img"><img src={`https://api.iconify.design/lucide/${icon}.svg?color=%23b7f36b`} alt="" loading="lazy" style={{ width: size * .58, height: size * .58 }} /></span>;
}
