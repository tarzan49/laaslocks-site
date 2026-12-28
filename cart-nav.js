// LAAS · the bag in the nav: one icon with the number of things in the cart, on every page (the help centre too).
// It is always there, beside the Pre-order pill; the number shows once something is in the cart.
// It also owns "add to cart": LAAS_CART.add(finish, qty) puts the locks in the cart where you are (no new page),
// counts the bag up and shows a small card with Check out and View cart. At most 15 locks in one order, all
// finishes together: add() puts in what still fits and returns how many (0 when the cart is full, false when
// the browser blocks storage).
// where the site is: the folder this script was loaded from (the root of the site, wherever the page sits: /da/,
// a nested 404, /help/...), and the shop pages in the page's language (Danish under da/)
window.LAAS_SITE = window.LAAS_SITE || (() => {
  const src = document.currentScript && document.currentScript.src;
  const root = src ? new URL('.', src).href : new URL(window.LAAS_ROOT || '', location.href).href;
  return { root, shop: root + (document.documentElement.lang === 'da' ? 'da/' : '') };
})();
// where the visitor came from, for the checkout (shopify.js adds it to the Shopify cart link, so the order in Shopify
// and LAAS HQ shows the campaign). Only campaign labels and the referring site's host: no click IDs, no personal data.
// A visit with utm_* tags or from another site replaces the last one (last touch); it is kept for 30 days.
(() => {
  try {
    const q = new URLSearchParams(location.search), out = {};
    ['source', 'medium', 'campaign', 'content', 'term'].forEach(k => { const v = q.get('utm_' + k); if (v) out[k] = v.slice(0, 100); });
    let ref = '';
    // sent on from the other language's page (i18n.js): the site the visitor came from was kept there, read it once
    let from = document.referrer;
    try { const kept = sessionStorage.getItem('laas.ref.cart'); if (kept) { from = kept; sessionStorage.removeItem('laas.ref.cart'); } } catch {}
    try { const r = from && new URL(from).hostname; if (r && !/(^|\.)laaslocks\.com$|^laas\.me$|github\.io$|^localhost$|^127\./.test(r) && r !== location.hostname) ref = r; } catch {}
    if (!Object.keys(out).length && !ref) return;
    if (ref) out.referrer = ref;
    out.landing = location.pathname.slice(0, 100);
    out.t = Date.now();
    localStorage.setItem('laas.utm', JSON.stringify(out));
  } catch { /* storage blocked: no attribution, the cart still works */ }
})();
(() => {
  const KEY = 'laas.cart.v1.en';
  const PRICE = 149, MAX_LOCKS = 15;
  const NAME = { steel: 'Steel', copper: 'Copper', black: 'Black' };
  // the language and the prices (i18n.js); the plain English fallback when it is missing
  const L = () => window.LAAS_I18N || { lang: 'en', P: { lock: PRICE }, money: n => '€' + n, t: s => s };
  const read = () => { try { const v = JSON.parse(localStorage.getItem(KEY)); return Array.isArray(v) ? v : []; } catch { return []; } };
  const count = () => read().reduce((n, i) => n + ((i && +i.qty) || 1), 0);
  // finishes with none in stock. The dots still show them (greyed, struck through), Buy says Sold out, nothing goes in
  // the cart, a line left in a saved cart is taken out, and the "In stock" line hides. The list below is the start
  // (Eric, 24 Nov: Copper sold out); on load the page asks Shopify (shop.laaslocks.com/products/<handle>.js,
  // open to every site) and a finish at 0 there (no overselling, 26 Nov) joins the list on its own, one back in
  // stock leaves it. Keep the start list in step with SOLD_OUT in tools/build.py (the schema's availability).
  const SOLD = window.LAAS_SOLD_OUT = ['copper'];
  const prune = () => {
    try {
      const c = read(), keep = c.filter(i => !(i && /^Ring-Lock/.test(i.name) && SOLD.some(f => NAME[f] === i.finish)));
      if (keep.length !== c.length) localStorage.setItem(KEY, JSON.stringify(keep));
    } catch { /* private mode */ }
  };
  prune();
  // the dot of a sold-out finish is greyed and struck through (tactile.css .is-sold)
  const markSold = () => document.querySelectorAll('.finishes [data-finish]').forEach(b => b.classList.toggle('is-sold', SOLD.includes(b.dataset.finish)));
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', markSold); else markSold();
  // the live stock, from Shopify; kept 5 minutes in this tab so every page doesn't ask again
  const setSold = live => {
    const next = Object.keys(NAME).filter(f => live[f] === false || (live[f] === undefined && SOLD.includes(f)));
    if (next.join() === SOLD.join()) return;
    SOLD.splice(0, SOLD.length, ...next);
    prune(); markSold();
    dispatchEvent(new Event('laas-cart'));
  };
  (async () => {
    const SKEY = 'laas.stock';
    try { const c = JSON.parse(sessionStorage.getItem(SKEY)); if (c && Date.now() - c.t < 3e5) { setSold(c.s); return; } } catch {}
    const live = {};
    await Promise.all(Object.keys(NAME).map(f => fetch(`https://shop.laaslocks.com/products/ring-lock-${f}.js`)
      .then(r => (r.ok ? r.json() : null)).then(d => { if (d && d.variants) live[f] = d.variants.some(v => v.available); })
      .catch(() => {})));
    if (!Object.keys(live).length) return;
    try { sessionStorage.setItem(SKEY, JSON.stringify({ t: Date.now(), s: live })); } catch {}
    setSold(live);
  })();

  // after a real order: the checkout is Shopify's (shop.laaslocks.com), and its pixel (Shopify admin → Customer events,
  // tools/shopify-pixel.js) sets the cookie laas_ordered=<time> for all of laaslocks.com when an order is placed.
  // Here, the cart that went to that checkout (shopify.js keeps the time it left, laas.handoff) is emptied once, so the
  // bag does not keep showing locks that are already bought. A cart filled after the order stays.
  const ordered = () => {
    const m = document.cookie.match(/(?:^|;\s*)laas_ordered=(\d+)/); if (!m) return;
    document.cookie = 'laas_ordered=; path=/; max-age=0; domain=' + location.hostname.replace(/^(www|shop)\./, '');
    document.cookie = 'laas_ordered=; path=/; max-age=0';
    try {
      const left = +localStorage.getItem('laas.handoff') || 0;
      if (left && left <= +m[1]) { localStorage.removeItem(KEY); localStorage.removeItem('laas.handoff'); localStorage.removeItem('laas.99'); dispatchEvent(new Event('laas-cart')); }
    } catch { /* private mode */ }
  };
  ordered();
  addEventListener('pageshow', ordered);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) ordered(); });

  const end = document.querySelector('.nav__end');
  let a = null;
  if (end) {
    a = document.createElement('a');
    a.className = 'nav__bag'; a.href = LAAS_SITE.shop + 'cart-v2.html';
    a.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 8h14l-1.2 11.2a2 2 0 0 1-2 1.8H8.2a2 2 0 0 1-2-1.8z"/><path d="M9 8V6.5a3 3 0 0 1 6 0V8"/></svg><b></b>';
    end.insertBefore(a, end.querySelector('.nav__menu'));
  }
  const paint = () => {
    if (!a) return;
    const n = count();
    a.querySelector('b').textContent = n;
    a.querySelector('b').hidden = n === 0;
    const tr = L().t; a.setAttribute('aria-label', n ? `${tr('Cart')}, ${n} ${tr(n === 1 ? 'item' : 'items')}` : tr('Cart, empty'));
  };
  paint();
  addEventListener('storage', e => { if (e.key === KEY) paint(); });
  addEventListener('laas-cart', paint);
  addEventListener('pageshow', paint);

  /* ---------------------------------------------------------- add to cart */
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  // the card speaks the page's language (read when it is shown: the landing page turns Danish after this runs)
  const TT = da => da ? { added: 'Lagt i kurven', full: 'Din kurv er fuld', go: 'Gå til kassen', cart: 'Se kurven', close: 'Luk',
    most: ' låse er det højeste antal i én ordre.', have: n => 'Der er ' + n + ' låse i kurven, det højeste antal i én ordre.' }
    : { added: 'Added to your cart', full: 'Your cart is full', go: 'Check out', cart: 'View cart', close: 'Close',
    most: ' locks is the most in one order.', have: n => 'You have ' + n + ' locks in it, the most in one order.' };
  const T = new Proxy({}, { get: (_, k) => TT(L().lang === 'da')[k] });
  let card = null, timer = 0;
  const show = (finish, qty, note) => {
    // the cart preview is open: it already shows what was added, so no second card on top of it
    if (document.querySelector('.minicart.is-on')) return;
    // Buy opens the big cart (the lines, the total, the free-shipping bar) right where the visitor is (Eric, 25 Nov);
    // the small card is left for the 15-lock limit note
    if (qty && !note && window.LAAS_MINICART) {
      window.LAAS_MINICART.open();
      if (a && !reduce) { a.classList.remove('is-bump'); void a.offsetWidth; a.classList.add('is-bump'); }
      return;
    }
    if (!card) {
      card = document.createElement('div');
      card.className = 'added'; card.setAttribute('role', 'status'); card.setAttribute('aria-live', 'polite');
      card.innerHTML = `<img class="added__pic" alt="" width="64" height="64">
        <div class="added__what"><p class="added__h"></p><p class="added__p"></p></div>
        <button class="added__x" type="button" aria-label="${T.close}"></button>
        <div class="added__btns"><a class="buy-btn added__go" href="${LAAS_SITE.shop}checkout-v2.html">${T.go}</a><a class="added__cart" href="${LAAS_SITE.shop}cart-v2.html">${T.cart}</a></div>`;
      document.body.append(card);
      card.querySelector('.added__x').addEventListener('click', hide);
      card.addEventListener('pointerenter', () => clearTimeout(timer));
      card.addEventListener('pointerleave', () => { if (!card.contains(document.activeElement)) timer = setTimeout(hide, 4000); });
      // while the keyboard is in the card it stays; leaving it, the card goes a little later
      card.addEventListener('focusin', () => clearTimeout(timer));
      card.addEventListener('focusout', e => { if (!card.contains(e.relatedTarget)) timer = setTimeout(hide, 4000); });
      addEventListener('keydown', e => { if (e.key === 'Escape') hide(); });
    }
    const flex = finish === 'flex';
    card.querySelector('.added__pic').src = LAAS_SITE.root + (flex ? 'images/flexmount-thumb.webp' : 'images/scenes/thumb-' + finish + '.webp');
    card.querySelector('.added__h').textContent = qty ? T.added : T.full;
    card.querySelector('.added__p').textContent = flex ? `Flex-Mount${qty > 1 ? ' × ' + qty : ''} · ${L().money((L().P.flex || 9.99) * qty)}`
      : (qty ? `Ring-Lock, ${NAME[finish]}${qty > 1 ? ' × ' + qty : ''} · ${L().money(L().lockSum ? L().lockSum(qty) : L().P.lock * qty)}` : '') + (note ? (qty ? '. ' : '') + note : '');
    card.hidden = false;
    requestAnimationFrame(() => card.classList.add('is-on'));
    clearTimeout(timer); timer = setTimeout(hide, 7000);
    // the bag answers with a small bump
    if (a && !reduce) { a.classList.remove('is-bump'); void a.offsetWidth; a.classList.add('is-bump'); }
  };
  function hide() {
    if (!card) return;
    clearTimeout(timer);
    card.classList.remove('is-on');
    setTimeout(() => { if (!card.classList.contains('is-on')) card.hidden = true; }, reduce ? 0 : 400);
  }

  // the same line items the cart reads: {id, name, finish, unit, qty, img}. The stored unit is the euro list price for
