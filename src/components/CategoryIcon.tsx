type Props = { category?: string | null; productName?: string | null; size?: number };

const logos: Array<{ match: RegExp; mark: string; color: string; label: string }> = [
  { match: /facebook/, mark: "f", color: "#1877F2", label: "Facebook" },
  { match: /instagram/, mark: "◎", color: "#C13584", label: "Instagram" },
  { match: /gmail|email services|bulk email/, mark: "M", color: "#EA4335", label: "Gmail" },
  { match: /outlook/, mark: "O", color: "#0078D4", label: "Outlook" },
  { match: /linkedin/, mark: "in", color: "#0A66C2", label: "LinkedIn" },
  { match: /pinterest/, mark: "P", color: "#BD081C", label: "Pinterest" },
  { match: /snapchat/, mark: "👻", color: "#FACC15", label: "Snapchat" },
  { match: /tiktok/, mark: "♪", color: "#111827", label: "TikTok" },
  { match: /youtube/, mark: "▶", color: "#FF0033", label: "YouTube" },
  { match: /(^|\s)x(\s|$)|x services/, mark: "X", color: "#111827", label: "X" },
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
  const logo = logos.find((item) => item.match.test(text));
  const markSize = logo?.mark.length && logo.mark.length > 2 ? size * .19 : size * .55;
  return (
    <span
      title={logo?.label ?? category ?? "Digital product"}
      aria-label={logo?.label ?? category ?? "Digital product"}
      style={{
        width: size, height: size, flex: `0 0 ${size}px`, borderRadius: Math.max(7, size * .23),
        display: "inline-grid", placeItems: "center", overflow: "hidden",
        background: logo?.color ?? "#64748b", color: logo?.color === "#FACC15" ? "#111827" : "#fff",
        fontFamily: "Arial, Helvetica, sans-serif", fontSize: markSize, fontWeight: 800,
        lineHeight: 1, letterSpacing: logo?.mark === "f" ? "-2px" : 0,
        boxShadow: "inset 0 0 0 1px #ffffff22",
      }}
    >{logo?.mark ?? "◇"}</span>
  );
}
