import {
  siFacebook,
  siInstagram,
  siGmail,
  siPinterest,
  siSnapchat,
  siTiktok,
  siYoutube,
  siX,
} from "simple-icons/icons";

type Props = { category?: string | null; productName?: string | null; size?: number };
type Brand = {
  match: RegExp;
  icon?: { path: string };
  hex: string;
  label: string;
  foreground?: string;
};

const brands: Brand[] = [
  { match: /facebook/, icon: siFacebook, hex: "1877F2", label: "Facebook" },
  { match: /instagram/, icon: siInstagram, hex: "E4405F", label: "Instagram" },
  { match: /gmail|email services|bulk email/, icon: siGmail, hex: "EA4335", label: "Gmail" },
  { match: /outlook/, hex: "0078D4", label: "Outlook" },
  { match: /linkedin/, hex: "0A66C2", label: "LinkedIn" },
  { match: /pinterest/, icon: siPinterest, hex: "BD081C", label: "Pinterest" },
  { match: /snapchat/, icon: siSnapchat, hex: "FFFC00", label: "Snapchat", foreground: "#111827" },
  { match: /tiktok/, icon: siTiktok, hex: "111111", label: "TikTok" },
  { match: /youtube/, icon: siYoutube, hex: "FF0033", label: "YouTube" },
  { match: /(^|\\s)x(\\s|$)|x services/, icon: siX, hex: "111111", label: "X" },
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
        width: size,
        height: size,
        flex: `0 0 ${size}px`,
        borderRadius: Math.max(7, size * 0.23),
        display: "inline-grid",
        placeItems: "center",
        overflow: "hidden",
        background: brand ? `#${brand.hex}` : fallback?.color ?? "#64748b",
        color: brand?.foreground ?? "#fff",
        fontFamily: "Arial, Helvetica, sans-serif",
        fontSize: fallback?.mark && fallback.mark.length > 2 ? size * 0.19 : size * 0.55,
        fontWeight: 800,
        lineHeight: 1,
        boxShadow: "inset 0 0 0 1px #ffffff22",
      }}
    >
      {brand?.label === "LinkedIn" ? (
        <span style={{ fontSize: size * 0.48, fontWeight: 900, letterSpacing: "-0.06em" }}>in</span>
      ) : brand?.label === "Outlook" ? (
        <svg viewBox="0 0 24 24" width={size * 0.68} height={size * 0.68} role="img" aria-label="Outlook" style={{ display: "block" }}>
          <path fill="#fff" d="M3 6.5 12 2l9 4.5v11L12 22l-9-4.5z" opacity=".95" />
          <path fill="#0078D4" d="M12 2v20l9-4.5v-11z" />
          <path fill="#fff" d="M5 8h10v8H5z" />
          <path fill="#0078D4" d="m5 8 5 4 5-4" fillOpacity="0" stroke="#0078D4" strokeWidth="1.2" />
        </svg>
      ) : brand?.icon ? (
        <svg
          viewBox="0 0 24 24"
          width={size * 0.62}
          height={size * 0.62}
          role="img"
          aria-label={brand.label}
          focusable="false"
          style={{ display: "block", fill: brand.foreground ?? "#fff" }}
        >
          <path d={brand.icon.path} />
        </svg>
      ) : fallback?.mark ?? "◇"}
    </span>
  );
}