// reference only: every page prices a line from its kind and LAAS_I18N.P, so a cart filled in English reads in
// kroner on the Danish pages and the other way round, merged by name + finish, at most 15 locks
  const add = (finish, qty) => {
    if (!NAME[finish]) finish = 'steel';
    if (SOLD.includes(finish)) return 0;
    const items = read(), name = 'Ring-Lock', fin = NAME[finish];
    const want = Math.max(1, qty | 0 || 1);
    const locks = items.reduce((n, i) => n + (i && /^Ring-Lock/.test(i.name) ? (+i.qty || 1) : 0), 0);
    qty = Math.max(0, Math.min(want, MAX_LOCKS - locks));
    const note = qty < want ? MAX_LOCKS + T.most : '';
    if (!qty) { show(finish, 0, T.have(MAX_LOCKS)); return 0; }
    const same = items.find(i => i && i.name === name && (i.finish === fin || (fin === 'Steel' && i.finish === 'Silver')));
    if (same) { same.finish = fin; same.qty = (+same.qty || 1) + qty; }
    else items.push({ id: 'ring-lock', name, finish: fin, unit: PRICE, qty, img: 'images/lock-' + finish + '-render.jpg' });
    try { localStorage.setItem(KEY, JSON.stringify(items)); } catch { return false; }
    dispatchEvent(new Event('laas-cart'));
    show(finish, qty, note);
    return qty;
  };
  // what is in the cart for one finish, and setting it straight from the buy page's stepper (0 takes it out)
  const lineOf = (items, finish) => items.find(i => i && i.name === 'Ring-Lock' && (i.finish === NAME[finish] || (finish === 'steel' && i.finish === 'Silver')));
  const qtyOf = finish => { const l = lineOf(read(), finish); return l ? (+l.qty || 1) : 0; };
  const setQty = (finish, n) => {
    const items = read(), line = lineOf(items, finish);
    if (!line) return false;
    const others = items.reduce((m, i) => m + (i && i !== line && /^Ring-Lock/.test(i.name) ? (+i.qty || 1) : 0), 0);
    n = Math.max(0, Math.min(n | 0, MAX_LOCKS - others));
    if (n) line.qty = n; else items.splice(items.indexOf(line), 1);
    // the Flex-Mount is its own line: it stays when the last lock goes (owner, 10 Oct)
    try { localStorage.setItem(KEY, JSON.stringify(items)); } catch { return false; }
    dispatchEvent(new Event('laas-cart'));
    return n;
  };
  const hasFlex = () => read().some(i => i && /Flex/.test(i.name));
  const addFlex = n => {
    const items = read(), f = items.find(i => i && /Flex/.test(i.name));
    if (f) f.qty = Math.max(+f.qty || 1, n); else items.push({ id: 'flex-mount', name: 'Flex-Mount', finish: '', unit: 9.99, qty: Math.max(1, n | 0), img: 'images/flexmount.jpg' });
    try { localStorage.setItem(KEY, JSON.stringify(items)); } catch { return false; }
    dispatchEvent(new Event('laas-cart'));
    return true;
  };
  // before locks go in the cart: one question, so nobody gets a lock they cannot mount. done(true) adds the Flex
  // Mount too, done(false) not. The mounting choice is required (Marcus, 16 Oct): closing it (X, Esc, backdrop) adds nothing.
  // Not asked when a Flex-Mount is in the cart already, or once the visitor has said the frame has holes.
  let dlg = null, onPick = null, lastClick = null;
  document.addEventListener('click', e => { lastClick = e.target; }, true);
  const remember = v => { try { sessionStorage.setItem('laas-flex', v); } catch { /* private mode */ } };
  const saidHoles = () => { try { return sessionStorage.getItem('laas-flex') === 'no'; } catch { return false; } };
  // the choice in the buy card answers it (Eric, 2 Dec: no stop between Buy and the cart); help=true opens the photos
  // only to show where the holes are, and the answer sets that choice instead of adding anything
  const ask = (done, help) => {
    // only a Buy pressed where the choice can be seen (the buy card, or the phone bar under it) uses it; the hero and the
    // nav Buy never showed it, so they still ask with the photos
    const where = lastClick && lastClick.closest ? lastClick.closest('.buybox, .void__right, .buybar') : null;
    const box = where ? document.querySelector('.mount') : null;
    if (!help && box) { const flex = !!box.querySelector('input[value="flex"]:checked'); if (!flex) remember('no'); done(flex); return; }
    if (!help && (hasFlex() || saidHoles() || !window.HTMLDialogElement)) { done(false); return; }
    const da = L().lang === 'da', flex = L().money(L().P.flex || 9.99);
    if (!dlg) {
      dlg = document.createElement('dialog');
      dlg.className = 'flex-ask'; dlg.setAttribute('aria-labelledby', 'flex-ask-h');
      document.body.append(dlg);
      // the answer is taken from the click itself (the close event can lag); a tap on the backdrop closes it
      // closed without an answer (X, Esc, backdrop): nothing goes in the cart
      const finish = v => {
        const cb = onPick; onPick = null;
        if (dlg.open) dlg.close();
        if (v === 'no') remember('no');
        if (cb && v !== 'cancel') cb(v === 'flex');
      };
      dlg.addEventListener('click', e => {
        const b = e.target.closest('button[value]');
        if (!b) { if (e.target === dlg) finish('cancel'); return; }
        e.preventDefault(); finish(b.value);
      });
      dlg.addEventListener('cancel', e => { e.preventDefault(); finish('cancel'); });
      dlg.addEventListener('close', () => finish('cancel'));
    }
    // two photos answer the question before any words do: the frame-lock hole (ringed), and the Flex-Mount on a frame without
    dlg.innerHTML = `<form method="dialog"><div class="flex-ask__pics">
      <figure><img src="${LAAS_SITE.root}images/ask-holes.webp" alt="" width="480" height="480"><svg class="flex-ask__ring" viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="44" pathLength="1"/></svg><figcaption>${da ? 'Huller' : 'Holes'}</figcaption></figure>
      <figure><img src="${LAAS_SITE.root}images/ask-flex.webp" alt="" width="480" height="480"><figcaption>${da ? 'Ingen huller: Flex-Mount' : 'No holes: Flex-Mount'}</figcaption></figure></div>
      <button class="flex-ask__x" value="cancel" aria-label="${da ? 'Luk' : 'Close'}"></button>
      <div class="flex-ask__body">${help ? '' : `<p class="flex-ask__kicker label">${da ? 'Før den kommer i kurven' : 'Before it goes in the cart'}</p>`}
      <h2 id="flex-ask-h">${da ? 'Har dit stel monteringshuller?' : 'Does your frame have mounting holes?'}</h2>
      <p class="flex-ask__hint">${da ? 'Kig ved baghjulet.' : 'Look near the rear wheel.'}</p>
      <button class="flex-ask__no" value="no">${da ? 'Ja, der er monteringshuller.' : 'Yes, it has mounting holes.'}</button>
      <button class="flex-ask__no" value="flex">${da ? 'Nej, tilføj Flex-Mount.' : 'No, add Flex-Mount.'} · ${flex}</button>
      <button class="flex-ask__unsure" value="unsure"><b>${da ? 'Ikke sikker?' : 'Not sure?'}</b> ${da ? 'Du behøver ikke måle. 57 dages prøvetid: Forelsk dig, eller få pengene tilbage' : 'Don’t measure. 57-day trial: Fall in love or your money back'}</button></div></form>`;
    onPick = done; dlg.returnValue = ''; dlg.showModal();
  };
  // the whole Buy: ask, then put the locks (and the Flex-Mount) in the cart; then(n) after
  const buy = (finish, qty, then) => SOLD.includes(finish) ? then && then(0) : ask(flex => { const n = add(finish, qty); if (flex && n) addFlex(n === true ? qty : n); then && then(n); });
  // the Flex-Mount on its own (the accessory on the buy page): n more, at most 15, no question first; the card says so
  const addFlexOnly = n => {
    const items = read(), f = items.find(i => i && /Flex/.test(i.name)), have = f ? (+f.qty || 1) : 0;
    const q = Math.max(0, Math.min(Math.max(1, n | 0), MAX_LOCKS - have));
    if (!q) return 0;
    if (f) f.qty = have + q; else items.push({ id: 'flex-mount', name: 'Flex-Mount', finish: '', unit: 9.99, qty: q, img: 'images/flexmount.jpg' });
    try { localStorage.setItem(KEY, JSON.stringify(items)); } catch { return false; }
    dispatchEvent(new Event('laas-cart'));
    show('flex', q);
    return q;
  };
  window.LAAS_CART = { add, qtyOf, setQty, hasFlex, addFlex, addFlexOnly, ask, buy };
  // "Where are the holes?" under the mounting choice: the two photos, and the answer ticks the choice
  document.addEventListener('click', e => {
    const how = e.target.closest('.mount__how');
    if (!how) return;
    e.preventDefault();
    ask(flex => { const f = document.querySelector('.mount input[value="flex"]'), n = document.querySelector('.mount input[value="no"]'); if (f) f.checked = flex; if (n && !flex) n.checked = true; }, true);
  });
})();

