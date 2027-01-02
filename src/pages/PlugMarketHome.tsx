const categories = [
  { image: "https://images.unsplash.com/photo-1556761175-b413da4baf72?auto=format&fit=crop&w=900&q=80", name: "Social Media Accounts & Services", detail: "Platform-related services and authorized business asset services" },
  { image: "https://images.unsplash.com/photo-1596526131083-e8c633c948d2?auto=format&fit=crop&w=900&q=80", name: "Email Accounts & Services", detail: "Business email, custom-domain email and email infrastructure" },
  { image: "https://images.unsplash.com/photo-1558494949-ef010cbdcc31?auto=format&fit=crop&w=900&q=80", name: "Proxy Services", detail: "Residential and datacenter proxy solutions" },
  { image: "https://images.unsplash.com/photo-1511706750435-8b5b4c8f4f5e?auto=format&fit=crop&w=900&q=80", name: "Phone Numbers & OTP", detail: "International business numbers and legitimate SMS verification" },
  { image: "https://images.unsplash.com/photo-1563013544-824ae1b704d3?auto=format&fit=crop&w=900&q=80", name: "VPN Services", detail: "Personal and business VPN subscriptions" },
  { image: "https://images.unsplash.com/photo-1607082349566-187342175e2f?auto=format&fit=crop&w=900&q=80", name: "Gift Cards", detail: "Gaming, shopping and entertainment vouchers" },
  { image: "https://images.unsplash.com/photo-1460925895917-afdab827c52f?auto=format&fit=crop&w=900&q=80", name: "Domain Services", detail: "Domain requests, registration, DNS and renewals" },
  { image: "https://images.unsplash.com/photo-1518770660439-4636190af475?auto=format&fit=crop&w=900&q=80", name: "Digital Tools", detail: "Software, subscriptions and business tools" },
];

export default function PlugMarketHome() {
  return (
    <main className="pm-home">
      <header className="pm-home-nav">
        <a className="pm-home-brand" href="/" aria-label="PlugMarket home"><img src="data:image/webp;base64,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" alt="PlugMarket — Discover, Sell, Grow" /></a>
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
        <div className="pm-home-section-heading"><div><small>EXPLORE CATEGORIES</small><h2>Explore digital service <span>categories.</span></h2><p>Discover the types of digital services available through the PlugMarket reseller network.</p></div><a href="/reseller">Access reseller marketplace ↗</a></div>
        <div className="pm-home-category-grid">{categories.map((category) => <article className="pm-home-category" key={category.name}><div className="pm-home-category-image"><img src={category.image} alt="" loading="lazy" /><span /></div><h3>{category.name}</h3><p>{category.detail}</p><span className="pm-home-category-label">CATEGORY OVERVIEW</span></article>)}</div>
        <p className="pm-home-catalogue-note">The images above represent service categories, not individual products. Actual product listings, images, descriptions and wholesale prices are shown inside the approved reseller dashboard.</p>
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
