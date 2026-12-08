// LAAS · cookie consent and Google Analytics 4 on laaslocks.com. Only the live pages load it: tools/to-live.py puts
// a short inline tag last in <head> that sets Google Consent Mode v2 to "denied" for everything, then this file.
// Basic consent mode: Google's script (gtag.js) is not even fetched until the visitor says yes to statistics, so
// nothing is sent to Google and no cookie is set before that. "Decline" is as easy as "Accept" (same button, first
// layer), the choice can be changed any time from "Cookies" in the footer, and it is asked again after 12 months.
// Statistics grants analytics_storage; marketing grants ad_storage, ad_user_data and ad_personalization.
// The choice lives in localStorage "laas-consent" ({v, s, m, t}): strictly necessary, so it needs no consent itself.
(() => {
  // i18n.js is sending this visitor on to the page in their language: that page asks and counts, not this one
  if (window.LAAS_LEAVING) return;
  const GA = 'G-NGTYFRNT34';
  const KEY = 'laas-consent', VERSION = 1, YEAR = 365 * 864e5;
  const ok = (() => { try { return /(^|\.)laaslocks\.com$/.test(location.hostname) || localStorage.getItem('laas-ga-test') === '1'; } catch { return false; } })();
  // a device of ours, not a customer's: open any page once with ?laas-team=1 and this browser stays out of the
  // statistics from then on (?laas-team=0 puts it back). A visit that arrives from a local copy or from our own
  // preview pages is one of ours too. Such a device sends nothing to Google, here or in the checkout (laas_stats=0).
  const team = (() => {
    try {
      const q = new URLSearchParams(location.search).get('laas-team');
      if (q === '1' || /^https?:\/\/(localhost|127\.0\.0\.1|\[::1\]|ericlaas\.github\.io)(:\d+)?(\/|$)/.test(sessionStorage.getItem('laas.ref') || document.referrer)) localStorage.setItem('laas-team', '1');
      if (q === '0') localStorage.removeItem('laas-team');
      return localStorage.getItem('laas-team') === '1';
    } catch { return false; }
  })();
  // one address per page: "/" and "/index.html", "/buy" and "/buy.html" are the same page, and the page's own canonical
  // says which. Only when the canonical is this very page; the query stays, it carries the campaign.
  const here = () => {
    try {
      const l = document.querySelector('link[rel="canonical"]');
      const u = l && new URL(l.href, location.href);
      const same = p => p.replace(/(index)?(\.html)?$/, '').replace(/\/$/, '');
      return u && u.origin === location.origin && u.pathname !== location.pathname && same(u.pathname) === same(location.pathname)
        ? u.origin + u.pathname + location.search + location.hash : null;
    } catch { return null; }
  };
  window.dataLayer = window.dataLayer || [];
  window.gtag = window.gtag || function () { dataLayer.push(arguments); };

  const da =/^da/i.test(document.documentElement.lang);
  const T = da ? {
    title: 'Cookies',
    text: 'Vi vil gerne bruge cookies fra Google Analytics til at se, hvordan siden bruges, og cookies til markedsføring til at måle vores annoncer. Kun hvis du siger ja.',
    more: 'Læs mere', moreLabel: 'Læs mere om cookies', privacy: '/da/privacy.html#cookies',
    yes: 'Accepter alle', no: 'Afvis', pick: 'Vælg selv', save: 'Gem valg',
    need: 'Nødvendige', needT: 'Kurv og sprog. Altid til.',
    stat: 'Statistik', statT: 'Google Analytics viser os, hvordan siden bruges.',
    mark: 'Markedsføring', markT: 'Lader Google Analytics dele data med Googles annoncetjenester, så vi kan måle vores annoncer.',
    link: 'Cookies'
  } : {
    title: 'Cookies',
    text: 'We would like to use Google Analytics cookies to see how the site is used, and marketing cookies to measure our ads. Only if you say yes.',
    more: 'Read more', moreLabel: 'Read more about cookies', privacy: '/privacy.html#cookies',
    yes: 'Accept all', no: 'Decline', pick: 'Choose', save: 'Save choices',
    need: 'Necessary', needT: 'Your cart and language. Always on.',
    stat: 'Statistics', statT: 'Google Analytics shows us how the site is used.',
    mark: 'Marketing', markT: 'Lets Google Analytics share data with Google’s advertising services, so we can measure our ads.',
    link: 'Cookies'
  };

  const read = () => {
    try {
      const c = JSON.parse(localStorage.getItem(KEY));
      return c && c.v === VERSION && Date.now() - c.t < YEAR ? c : null;
    } catch { return null; }
  };
  const write = c => { try { localStorage.setItem(KEY, JSON.stringify(c)); } catch { /* private mode: asked again next page */ } };

  let loaded = false;
  // the visitor's choice into Consent Mode, and Google's script on the first yes to statistics
  const apply = c => {
    const g = v => v ? 'granted' : 'denied';
    const stats = !!c.s && !team; // a yes on a device of ours counts as a no for the statistics
    window['ga-disable-' + GA] = !stats;
    gtag('consent', 'update', { analytics_storage: g(stats), ad_storage: g(c.m), ad_user_data: g(c.m), ad_personalization: g(c.m) });
    window.laasConsent.statistics = stats;
    window.laasConsent.marketing = !!c.m;
    // the same yes/no for the checkout on shop.laaslocks.com, whose Shopify pixel ("LAAS GA4") reads it: only the choice,
    // no ID (strictly necessary, like the choice itself)
    try { if (ok) document.cookie = 'laas_stats=' + (stats ? 1 : 0) + '; domain=laaslocks.com; path=/; max-age=31536000; SameSite=Lax; Secure'; } catch { /* blocked */ }
    if (stats && ok && !loaded) {
      loaded = true;
      // Google's tag comes out of a Tag Manager container (GTM-N5BRFJPS) that counts the page view itself, from what the
      // browser says: the address bar and document.referrer. What a config call here carries (page_location,
      // page_referrer, send_page_view) is ignored as a duplicate; seen in the hits themselves, 8 Dec 2026. So the browser
      // is put right before the tag loads.
      // One address per page: the address bar takes the page's canonical (same page, same folder, nothing reloads)
      const at = here();
      if (at) try { history.replaceState(history.state, '', at); } catch { /* stays as typed */ }
      // sent on from the other language's page (i18n.js): the site the visitor came from, not our own page
      try {
        const from = sessionStorage.getItem('laas.ref');
        if (from) { sessionStorage.removeItem('laas.ref'); Object.defineProperty(document, 'referrer', { configurable: true, get: () => from }); }
      } catch { /* blocked: Google sees our own page as the referrer */ }
      gtag('js', new Date());
      gtag('config', GA);
      const s = document.createElement('script');
      s.async = true;
      s.src = 'https://www.googletagmanager.com/gtag/js?id=' + GA;
      document.head.appendChild(s);
    }
    // told last: what ga-events.js sends on a yes (the product seen, a missing page) lands after Google's tag is set up
    dispatchEvent(new Event('laas-consent'));
    // a no after a yes: Google's cookies go (on this host and on .laaslocks.com, where gtag puts them)
    if (!stats) document.cookie.split(';').map(x => x.split('=')[0].trim()).filter(n => /^_ga(_|$)|^_gid$|^_gat/.test(n)).forEach(n => {
      [location.hostname, '.laaslocks.com', ''].forEach(d => { document.cookie = n + '=; Max-Age=0; path=/' + (d ? '; domain=' + d : ''); });
    });
  };
  const choose = (s, m) => { const c = { v: VERSION, s: !!s, m: !!m, t: Date.now() }; write(c); apply(c); close(); };

  // the banner: its own styles, so it looks the same on the help centre's pages.
  // Asked for the first time it is a low row along the bottom edge (11 Nov): the card it used to be sat on the hero's
  // sub-headline and Buy button on a phone, and on the Buy button on a large screen. "Choose" opens the card.
  const CSS = `
#laas-consent{position:fixed;z-index:2147483000;left:16px;right:16px;bottom:16px;max-width:420px;margin:0;box-sizing:border-box;
  background:#fff;color:#202F30;border:1px solid rgba(32,47,48,.14);border-radius:20px;padding:20px 20px 16px;
  box-shadow:0 12px 40px rgba(32,47,48,.16);font:400 14px/1.5 Inter,system-ui,-apple-system,sans-serif;-webkit-font-smoothing:antialiased}
#laas-consent *{box-sizing:border-box}
#laas-consent h2{margin:0 0 6px;font:600 16px/1.3 Poppins,system-ui,sans-serif;color:#202F30;letter-spacing:0}
#laas-consent p{margin:0 0 14px}
#laas-consent a{color:#1D5F63;text-decoration:underline;text-underline-offset:2px}
#laas-consent .lc-row{display:flex;gap:8px;flex-wrap:wrap}
#laas-consent button{font:500 14px/1 Poppins,system-ui,sans-serif;min-height:44px;padding:0 20px;border-radius:999px;cursor:pointer;
  border:1.5px solid #1D5F63;background:#1D5F63;color:#fff;flex:1 1 0;white-space:nowrap}
#laas-consent button:focus-visible{outline:2px solid #458A8E;outline-offset:2px}
#laas-consent .lc-pick{flex:0 0 auto;background:none;border-color:transparent;color:#1D5F63;padding:0 8px;text-decoration:underline;text-underline-offset:3px}
#laas-consent .lc-opts{display:none;margin:4px 0 14px;padding:0;list-style:none;border-top:1px solid rgba(32,47,48,.1)}
#laas-consent.is-open .lc-opts{display:block}
#laas-consent.is-open .lc-pick{display:none}
#laas-consent .lc-opts li{display:flex;gap:12px;align-items:flex-start;padding:12px 0;border-bottom:1px solid rgba(32,47,48,.1)}
#laas-consent .lc-opts b{display:block;font:500 14px/1.4 Poppins,system-ui,sans-serif}
#laas-consent .lc-opts span{display:block;color:#606A74;font-size:13px}
#laas-consent .lc-opts input{flex:0 0 auto;width:20px;height:20px;margin:2px 0 0;accent-color:#1D5F63}
#laas-consent .lc-save{display:none}
#laas-consent.is-open .lc-save{display:block}
#laas-consent.is-open .lc-main{display:none}
#laas-consent:not(.is-open){left:0;right:0;bottom:0;max-width:none;border:0;border-top:1px solid rgba(32,47,48,.14);border-radius:16px 16px 0 0;
  padding:12px 16px calc(12px + env(safe-area-inset-bottom,0px));font-size:12.5px;line-height:1.4;box-shadow:0 -6px 24px rgba(32,47,48,.12)}
#laas-consent:not(.is-open) h2{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}
#laas-consent:not(.is-open) p{margin:0 0 10px}
#laas-consent.is-open{max-height:calc(100svh - 32px);overflow:auto}
@media (min-width:600px){#laas-consent.is-open{left:24px;bottom:24px;right:auto;width:420px}}
@media (min-width:900px){#laas-consent:not(.is-open){left:24px;right:auto;bottom:24px;width:380px;max-width:380px;border:0;border-radius:16px;
  padding:20px;background:#202F30;color:#ECECEA;font-size:13.5px;line-height:1.5;box-shadow:0 16px 40px -16px rgba(32,47,48,.45)}
  #laas-consent:not(.is-open) p{margin:0 0 14px}
  #laas-consent:not(.is-open) a{color:#ECECEA}
  #laas-consent:not(.is-open) .lc-row{flex-wrap:wrap}
  #laas-consent:not(.is-open) button{min-height:42px;flex:1 1 0;background:#ECECEA;border-color:#ECECEA;color:#202F30}
  #laas-consent:not(.is-open) button[data-lc="no"]{background:none;color:#ECECEA;border-color:rgba(236,236,234,.6)}
  #laas-consent:not(.is-open) .lc-pick{flex:1 0 100%;min-height:28px;background:none;border-color:transparent;color:#ECECEA}}
@media print{#laas-consent{display:none}}`;

  let box = null, back = null;
  // how much of the bottom edge it takes, the gap under the card included, for the page (--consent-h): the hero keeps its words and its Buy button
  // above it (tactile.css). 0 once it is answered, or opened as the card
  const room = () => document.documentElement.style.setProperty('--consent-h', box && !box.classList.contains('is-open') ? Math.ceil(innerHeight - box.getBoundingClientRect().top) + 'px' : '0px');
  addEventListener('resize', room);
  const close = () => {
    if (!box) return;
    box.remove(); box = null; room();
    if (back && document.contains(back)) back.focus({ preventScroll: true });
  };
  const open = (detail) => {
    if (box) return;
    back = document.activeElement;
    if (!document.getElementById('laas-consent-css')) {
      const st = document.createElement('style');
      st.id = 'laas-consent-css'; st.textContent = CSS;
      document.head.appendChild(st);
    }
    const c = read() || { s: false, m: false };
    box = document.createElement('section');
    box.id = 'laas-consent';
    box.setAttribute('data-ga-skip', '');
    box.setAttribute('role', 'dialog');
    box.setAttribute('aria-labelledby', 'laas-consent-h');
    box.setAttribute('aria-live', 'polite');
    box.innerHTML = `<h2 id="laas-consent-h">${T.title}</h2>
<p>${T.text} <a href="${T.privacy}" aria-label="${T.moreLabel}">${T.more}</a></p>
<ul class="lc-opts">
  <li><input type="checkbox" checked disabled id="lc-n"><label for="lc-n"><b>${T.need}</b><span>${T.needT}</span></label></li>
  <li><input type="checkbox" id="lc-s"${c.s ? ' checked' : ''}><label for="lc-s"><b>${T.stat}</b><span>${T.statT}</span></label></li>
  <li><input type="checkbox" id="lc-m"${c.m ? ' checked' : ''}><label for="lc-m"><b>${T.mark}</b><span>${T.markT}</span></label></li>
</ul>
<div class="lc-row lc-main"><button type="button" data-lc="no">${T.no}</button><button type="button" data-lc="yes">${T.yes}</button><button type="button" class="lc-pick" data-lc="pick">${T.pick}</button></div>
<div class="lc-row lc-save"><button type="button" data-lc="save">${T.save}</button></div>`;
    if (detail) box.classList.add('is-open');
    box.addEventListener('click', e => {
      const b = e.target.closest('button[data-lc]');
      if (!b) return;
      const a = b.dataset.lc;
      if (a === 'yes') choose(true, true);
      else if (a === 'no') choose(false, false);
      else if (a === 'pick') { box.classList.add('is-open'); room(); box.querySelector('#lc-s').focus(); }
      else if (a === 'save') choose(box.querySelector('#lc-s').checked, box.querySelector('#lc-m').checked);
    });
    document.body.appendChild(box); room();
    if (detail) box.querySelector('#lc-s').focus({ preventScroll: true });
  };

  window.laasConsent = { open: () => open(true), statistics: false, marketing: false };

  // "Cookies" in the footer, right after "Privacy"; any [data-consent-open] or a link to #cookie-settings opens it too
  const footerLink = () => {
    const p = [...document.querySelectorAll('footer a[href*="privacy"]')].pop();
    if (!p || document.querySelector('[data-consent-open]')) return;
    const a = document.createElement('a');
    a.href = '#cookie-settings'; a.setAttribute('data-consent-open', ''); a.textContent = T.link;
    const sep = p.previousSibling && / · $/.test(p.previousSibling.textContent || '') ? ' · ' : ' ';
    p.after(document.createTextNode(sep), a);
  };
  document.addEventListener('click', e => {
    const a = e.target.closest && e.target.closest('[data-consent-open], a[href$="#cookie-settings"]');
    if (!a) return;
    e.preventDefault();
    close(); open(true);
  });

  const start = () => {
    footerLink();
    const c = read();
    if (c) apply(c); else open(false);
    if (location.hash === '#cookie-settings') { close(); open(true); }
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