// the footer's entrance (after 21st.dev "Footer section 1"): once, when it comes into view
(() => {
  const f = document.querySelector('.foot2');
  if (!f || !('IntersectionObserver' in window)) return;
  f.classList.add('is-ready');
  const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { f.classList.add('is-in'); io.disconnect(); } }, { rootMargin: '0px 0px -60px 0px' });
  io.observe(f);
})();

// the menu on its own: on the terms and privacy pages, and on the landing page when darkroom.js never ran (the
// three.js CDN failed), the Menu button still opens it
(() => {
  const btn = document.getElementById('menu-open'), menu = document.getElementById('menu');
  if (!btn || !menu) return;
  btn.addEventListener('click', () => {
    // buy, cart and checkout open it from their own scripts; the landing page from darkroom.js when it ran
    if (window.LAAS_UI || document.querySelector('script[src*="buy.js"], script[src*="shop-v2.js"]')) return;
    const open = menu.hidden;
    menu.hidden = !open; menu.classList.toggle('is-open', open);
    btn.setAttribute('aria-expanded', String(open)); btn.textContent = (window.LAAS_I18N ? window.LAAS_I18N.t : x => x)(open ? 'Close' : 'Menu');
  });
})();

// the nav capsule floats (with its glass) once the page scrolls, on pages that have no script of their own for it
(() => {
  if (document.getElementById('stage') || document.querySelector('script[src*="buy.js"], script[src*="shop-v2.js"]')) return;
  const root = document.documentElement, on = () => root.classList.toggle('nav-float', scrollY > 8);
  addEventListener('scroll', on, { passive: true }); on();
})();

