import {
  siFacebook, siInstagram, siGmail, siMicrosoftoutlook, siLinkedin,
  siPinterest, siSnapchat, siTiktok, siYoutube, siX,
} from "simple-icons/icons";

type Props = { category?: string | null; productName?: string | null; size?: number };

const brandRules = [
  { match: /facebook/, icon: siFacebook, label: "Facebook" },
  { match: /instagram/, icon: siInstagram, label: "Instagram" },
  { match: /gmail|email services|bulk email/, icon: siGmail, label: "Gmail" },
  { match: /outlook/, icon: siMicrosoftoutlook, label: "Outlook" },
  { match: /linkedin/, icon: siLinkedin, label: "LinkedIn" },
  { match: /pinterest/, icon: siPinterest, label: "Pinterest" },
  { match: /snapchat/, icon: siSnapchat, label: "Snapchat" },
  { match: /tiktok/, icon: siTiktok, label: "TikTok" },
  { match: /youtube/, icon: siYoutube, label: "YouTube" },
  { match: /(^|\\s)x(\\s|$)|x services/, icon: siX, label: "X" },
];

const categoryStyles: Array<{ match: RegExp; symbol: string; color: string; label: string }> = [
  { match: /business email/, symbol: "✉", color: "#2878D0", label: "Business Email" },
  { match: /business leads|sales leads/, symbol: "↗", color: "#19A66A", label: "Business Leads" },
  { match: /business tools/, symbol: "▦", color: "#8B5CF6", label: "Business Tools" },
  { match: /design assets/, symbol: "✦", color: "#EC4899", label: "Design Assets" },
  { match: /digital templates/, symbol: "▤", color: "#F59E0B", label: "Digital Templates" },
  { match: /gift cards/, symbol: "🎁", color: "#E879F9", label: "Gift Cards" },
  { match: /real estate/, symbol: "⌂", color: "#16A34A", label: "Real Estate Leads" },
  { match: /recruitment/, symbol: "♙", color: "#0EA5E9", label: "Recruitment Leads" },
  { match: /subscriptions/, symbol: "▶", color: "#EF4444", label: "Subscriptions" },
  { match: /international social media/, symbol: "◎", color: "#0EA5E9", label: "International Social Media" },
];

export default function CategoryIcon({ category, productName, size = 44 }: Props) {
  const text = `${category ?? ""} ${productName ?? ""}`.toLowerCase();
  const brand = brandRules.find((rule) => rule.match.test(text));
  const categoryStyle = categoryStyles.find((rule) => rule.match.test(text));
  const frame: React.CSSProperties = {
    width: size, height: size, flex: `0 0 ${size}px`, borderRadius: Math.max(9, size * .23),
    display: "grid", placeItems: "center", overflow: "hidden",
    background: "#fff", border: "1px solid rgba(15,23,42,.08)",
  };
  if (brand) {
    return <span style={frame} title={brand.label} aria-label={brand.label}>
      <svg viewBox="0 0 24 24" width={size * .64} height={size * .64} role="img" aria-label={brand.label}>
        <path fill={`#${brand.icon.hex}`} d={brand.icon.path} />
      </svg>
    </span>;
  }
  const color = categoryStyle?.color ?? "#64748b";
  return <span style={{ ...frame, background: color, color: "#fff", fontSize: size * .58, fontWeight: 800 }} title={categoryStyle?.label ?? category ?? "Digital product"} aria-label={categoryStyle?.label ?? category ?? "Digital product"}>
    {categoryStyle?.symbol ?? "◇"}
  </span>;
}
