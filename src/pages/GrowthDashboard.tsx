import { useMemo, useState } from "react";

type Program = "seller" | "affiliate" | "partner" | "advertiser" | "logistics";
type Tab = { id: string; label: string; icon: string };
const programs: Record<Program, { title: string; subtitle: string; accent: string; icon: string; role: string; nav: Tab[]; metrics: { label: string; value: string; note: string; icon: string }[]; actions: { title: string; description: string; tab: string; icon: string }[]; activity: string; emptyTitle: string; emptyText: string }> = {
  seller: {
    title: "Seller Studio", subtitle: "Your store, products and customer orders in one place.", accent: "#a8e66b", icon: "▦", role: "SELLER WORKSPACE",
    nav: [{id:"overview",label:"Overview",icon:"⌂"},{id:"products",label:"My products",icon:"▦"},{id:"orders",label:"Orders",icon:"▤"},{id:"earnings",label:"Earnings",icon:"₦"},{id:"insights",label:"Store insights",icon:"⌁"}],
    metrics: [{label:"Active products",value:"—",note:"Connect your seller account",icon:"▦"},{label:"New orders",value:"—",note:"No order data connected",icon:"▤"},{label:"Store revenue",value:"—",note:"Shown after account setup",icon:"₦"},{label:"Store visits",value:"—",note:"Analytics coming with activation",icon:"◉"}],
    actions:[{title:"Add a product",description:"Create a listing for your digital product or service.",tab:"products",icon:"＋"},{title:"Manage orders",description:"Review new orders and keep customers updated.",tab:"orders",icon:"▤"},{title:"View earnings",description:"Track sales and payout information.",tab:"earnings",icon:"₦"}],
    activity:"Recent store activity",emptyTitle:"Your store activity will appear here",emptyText:"Once your seller application is approved and your account is connected, product, order and sales activity will appear in this workspace."
  },
  affiliate: {
    title: "Affiliate Hub", subtitle: "Track your referrals, conversions and commission performance.", accent: "#8bb7ff", icon: "↗", role: "AFFILIATE WORKSPACE",
    nav:[{id:"overview",label:"Overview",icon:"⌂"},{id:"links",label:"Referral links",icon:"↗"},{id:"referrals",label:"Referrals",icon:"♧"},{id:"commissions",label:"Commissions",icon:"₦"},{id:"payouts",label:"Payouts",icon:"⇧"}],
    metrics:[{label:"Link clicks",value:"—",note:"Tracking activates after approval",icon:"↗"},{label:"Successful referrals",value:"—",note:"No referral data connected",icon:"♧"},{label:"Commission earned",value:"—",note:"Shown after account setup",icon:"₦"},{label:"Conversion rate",value:"—",note:"Calculated from tracked referrals",icon:"％"}],
    actions:[{title:"Create a referral link",description:"Generate trackable links for products and offers.",tab:"links",icon:"↗"},{title:"View referrals",description:"See customers who came through your links.",tab:"referrals",icon:"♧"},{title:"Check commissions",description:"Review earned and pending commissions.",tab:"commissions",icon:"₦"}],
    activity:"Referral activity",emptyTitle:"Your referral activity will appear here",emptyText:"After approval and account linking, your clicks, conversions and commission records will be displayed here."
  },
  partner: {
    title:"Partner Centre",subtitle:"Manage your PlugMarket collaborations and business opportunities.",accent:"#c3a2ff",icon:"◇",role:"PARTNER WORKSPACE",
    nav:[{id:"overview",label:"Overview",icon:"⌂"},{id:"opportunities",label:"Opportunities",icon:"◇"},{id:"projects",label:"My collaborations",icon:"▤"},{id:"leads",label:"Business leads",icon:"♧"},{id:"resources",label:"Resources",icon:"▣"}],
    metrics:[{label:"Active collaborations",value:"—",note:"No partner account connected",icon:"◇"},{label:"Open opportunities",value:"—",note:"Available after approval",icon:"▤"},{label:"Business leads",value:"—",note:"No lead data connected",icon:"♧"},{label:"Partner earnings",value:"—",note:"Shown when enabled",icon:"₦"}],
    actions:[{title:"Explore opportunities",description:"Find collaboration opportunities with PlugMarket.",tab:"opportunities",icon:"◇"},{title:"Manage collaborations",description:"Keep track of ongoing partnership projects.",tab:"projects",icon:"▤"},{title:"View business leads",description:"Review leads shared with your partner account.",tab:"leads",icon:"♧"}],
    activity:"Partnership activity",emptyTitle:"Your collaborations will appear here",emptyText:"Approved partners will see opportunities, assigned leads and collaboration updates in this workspace."
  },
  advertiser:{
    title:"Campaign Manager",subtitle:"Plan, launch and measure campaigns for your brand.",accent:"#ffbd76",icon:"◉",role:"ADVERTISER WORKSPACE",
    nav:[{id:"overview",label:"Overview",icon:"⌂"},{id:"campaigns",label:"Campaigns",icon:"◉"},{id:"audience",label:"Audience",icon:"♧"},{id:"analytics",label:"Analytics",icon:"⌁"},{id:"billing",label:"Billing",icon:"₦"}],
    metrics:[{label:"Live campaigns",value:"—",note:"No advertiser account connected",icon:"◉"},{label:"Impressions",value:"—",note:"Campaign tracking not active",icon:"◎"},{label:"Clicks",value:"—",note:"No campaign data connected",icon:"↗"},{label:"Ad spend",value:"—",note:"Billing setup required",icon:"₦"}],
    actions:[{title:"Create a campaign",description:"Prepare a promotion for your product or brand.",tab:"campaigns",icon:"＋"},{title:"Understand your audience",description:"Review campaign audience information.",tab:"audience",icon:"♧"},{title:"View campaign analytics",description:"Measure reach and campaign engagement.",tab:"analytics",icon:"⌁"}],
    activity:"Campaign performance",emptyTitle:"Your campaign reports will appear here",emptyText:"Once your advertiser account is approved and campaigns are connected, performance and billing information will be available here."
  },
  logistics:{
    title:"Delivery Desk",subtitle:"Manage delivery jobs, service coverage and fulfilment performance.",accent:"#75d8d0",icon:"⌁",role:"LOGISTICS WORKSPACE",
    nav:[{id:"overview",label:"Overview",icon:"⌂"},{id:"jobs",label:"Delivery jobs",icon:"▣"},{id:"deliveries",label:"My deliveries",icon:"⌁"},{id:"coverage",label:"Service areas",icon:"⌖"},{id:"earnings",label:"Earnings",icon:"₦"}],
    metrics:[{label:"Available jobs",value:"—",note:"No logistics account connected",icon:"▣"},{label:"Active deliveries",value:"—",note:"No delivery data connected",icon:"⌁"},{label:"Completed deliveries",value:"—",note:"Shown after activation",icon:"✓"},{label:"Delivery earnings",value:"—",note:"Shown after account setup",icon:"₦"}],
    actions:[{title:"Browse delivery jobs",description:"Find available fulfilment and delivery requests.",tab:"jobs",icon:"▣"},{title:"Track deliveries",description:"Review the status of assigned deliveries.",tab:"deliveries",icon:"⌁"},{title:"Set service areas",description:"Manage the locations you can serve.",tab:"coverage",icon:"⌖"}],
    activity:"Delivery activity",emptyTitle:"Your delivery jobs will appear here",emptyText:"After approval and account linking, assigned delivery jobs, fulfilment progress and earnings will appear here."
  }
};
const tabDescriptions: Record<string,string> = {overview:"A clear snapshot of your program workspace.",products:"Create, organise and manage your product listings.",orders:"Review customer orders and fulfilment status.",earnings:"Review your earnings and payout information.",insights:"Understand how your store is performing.",links:"Create and manage trackable referral links.",referrals:"Follow the customers referred through your links.",commissions:"Review pending and approved referral commissions.",payouts:"Manage payout preferences and payout history.",opportunities:"Discover ways to collaborate with PlugMarket.",projects:"Keep your active partner projects organised.",leads:"Review business leads shared with your partnership.",resources:"Access partner guides and useful materials.",campaigns:"Prepare and manage your advertising campaigns.",audience:"Understand who your campaigns are reaching.",analytics:"Review campaign reach, engagement and results.",billing:"Manage campaign billing and advertising spend.",jobs:"Browse available delivery and fulfilment requests.",deliveries:"Track delivery jobs assigned to your account.",coverage:"Set the locations and delivery services you cover."};
export default function GrowthDashboard({ program }: { program: Program }) {
  const config=programs[program];
  const [active,setActive]=useState("overview");
  const currentTab=useMemo(()=>config.nav.find(item=>item.id===active)??config.nav[0],[active,config.nav]);
  return <main className="growth-workspace" style={{"--growth-accent":config.accent} as React.CSSProperties}>
    <header className="gw-topbar"><a className="gw-brand" href="/"><span className="gw-brand-mark">P</span><span>plug<strong>market</strong><small>GROW WITH US</small></span></a><a className="gw-back" href="/">← Back to marketplace</a></header>
    <div className="gw-layout">
      <aside className="gw-sidebar"><div className="gw-program-mark">{config.icon}</div><span className="gw-eyebrow">{config.role}</span><h2>{config.title}</h2><p>{config.subtitle}</p><nav>{config.nav.map(item=><button key={item.id} className={active===item.id?"active":""} onClick={()=>setActive(item.id)}><span>{item.icon}</span>{item.label}</button>)}</nav><div className="gw-sidebar-foot"><span className="gw-status-dot"/> Program application workspace</div></aside>
      <section className="gw-main">
        <div className="gw-page-head"><div><span className="gw-eyebrow">{config.role} / {currentTab.label.toUpperCase()}</span><h1>{active==="overview"?"Welcome to your "+config.title:currentTab.label}</h1><p>{tabDescriptions[active]??config.subtitle}</p></div><span className="gw-preview-pill">DASHBOARD PREVIEW</span></div>
        <div className="gw-access-note"><span>⌑</span><div><strong>Program access is not active yet</strong><p>This is your dedicated {config.title} layout. Live records and management tools unlock after your application is approved and your account is securely linked.</p></div></div>
        {active==="overview"?<>
          <div className="gw-metrics">{config.metrics.map(metric=><article className="gw-metric" key={metric.label}><span className="gw-metric-icon">{metric.icon}</span><small>{metric.label}</small><strong>{metric.value}</strong><p>{metric.note}</p></article>)}</div>
          <div className="gw-section-heading"><div><span className="gw-eyebrow">QUICK ACCESS</span><h2>What would you like to do?</h2></div></div>
          <div className="gw-action-grid">{config.actions.map(action=><button key={action.tab} className="gw-action" onClick={()=>setActive(action.tab)}><span>{action.icon}</span><strong>{action.title}</strong><small>{action.description}</small><em>Open section ↗</em></button>)}</div>
          <section className="gw-activity"><div className="gw-section-heading"><div><span className="gw-eyebrow">WORKSPACE UPDATES</span><h2>{config.activity}</h2></div></div><div className="gw-empty"><span>{config.icon}</span><strong>{config.emptyTitle}</strong><p>{config.emptyText}</p></div></section>
        </>:<section className="gw-activity gw-tab-panel"><div className="gw-section-heading"><div><span className="gw-eyebrow">{config.role}</span><h2>{currentTab.label}</h2></div></div><div className="gw-empty"><span>{currentTab.icon}</span><strong>{config.emptyTitle}</strong><p>{config.emptyText}</p><button onClick={()=>setActive("overview")}>Back to overview</button></div></section>}
      </section>
    </div>
  </main>;
}