// bilingual pages: a link to #trial lands on #trial-da when the Danish text is the one shown
(() => {
  const h = decodeURIComponent(location.hash.slice(1)), el = h && document.getElementById(h);
  if (el && el.closest('[hidden]')) { const da = document.getElementById(h + '-da'); if (da) da.scrollIntoView(); }
})();

// [data-reveal]: things that rise into place as they come into view (once); nothing moves with reduced motion
(() => {
  const els = document.querySelectorAll('[data-reveal]');
  if (!els.length) return;
  const root = document.documentElement;
  if (matchMedia('(prefers-reduced-motion: reduce)').matches || !('IntersectionObserver' in window)) { els.forEach(e => e.classList.add('is-in')); return; }
  root.classList.add('reveal-on');
  const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('is-in'); io.unobserve(e.target); } }), { rootMargin: '0px 0px -8% 0px' });
  els.forEach(e => io.observe(e));
})();

// hovering the bag (or focusing it) shows a small preview of the cart: the lines, the subtotal, how far it is to free
// shipping, Check out and View cart. Only where there is a mouse; on a phone the bag simply opens the cart.
(() => {
  const bag = document.querySelector('.nav__bag');
  // not on the cart or the checkout themselves: the whole cart is already on the page
  if (!bag || /(cart|checkout)-v2\.html$/.test(location.pathname)) return;
  // hovering only where there is a mouse; Buy opens it everywhere (window.LAAS_MINICART.open)
  const hover = matchMedia('(hover: hover) and (pointer: fine)').matches;
  const KEY = 'laas.cart.v1.en';
  const I = () => window.LAAS_I18N || { lang: 'en', P: { lock: 149, flex: 9.99, ship: 9, free: 250 }, money: n => '€' + n };
  const read = () => { try { const v = JSON.parse(localStorage.getItem(KEY)); return Array.isArray(v) ? v.filter(Boolean) : []; } catch { return []; } };
  const W = da => da ? { cart: 'Din kurv', empty: 'Din kurv er tom.', shop: 'Se Ring-Lock', sub: 'Subtotal', pair: 'Tilbud på lås nummer to', left: () => 'Tilføj en Ring-Lock mere, og få gratis fragt', free: 'Gratis fragt', go: 'Gå til kassen', view: 'Se kurven', items: n => n === 1 ? '1 vare' : n + ' varer', trial: '57 dages prøvetid:', love: 'Forelsk dig, eller få pengene tilbage', label: 'Forudbetalt returlabel sendes på mail', rm: 'Fjern', less: 'Færre', more: 'Flere' }
    : { cart: 'Your cart', empty: 'Your cart is empty.', shop: 'See the Ring-Lock', sub: 'Subtotal', pair: 'Second-lock offer', left: () => 'Add a second Ring-Lock and get free shipping', free: 'Free shipping', go: 'Check out', view: 'View cart', items: n => n === 1 ? '1 item' : n + ' items', trial: '57-day trial:', love: 'Fall in love or your money back', label: 'Prepaid return label sent by email', rm: 'Remove', less: 'Fewer', more: 'More' };
  const pop = document.createElement('div');
  pop.className = 'minicart'; pop.hidden = true; pop.setAttribute('role', 'dialog'); pop.setAttribute('aria-label', 'Cart');
  document.body.append(pop);
  const render = () => {
    const { lang, P, money } = I(), w = W(lang === 'da'), items = read();
    const isFlex = i => /Flex/.test(i.name);
    const unit = i => isFlex(i) ? (P.flex ?? 9.99) : P.lock;
    const n = items.reduce((s, i) => s + (+i.qty || 1), 0);
    // every second lock at the second-lock price, and two locks ship free (as the cart counts it)
    const locks = items.reduce((s, i) => s + (isFlex(i) ? 0 : (+i.qty || 1)), 0);
    // the lines stay at list price; the second-lock offer comes off as its own row, as on the cart page (Marcus, 16 Oct)
    const disc = window.LAAS_I18N && window.LAAS_I18N.lockSum ? locks * P.lock - window.LAAS_I18N.lockSum(locks) : 0;
    const sub = items.reduce((s, i) => s + unit(i) * (+i.qty || 1), 0) - disc;
    if (!items.length) { pop.innerHTML = `<p class="minicart__h">${w.cart}</p><p class="minicart__empty">${w.empty}</p><a class="buy-btn minicart__go" href="${LAAS_SITE.shop}buy.html">${w.shop}</a>`; return; }
    const pct = Math.min(1, locks / 2);
    pop.innerHTML = `<p class="minicart__h">${w.cart} <span>${w.items(n)}</span></p><ul class="minicart__lines">` + items.map((i, k) => {
      const fin = (i.finish || '').toLowerCase().replace('silver', 'steel');
      const img = LAAS_SITE.root + (isFlex(i) ? 'images/flexmount-thumb.webp' : `images/scenes/thumb-${fin || 'steel'}.webp`);
      const q = +i.qty || 1, name = isFlex(i) ? 'Flex-Mount' : 'Ring-Lock';
      return `<li data-line="${k}"><img src="${img}" alt="" width="48" height="48"><span><b>${name}</b>${isFlex(i) ? '' : `<small>${i.finish}</small>`}<em>${money(Math.round(unit(i) * q * 100) / 100)}</em></span>`
        + `<span class="minicart__qty"><button type="button" data-d="-1" class="${q === 1 ? 'is-bin' : ''}" aria-label="${q === 1 ? w.rm : w.less} ${name}">${q === 1 ? '' : '−'}</button><b aria-live="polite">${q}</b><button type="button" data-d="1" aria-label="${w.more} ${name}">+</button></span></li>`;
    }).join('') + `</ul>`
      + (disc > 0 ? `<p class="minicart__sub" style="margin-bottom:0;color:var(--muted)"><span>${w.pair}</span><span>−${money(disc)}</span></p>` : '')
      + `<p class="minicart__sub"${disc > 0 ? ' style="margin-top:6px"' : ''}><span>${w.sub}</span><b>${money(sub)}</b></p>`
      + `<p class="minicart__ship"><span>${pct >= 1 ? w.free : w.left()}</span><i style="--p:${pct}"></i></p>`
      + `<p class="minicart__trial"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 6 9 17l-5-5"/></svg><span><b>${w.trial}</b> ${w.love}<small>${w.label}</small></span></p>`
      + `<div class="minicart__btns"><a class="buy-btn minicart__go" href="${LAAS_SITE.shop}checkout-v2.html">${w.go}</a><a class="minicart__view" href="${LAAS_SITE.shop}cart-v2.html">${w.view}</a></div>`;
  };
  let t = 0;
  const place = () => { const r = bag.getBoundingClientRect(); pop.style.top = (r.bottom + 10) + 'px'; pop.style.right = Math.max(12, innerWidth - r.right - 8) + 'px'; };
  const open = () => { clearTimeout(t); if (!pop.hidden) { pop.classList.add('is-on'); return; }
    // one card at a time: the 'Added to your cart' card steps aside for the preview
    const added = document.querySelector('.added.is-on'); if (added) { added.classList.remove('is-on'); setTimeout(() => { if (!added.classList.contains('is-on')) added.hidden = true; }, 300); }
    render(); place(); pop.hidden = false; requestAnimationFrame(() => pop.classList.add('is-on')); };
  const close = () => { clearTimeout(t); t = setTimeout(() => { if (pop.matches(':hover') || bag.matches(':hover')) return; pop.classList.remove('is-on'); setTimeout(() => { if (!pop.classList.contains('is-on')) pop.hidden = true; }, 250); }, 300); };
  const shut = () => { clearTimeout(t); pop.classList.remove('is-on'); setTimeout(() => { if (!pop.classList.contains('is-on')) pop.hidden = true; }, 250); };
  window.LAAS_MINICART = { open, close: shut };
  // opened by Buy it stays until a tap or click outside it (or Esc)
  addEventListener('pointerdown', e => { if (!pop.hidden && !pop.contains(e.target) && !bag.contains(e.target) && !e.target.closest('dialog')) shut(); });
  if (hover) {
    bag.addEventListener('pointerenter', open); bag.addEventListener('pointerleave', close);
    pop.addEventListener('pointerenter', () => clearTimeout(t)); pop.addEventListener('pointerleave', close);
  }
  bag.addEventListener('focus', open); bag.addEventListener('blur', e => { if (!pop.contains(e.relatedTarget)) close(); });
  // a click on − or + redraws the line and drops focus for a moment: that is not leaving, so it stays open
  pop.addEventListener('focusout', e => { if (!e.relatedTarget || pop.contains(e.relatedTarget) || e.relatedTarget === bag || pop.matches(':hover')) return; close(); });
  addEventListener('keydown', e => { if (e.key === 'Escape' && !pop.hidden) { pop.classList.remove('is-on'); pop.hidden = true; } });
  addEventListener('laas-cart', () => { if (!pop.hidden) render(); });
  // − and + on each line change the cart right here; − at 1 (a bin) takes the line out (the Flex-Mount is its own line)
  pop.addEventListener('click', e => {
    const b = e.target.closest('[data-d]');
    if (!b) return;
    const items = read(), k = +b.closest('[data-line]').dataset.line, it = items[k];
    if (!it) return;
    const isLock = i => /^Ring-Lock/.test(i.name);
    const locks = items.reduce((n, i) => n + (isLock(i) ? (+i.qty || 1) : 0), 0);
    const q = (+it.qty || 1) + +b.dataset.d;
    if (+b.dataset.d > 0 && isLock(it) && locks >= 15) return;
    if (q < 1) items.splice(k, 1); else it.qty = Math.min(15, q);
    try { localStorage.setItem(KEY, JSON.stringify(items)); } catch { return; }
    render();
    const again = pop.querySelector(`[data-line="${k}"] [data-d="${b.dataset.d}"]`); if (again) again.focus();
    dispatchEvent(new Event('laas-cart'));
  });
  addEventListener('scroll', () => { if (!pop.hidden) place(); }, { passive: true });
})();

