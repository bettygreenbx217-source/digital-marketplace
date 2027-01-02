import { useEffect, useState } from "react";

const categories = [
  { icon: "◎", name: "Social Media Accounts & Services", detail: "Platform-related services and authorized business asset services" },
  { icon: "✉", name: "Email Accounts & Services", detail: "Business email, custom-domain email and email infrastructure" },
  { icon: "⌁", name: "Proxy Services", detail: "Residential and datacenter proxy solutions" },
  { icon: "◉", name: "Phone Numbers & OTP", detail: "International business numbers and legitimate SMS verification" },
  { icon: "◈", name: "VPN Services", detail: "Personal and business VPN subscriptions" },
  { icon: "▣", name: "Gift Cards", detail: "Gaming, shopping and entertainment vouchers" },
  { icon: "⌘", name: "Domain Services", detail: "Domain requests, registration, DNS and renewals" },
  { icon: "✧", name: "Digital Tools", detail: "Software, subscriptions and business tools" },
];

export default function PlugMarketHome() {
  return (
    <main className="pm-home">
      <header className="pm-home-nav">
        <a className="pm-home-brand" href="/"><span className="pm-home-mark">P</span><span>plug<span>market</span></span></a>
        <nav><a href="#how-it-works">How it works</a><a href="#catalogue">Product categories</a><a href="#reseller-faq">FAQ</a><a href="/supplier">Become a supplier</a></nav>
        <div className="pm-home-actions"><a className="pm-home-login" href="/reseller/dashboard">Reseller login</a><a className="pm-home-button pm-home-button-small" href="/reseller">Become a reseller <span>↗</span></a></div>
      </header>
      <section className="pm-home-hero">
        <div className="pm-home-hero-copy">
          <div className="pm-home-eyebrow"><i /> THE DIGITAL WHOLESALE NETWORK</div>
          <h1>Buy wholesale.<br /><em>Build your store.</em><br />Sell your way.</h1>
          <p>PlugMarket gives approved resellers access to digital products and services they can stock, price and sell through their own online storefront.</p>
          <div className="pm-home-hero-actions"><a className="pm-home-button" href="/reseller">Apply to become a reseller <span>↗</span></a><a className="pm-home-text-link" href="#pm-home-video">Watch the PlugMarket tour <span>▶</span></a></div>
          <div className="pm-home-proof"><span>✓</span> Reseller approval required <span>·</span> Your own storefront <span>·</span> Wholesale access</div>
        </div>
        <div className="pm-home-hero-visual" aria-hidden="true">
          <div className="pm-home-glow" /><div className="pm-home-orbit pm-home-orbit-a" /><div className="pm-home-orbit pm-home-orbit-b" />
          <div className="pm-home-dashboard">
            <div className="pm-home-dash-top"><span>RESELLER OVERVIEW</span><b>● LIVE STORE</b></div>
            <div className="pm-home-dash-title">Your business, <strong>in one place.</strong></div>
            <div className="pm-home-dash-stats"><div><small>Available products</small><b>Wholesale</b></div><div><small>Your storefront</small><b>Published</b></div></div>
            <div className="pm-home-dash-line"><span>Store sales</span><b>Track orders ↗</b></div>
            <div className="pm-home-dash-bars"><i /><i /><i /><i /><i /><i /><i /></div>
            <div className="pm-home-dash-foot"><span>PLUGMARKET RESELLER</span><b>PM / STORE</b></div>
          </div>
          <div className="pm-home-float pm-home-float-one"><span>↗</span><div><b>Set your price</b><small>Choose your retail margin</small></div></div>
          <div className="pm-home-float pm-home-float-two"><span>▣</span><div><b>Your own store</b><small>Share one simple link</small></div></div>
        </div>
      </section>
      <section className="pm-home-video-section" id="pm-home-video">
        <div className="pm-home-video-copy">
          <small>SEE THE PLATFORM</small>
          <h2>One network.<br /><span>Your own digital store.</span></h2>
          <p>Take a closer look at how PlugMarket connects wholesale products, reseller storefronts and customer orders in one place.</p>
          <div className="pm-home-video-points"><span>✓ Wholesale product access</span><span>✓ Your own branded storefront</span><span>✓ Orders and stock in one dashboard</span></div>
        </div>
        <div className="pm-home-video-frame">
          <video controls playsInline preload="metadata" poster="/plugmarket-video-poster.jpg" onError={(event) => { const el = event.currentTarget; el.style.display = "none"; const fallback = el.parentElement?.querySelector<HTMLElement>(".pm-home-video-fallback"); if (fallback) fallback.hidden = false; }} src="/api/promo-video">Your browser does not support video playback.</video>
          <div className="pm-home-video-fallback" hidden><div className="pm-home-video-play">▶</div><strong>PlugMarket video is ready to publish</strong><p>Upload the MP4 in the private media manager and it will appear here automatically.</p><a href="/admin/video">Open video manager ↗</a></div>
          <div className="pm-home-video-caption"><span>PLUGMARKET WALKTHROUGH</span><b>WHOLESALE → RESELL → GROW</b></div>
        </div>
      </section>
      <section className="pm-home-model">
        <div><small>THE PLUGMARKET MODEL</small><h2>One supply network.<br /><span>Independent reseller stores.</span></h2></div>
        <div className="pm-home-flow"><article><b>01</b><strong>PlugMarket</strong><small>Supplies wholesale products</small></article><i>→</i><article><b>02</b><strong>Resellers</strong><small>Buy, stock and set retail prices</small></article><i>→</i><article><b>03</b><strong>Customers</strong><small>Shop through reseller links</small></article></div>
      </section>
      <section className="pm-home-section" id="catalogue">
        <div className="pm-home-section-heading"><div><small>WHOLESALE CATALOGUE</small><h2>Digital products to <span>resell.</span></h2><p>Approved resellers get access to available products, wholesale pricing and stock.</p></div><a href="/reseller">Access reseller marketplace ↗</a></div>
        <div className="pm-home-category-grid">{categories.map((category) => <article className="pm-home-category" key={category.name}><div>{category.icon}</div><h3>{category.name}</h3><p>{category.detail}</p><span>RESELLER CATALOGUE</span></article>)}</div>
        <p className="pm-home-catalogue-note">Products are available to approved resellers only. Availability depends on verified supplier stock, delivery capability and applicable platform rules. Account-related listings must have documented ownership and transfer authorization where required.</p>
      </section>
      <section className="pm-home-how" id="how-it-works">
        <div className="pm-home-how-heading"><small>GET STARTED</small><h2>Start your digital<br /><span>reseller business.</span></h2><p>You don't need to build a marketplace from scratch. PlugMarket provides the wholesale catalogue and storefront tools.</p><a className="pm-home-button" href="/reseller">Apply to join PlugMarket <span>↗</span></a></div>
        <div className="pm-home-steps">
          <article><b>01</b><div><h3>Create your account</h3><p>Register and submit your reseller application.</p></div></article>
          <article><b>02</b><div><h3>Get approved</h3><p>PlugMarket reviews your application before wholesale access is enabled.</p></div></article>
          <article><b>03</b><div><h3>Buy wholesale</h3><p>Choose products, purchase stock and set your own retail prices.</p></div></article>
          <article><b>04</b><div><h3>Launch your store</h3><p>Publish your storefront link and share it with your customers.</p></div></article>
        </div>
      </section>
      <section className="pm-home-benefits">
        <div><span>01 / WHOLESALE ACCESS</span><h3>Products supplied<br />by PlugMarket.</h3><p>Manage your available stock and wholesale purchases from one reseller dashboard.</p></div>
        <div><span>02 / PERSONAL STOREFRONT</span><h3>Your brand.<br />Your prices.</h3><p>Build a storefront with your own name, identity and retail pricing.</p></div>
        <div><span>03 / CONNECTED ORDERS</span><h3>Orders stay<br />organised.</h3><p>Track customer orders, product fulfilment and earnings in your dashboard.</p></div>
      </section>
      <section className="pm-home-faq" id="reseller-faq">
        <small>COMMON QUESTIONS</small><h2>How PlugMarket works.</h2>
        <div><h3>Can customers buy directly from PlugMarket?</h3><p>No. PlugMarket is the wholesale platform. Customers purchase through individual reseller storefronts.</p></div>
        <div><h3>Who can buy wholesale products?</h3><p>Only approved resellers can access the wholesale catalogue and purchase stock.</p></div>
        <div><h3>Can I set my own retail prices?</h3><p>Yes. Resellers can set retail prices for eligible products in their inventory.</p></div>
        <div><h3>Does every reseller get a store link?</h3><p>Approved resellers can create and publish their own PlugMarket storefront.</p></div>
      </section>
      <footer className="pm-home-footer"><a className="pm-home-brand" href="/"><span className="pm-home-mark">P</span><span>plug<span>market</span></span></a><p>We supply. You resell. You grow.</p><div><a href="/reseller">Become a reseller</a><a href="/reseller/dashboard">Reseller login</a><a href="/supplier">Supplier portal</a></div><small>© {new Date().getFullYear()} PlugMarket. Digital wholesale marketplace.</small></footer>
    </main>
  );
}
