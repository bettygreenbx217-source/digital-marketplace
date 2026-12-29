import {
  siFacebook, siGmail, siInstagram, siLinkedin, siMicrosoftoutlook,
  siPinterest, siSnapchat, siTiktok, siYoutube, siX,
} from "simple-icons/icons";

type Props = { category?: string | null; productName?: string | null; size?: number };
type Brand = { match: RegExp; icon: { path: string; hex: string }; label: string };

const brands: Brand[] = [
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

const generic: Array<{ match: RegExp; mark: string; color: string; label: string }> = [
  { match: /business email/, mark: "@", color: "#2878D0", label: "Business Email" },
  { match: /business leads|sales leads/, mark: "↗", color: "#15966A", label: "Business Leads" },
  { match: /business tools/, mark: "⚙", color: "#7C3AED", label: "Business Tools" },
  { match: /design assets/, mark: "✦", color: "#DB2777", label: "Design Assets" },
  { match: /digital templates/, mark: "▤", color: "#D97706", label: "Digital Templates" },
  { match: /gift cards/, mark: "GIFT", color: "#A21CAF", label: "Gift Cards" },
  { match: /real estate/, mark: "⌂", color: "#15803D", label: "Real Estate Leads" },
  { match: /recruitment/, mark: "♙", color: "#0284C7", label: "Recruitment Leads" },
  { match: /international social media/, mark: "◎", color: "#0EA5E9", label: "International Social Media" },
  { match: /subscriptions/, mark: "▶", color: "#E11D48", label: "Subscriptions" },
];

export default function CategoryIcon({ category, productName, size = 44 }: Props) {
  const text = `${category ?? ""} ${productName ?? ""}`.toLowerCase();
  const brand = brands.find((item) => item.match.test(text));
  const fallback = generic.find((item) => item.match.test(text));
  return (
    <span
      title={brand?.label ?? fallback?.label ?? category ?? "Digital product"}
      aria-label={brand?.label ?? fallback?.label ?? category ?? "Digital product"}
      style={{
        width: size, height: size, flex: `0 0 ${size}px`, borderRadius: Math.max(7, size * .23),
        display: "inline-grid", placeItems: "center", overflow: "hidden",
        background: brand ? `#${brand.icon.hex}` : fallback?.color ?? "#64748b",
        color: "#fff", fontFamily: "Arial, Helvetica, sans-serif",
        fontSize: fallback?.mark && fallback.mark.length > 2 ? size * .19 : size * .55,
        fontWeight: 800, lineHeight: 1, boxShadow: "inset 0 0 0 1px #ffffff22",
      }}
    >
      {brand
        ? <svg viewBox="0 0 24 24" width={size * .62} height={size * .62} role="img" aria-hidden="true"><path fill="currentColor" d={brand.icon.path} /></svg>
        : fallback?.mark ?? "◇"}
    </span>
  );
}