/* the smart header: clear while nothing sits under it, the glass capsule as soon as content scrolls beneath.
   It samples the page right under the bar every 10 px: text, a picture, a control, a filled card or the lock means
   "something is under the bar"; an empty background or a section's own colour does not. A contrast guard keeps the
   capsule whenever the colour under the logo does not suit the logo's tone (a light logo on chalk, an ink logo on ink). */
(() => {
  const root = document.documentElement, nav = document.querySelector('.nav');
  if (!nav) return;
  const shell = nav.querySelector('.nav__shell') || nav;
  const clear = c => !c || c === 'transparent' || /rgba\(0, 0, 0, 0\)|\/ 0\)$/.test(c);
  const isContent = el => {
    if (!el || nav.contains(el)) return false;
    if (el.closest('.px, .hero') || (el.closest('.tale') && root.classList.contains('in-tale'))) return false;
    if (/^(IMG|PICTURE|VIDEO|CANVAS|SVG|BUTTON|INPUT|SELECT|TEXTAREA|A|LABEL|SUMMARY)$/i.test(el.tagName) || el.closest('svg')) {
      // a full-screen canvas or stage layer is a background; a full-bleed photo is content
      const b = el.getBoundingClientRect();
      return !(el.tagName === 'CANVAS' && b.width >= innerWidth * 0.9 && b.height >= innerHeight * 0.9);
    }
    const b = el.getBoundingClientRect();
    if (b.width >= innerWidth * 0.9 && b.height >= innerHeight * 0.9) return false;
    for (const n of el.childNodes) if (n.nodeType === 3 && n.nodeValue.trim()) return true;
    const cs = getComputedStyle(el);
    const filled = cs.backgroundImage !== 'none' || !clear(cs.backgroundColor);
    return filled && !/^(HTML|BODY|MAIN|SECTION|FOOTER|HEADER)$/.test(el.tagName) && el.offsetHeight < innerHeight * 0.9;
  };
  // look through clear layers (an empty stage, a transparent wrapper) to the first thing that shows: text or a
  // picture counts; a filled background hides whatever is below it
  const seen = stack => {
    for (const el of stack) {
      if (isContent(el)) return true;
      if (/^(HTML|BODY)$/.test(el.tagName)) return false;
      const cs = getComputedStyle(el);
      if (!clear(cs.backgroundColor) || cs.backgroundImage !== 'none') return false;
    }
    return false;
  };
  // things that do not take the pointer still count when they are visible under the bar
  const QUIET = '.map, .void__right, .lockimg, .slot, .lock3d';
  const quietContent = stack => stack.some(e => e.matches && e.matches(QUIET) && !e.closest('[data-key*="\\"hide\\":1"]') && getComputedStyle(e).opacity > 0.05);
  // a change of state has to be seen twice in a row before the bar follows it, so it never flickers on an edge
  let raf = 0, pending = null;
  const check = () => {
    raf = 0;
    if (root.classList.contains('in-foot') || root.classList.contains('in-hero')) return;
    if (root.classList.contains('in-tale')) { root.classList.add('nav-clear'); return; }
    // layout offsets, not the transformed box (the bar slides in and out)
    const r = { top: nav.offsetTop + shell.offsetTop, left: nav.offsetLeft + shell.offsetLeft, width: shell.offsetWidth, height: shell.offsetHeight };
    r.bottom = r.top + r.height; r.right = r.left + r.width;
    let under = false;
    // a grid across the bar, every 8 px down and every 28 px across, so even one short line of text under it is seen
    const ys = []; for (let y = r.top + 2; y < r.bottom + 4; y += 8) ys.push(y);
    outer: for (const y of ys) for (let x = r.left + 8; x < r.right - 8; x += Math.max(28, r.width / 48)) {
      const stack = document.elementsFromPoint(x, y).filter(el => !nav.contains(el));
      if (seen(stack) || quietContent(stack)) { under = true; break outer; }
    }
    // contrast guard
    if (!under) {
      const bgEl = document.elementsFromPoint(r.left + 40, r.top + r.height / 2).find(el => !nav.contains(el) && !clear(getComputedStyle(el).backgroundColor)) || root;
      let c = getComputedStyle(bgEl).backgroundColor;
      if (clear(c)) c = getComputedStyle(root).backgroundColor;
      const [R, G, B] = (c.match(/[\d.]+/g) || [236, 236, 234]).map(Number);
      const darkBg = (0.2126 * R + 0.7152 * G + 0.0722 * B) < 128;
      if (darkBg !== (root.dataset.tone === 'dark')) under = true;
    }
    const want = !under;
    if (root.classList.contains('nav-clear') === want) { pending = null; return; }
    if (pending === want || !root.classList.contains('nav-float')) { pending = null; root.classList.toggle('nav-clear', want); return; }
    pending = want; setTimeout(schedule, 90);
  };
  const schedule = () => { if (!raf) raf = requestAnimationFrame(check); };
  let lastY = -1, idle = 0;
  addEventListener('scroll', () => {
    if (Math.abs(scrollY - lastY) > 6) { lastY = scrollY; schedule(); }
    // once the page has come to rest (the landing page also fades its colour as it lands): look twice more
    clearTimeout(idle); idle = setTimeout(() => { schedule(); setTimeout(schedule, 500); }, 140);
  }, { passive: true });
  addEventListener('resize', schedule);
  addEventListener('load', schedule);
  schedule();
})();

