// LAAS · the checkout is Shopify's. When the variant IDs below are filled in, checkout-v2.html sends the cart straight
// to Shopify's own checkout (a cart permalink: /cart/<variant>:<qty>,...). Shopify takes the address and the payment,
// applies the automatic discounts (every second lock, free shipping with two locks) and treats every line as a
// pre-order. Until the IDs are set, the page keeps its demo checkout.
(() => {
  const SHOP = {
    domain: 'laas-copenhagen.myshopify.com',
    // numeric Shopify variant IDs, from Shopify admin → Products → the variant (the number at the end of its URL)
    // Ring-Lock Steel / Copper / Black and Flex-Mount, read from the store's admin on 17 Oct 2026
    variants: { steel: '43924324516107', copper: '52884621918475', black: '43924317274379', flex: '43893585707275' },
  };
  const FIN = { steel: 'steel', silver: 'steel', copper: 'copper', black: 'black' };
  const ready = () => Object.values(SHOP.variants).every(Boolean);
  const read = () => { try { const v = JSON.parse(localStorage.getItem('laas.cart.v1.en')); return Array.isArray(v) ? v.filter(Boolean) : []; } catch { return []; } };
  // the cart as Shopify lines, merged by variant
  const lines = items => {
    const q = {};
    items.forEach(i => {
      const key = /Flex/.test(i.name) ? 'flex' : FIN[String(i.finish || 'steel').toLowerCase()];
      const id = key && SHOP.variants[key];
      if (id) q[id] = (q[id] || 0) + Math.max(1, +i.qty || 1);
    });
    return Object.entries(q).map(([id, n]) => id + ':' + n);
  };
  const url = () => {
    const l = lines(read());
    if (!l.length) return null;
    // this runs before i18n.js (no stylesheet or script in the way): the stored choice, else the page's own language
    let lang = document.documentElement.lang === 'da' ? 'da' : 'en';
    try { const w = localStorage.getItem('laas-lang'); if (w === 'da' || w === 'en') lang = w; } catch {}
    // the campaign this visitor came from (cart-nav.js keeps it, 30 days): as utm_* on the link, so Shopify's own
    // attribution sees it, and as order attributes (Additional details on the order), which LAAS HQ reads too
    const p = new URLSearchParams({ locale: lang, ref: 'laaslocks' });
    // the mail offer (i18n.js): the personal code; Danes pay in kroner and need LAAS99DK too to land on €99 (739 kr).
    // It only works in Denmark and the checkout warns about it elsewhere, so it goes along for Danes only
    try {
      const code = localStorage.getItem('laas.99'), danish = Intl.DateTimeFormat().resolvedOptions().timeZone === 'Europe/Copenhagen' || /^da\b/i.test(navigator.language || '');
      if (/^LAAS-[A-Z0-9]{6}$/.test(code || '') && Date.now() < Date.UTC(2027, 1, 28, 22, 59, 59)) p.set('discount', code + (danish ? ',LAAS99DK' : ''));
    } catch {}
    try {
      const u = JSON.parse(localStorage.getItem('laas.utm'));
      if (u && Date.now() - u.t < 30 * 864e5) {
        ['source', 'medium', 'campaign', 'content', 'term'].forEach(k => { if (u[k]) { p.set('utm_' + k, u[k]); p.set(`attributes[utm_${k}]`, u[k]); } });
        if (u.referrer) p.set('attributes[referrer]', u.referrer);
        if (u.landing) p.set('attributes[landing]', u.landing);
      }
    } catch {}
    return `https://${SHOP.domain}/cart/${l.join(',')}?${p}`;
  };
  window.LAAS_SHOPIFY = { ready, url };
  // on the checkout page: straight on to Shopify (back and forward keep working: replace, not push)
  // an empty cart has nothing to check out: back to the cart
  if (ready() && document.documentElement.dataset.checkout === 'shopify') {
    const to = url();
    // the time this cart left for Shopify: after the order, cart-nav.js empties it (the laas_ordered cookie)
    if (to) try { localStorage.setItem('laas.handoff', String(Date.now())); sessionStorage.setItem('laas.checkout-lang', new URL(to).searchParams.get('locale')); } catch {}
    location.replace(to || 'cart-v2.html');
  }
})();