// LAAS · never two Pre-order buttons at once (owner, 18 Oct): while a Pre-order button on the page itself
// (the hero's, the buy box's, the cart's) is on screen, the one in the nav steps aside. tactile.css hides it.
(() => {
  const root = document.documentElement;
  const ctas = [...document.querySelectorAll('.hero__buy, .buy-btn, .pill-btn, .item__go')]
    .filter((el) => !el.closest('.nav, .menu, .minicart'));
  if (!ctas.length || !('IntersectionObserver' in window)) return;
  const seen = new Set();
  const io = new IntersectionObserver((entries) => {
    for (const e of entries) e.isIntersecting ? seen.add(e.target) : seen.delete(e.target);
    root.classList.toggle('cta-in-view', seen.size > 0);
  }, { rootMargin: '-64px 0px 0px 0px' });
  ctas.forEach((el) => io.observe(el));
})();

// LAAS · no 3D lock behind Help & Guides (owner, 18 Oct): the section asks the stage to hide, but the lock
// still showed through as a big pale ring behind the text. While Help owns the middle of the screen,
// tactile.css fades the whole stage out.
(() => {
  const help = document.getElementById('help');
  if (!help || !document.getElementById('stage') || !('IntersectionObserver' in window)) return;
  new IntersectionObserver(([e]) => document.documentElement.classList.toggle('help-in-view', e.isIntersecting),
    { rootMargin: '-50% 0px -50% 0px' }).observe(help);
})();

// In stock: a date range instead of "4–6 days" (Litelok, Apple): working days from today, with Saturdays, Sundays and
// the Christmas and New Year days (24–26 and 31 Dec, 1 Jan) skipped. The words stay in the page for no-script visitors;
// this only swaps the number for the dates.
// Eight countries get 4–6 working days; to every other country the checkout says 5–7 (shipping.html). So an English
// page read outside those eight shows 5–7, in the dates and wherever the page says "4–6 days". Where the visitor is
// comes from the browser's time zone. An unknown zone, and every Danish page, keeps 4–6.
(() => {
  const da = (document.documentElement.lang || '').startsWith('da');
  let tz = ''; try { tz = Intl.DateTimeFormat().resolvedOptions().timeZone || ''; } catch (e) {}
  const near = /^Europe\/(Copenhagen|Stockholm|Berlin|Busingen|Amsterdam|Brussels|Vienna|Helsinki|Mariehamn|Paris)$/;
  const far = !da && tz.includes('/') && !tz.startsWith('Etc/') && !near.test(tz);
  const lo = far ? 5 : 4, hi = far ? 7 : 6;
  if (far) {
    // "4–6 days" and "4–6" on its own become 5–7; "4–6 working days" names the eight countries and stays
    const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let n; (n = walk.nextNode());) {
      if (!n.nodeValue.includes('4–6') || n.parentElement.closest('script, style, noscript, template, [data-lang-block="da"]')) continue;
      n.nodeValue = n.nodeValue.replace(/4–6(?! working days)/g, '5–7');
    }
  }
  const lis = document.querySelectorAll('li[data-stock]');
  if (!lis.length) return;
  const off = d => !(d.getDay() % 6) || (d.getMonth() === 11 && [24, 25, 26, 31].includes(d.getDate())) || (d.getMonth() === 0 && d.getDate() === 1);
  const add = n => { const d = new Date(); while (n > 0) { d.setDate(d.getDate() + 1); if (!off(d)) n--; } return d; };
  const a = add(lo), b = add(hi);
  const f = (d, o) => new Intl.DateTimeFormat(da ? 'da-DK' : 'en-GB', o).format(d);
  const same = a.getMonth() === b.getMonth();
  const range = da
    ? (same ? `${a.getDate()}.–${f(b, { day: 'numeric', month: 'short' })}` : `${f(a, { day: 'numeric', month: 'short' })}–${f(b, { day: 'numeric', month: 'short' })}`)
    : (same ? `${a.getDate()}–${f(b, { day: 'numeric', month: 'short' })}` : `${f(a, { day: 'numeric', month: 'short' })} – ${f(b, { day: 'numeric', month: 'short' })}`);
  const text = da ? `På lager: hos dig ${range}` : `In stock: with you ${range}`;
  lis.forEach(li => {
    const node = [...li.childNodes].reverse().find(n => n.nodeType === 3 && n.textContent.trim());
    if (node) { node.textContent = text; li.title = da ? 'Levering på 4–6 hverdage' : `Delivery in ${lo}–${hi} working days`; }
  });
})();
