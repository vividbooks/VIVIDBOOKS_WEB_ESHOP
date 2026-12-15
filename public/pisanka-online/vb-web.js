/* Písanka online na vividbooks.com (T-573): měření návštěv jako zbytek webu (tabulka web_events)
 * zámek „celá Písanka za e-mail“ a tlačítko na stránku s formulářem. Bez frameworku, aplikaci nemění. */
(function () {
  var FORM_URL = '/pisanka-zdarma-v5k8';
  var ENDPOINT = 'https://iekkundgizzdbmkzatdl.supabase.co/rest/v1/web_events';
  var KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imlla2t1bmRnaXp6ZGJta3phdGRsIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzM5MjYwMDIsImV4cCI6MjA4OTUwMjAwMn0.PsD7gEnhCushlJwnCkFIwfrGLws0KFa0QsCb54_6WHk';
  var host = location.hostname;
  var measure = /vividbooks\.com$/i.test(host) && !navigator.webdriver;

  function consent() {
    try { var o = JSON.parse(localStorage.getItem('vividbooks_cookie_consent_v2') || 'null'); if (o) return o; } catch (e) {}
    return null;
  }
  function session() {
    try {
      var id = sessionStorage.getItem('vb_session');
      if (!id) { id = Math.random().toString(36).slice(2, 12) + Date.now().toString(36); sessionStorage.setItem('vb_session', id); }
      return id;
    } catch (e) { return 'nostore' + Math.random().toString(36).slice(2, 10); }
  }
  var params = new URLSearchParams(location.search);
  var refHost = null;
  try { var r = document.referrer ? new URL(document.referrer).hostname : ''; refHost = r && !/vividbooks\.com$/i.test(r) ? r.slice(0, 120) : null; } catch (e) {}

  /* Zdroj návštěvy pro formulář (stejný klíč vb_src jako zbytek webu, T-339). */
  try {
    var src = {};
    ['gclid', 'gbraid', 'wbraid', 'utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term'].forEach(function (k) { var v = params.get(k); if (v) src[k] = v; });
    var has = Object.keys(src).length > 0;
    if (has || !sessionStorage.getItem('vb_src')) {
      sessionStorage.setItem('vb_src', JSON.stringify({ params: src, landing_url: location.href.slice(0, 1000), referrer: document.referrer && refHost ? document.referrer.slice(0, 1000) : null, touched_at: new Date().toISOString() }));
    }
  } catch (e) {}

  var queue = [], timer = null, lastPath = '';
  function flush() {
    timer = null;
    if (!queue.length) return;
    var batch = queue.splice(0, queue.length);
    try {
      fetch(ENDPOINT, { method: 'POST', keepalive: true, headers: { apikey: KEY, Authorization: 'Bearer ' + KEY, 'Content-Type': 'application/json', Prefer: 'return=minimal' }, body: JSON.stringify(batch) }).catch(function () {});
    } catch (e) {}
  }
  function track(event, props) {
    if (!measure) return;
    var c = consent(), w = innerWidth, anon = null;
    try { if (c && c.analytics === true) anon = localStorage.getItem('vb_id'); } catch (e) {}
    queue.push({ session_id: session(), anon_id: anon, event: event, path: (location.pathname + location.search).slice(0, 300), product_id: null, props: props || {}, referrer_host: refHost,
      utm_source: (params.get('utm_source') || (params.get('gclid') ? 'google-ads' : '') || '').slice(0, 120) || null, utm_campaign: (params.get('utm_campaign') || '').slice(0, 120) || null,
      device: w < 640 ? 'mobile' : w < 1024 ? 'tablet' : 'desktop' });
    if (!timer) timer = setTimeout(flush, 4000);
  }
  function pageView() {
    var here = location.pathname + location.search;
    if (here === lastPath) return;
    lastPath = here;
    track('page_view');
  }
  ['pushState', 'replaceState'].forEach(function (m) {
    var orig = history[m];
    history[m] = function () { var out = orig.apply(this, arguments); setTimeout(pageView, 0); return out; };
  });
  addEventListener('popstate', pageView);
  addEventListener('pagehide', flush);
  pageView();

  /* Přístup za e-mail (T-573, Vítek 15. 12.: hodnota magnetu = přístup do Písanky online).
   * Bez e-mailu jen ukázka: nabídka, přehledy písmen a písmena M, A, L (psaní i tisk). Ostatní písmena a hry
   * zakryje výzva s odkazem na formulář; po odeslání formuláře (nebo odkazem ?pristup=1) se Písanka odemkne
   * na tomhle zařízení (localStorage). Měkký zámek bez účtu, vložená Písanka v aplikaci Vividbooks se nezamyká. */
  var ACCESS_KEY = 'vb_pisanka_pristup';
  var FREE = ['m', 'a', 'l'];
  var embedded = window.parent !== window && params.get('vlozeno') === '1';
  function unlocked() {
    try { return !!localStorage.getItem(ACCESS_KEY); } catch (e) { return false; }
  }
  if (params.get('pristup') === '1') {
    try { localStorage.setItem(ACCESS_KEY, JSON.stringify({ at: new Date().toISOString(), via: 'odkaz' })); } catch (e) {}
    track('pisanka_unlock', { via: 'odkaz' });
  }
  function lockedHere() {
    if (embedded || unlocked()) return false;
    var q = new URLSearchParams(location.search);
    if (q.has('hra')) return true;
    var letter = (q.get('pismeno') || '').toLowerCase();
    return !!letter && FREE.indexOf(letter) < 0;
  }
  function formHref() {
    return FORM_URL + '?z=' + encodeURIComponent((location.pathname + location.search).slice(0, 300));
  }
  function styles() {
    if (document.getElementById('vb-pisanka-st')) return;
    var st = document.createElement('style');
    st.id = 'vb-pisanka-st';
    st.textContent = '#vb-pisanka-cta{position:fixed;z-index:2147483000;right:20px;bottom:20px;display:flex;align-items:center;gap:10px;padding:12px 14px 12px 18px;border-radius:999px;background:#4f46e5;color:#fff;font:600 15px/1.2 system-ui,-apple-system,"Segoe UI",sans-serif;box-shadow:0 10px 30px rgba(30,27,75,.28);text-decoration:none}'
      + '#vb-pisanka-cta:hover{background:#4338ca}#vb-pisanka-cta .x{display:inline-flex;align-items:center;justify-content:center;width:24px;height:24px;border-radius:50%;background:rgba(255,255,255,.18);font-size:14px;line-height:1;cursor:pointer}'
      + '@media (max-width:640px){#vb-pisanka-cta{left:12px;right:12px;bottom:12px;justify-content:space-between;font-size:14px}}'
      + '#vb-pisanka-lock{position:fixed;inset:0;z-index:2147483001;display:flex;align-items:center;justify-content:center;padding:16px;background:rgba(11,11,107,.55);backdrop-filter:blur(3px);font-family:system-ui,-apple-system,"Segoe UI",sans-serif}'
      + '#vb-pisanka-lock .box{max-width:440px;width:100%;background:#fff;border-radius:24px;padding:28px 24px;box-shadow:0 20px 60px rgba(11,11,107,.35);color:#0b0b6b;text-align:center}'
      + '#vb-pisanka-lock h2{margin:0 0 10px;font:700 22px/1.25 inherit;font-family:inherit}#vb-pisanka-lock p{margin:0 0 20px;font-size:16px;line-height:1.5;color:rgba(11,11,107,.75)}'
      + '#vb-pisanka-lock a.go{display:block;padding:15px 18px;border-radius:14px;background:#4f46e5;color:#fff;font-weight:700;font-size:16px;text-decoration:none}#vb-pisanka-lock a.go:hover{background:#4338ca}'
      + '#vb-pisanka-lock button{margin-top:12px;border:0;background:none;color:rgba(11,11,107,.6);font:600 15px inherit;font-family:inherit;cursor:pointer;padding:8px}'
      + '@media print{#vb-pisanka-cta,#vb-pisanka-lock{display:none!important}}';
    document.head.appendChild(st);
  }
  function lock() {
    var el = document.getElementById('vb-pisanka-lock');
    if (!lockedHere()) { if (el) el.remove(); return; }
    if (el) { el.querySelector('a.go').href = formHref(); return; }
    styles();
    el = document.createElement('div');
    el.id = 'vb-pisanka-lock';
    el.setAttribute('role', 'dialog');
    el.setAttribute('aria-modal', 'true');
    el.innerHTML = '<div class="box"><h2>Celá Písanka online zdarma</h2>'
      + '<p>V ukázce si vyzkoušíte písmena M, A a L. Všechna ostatní písmena, hry a tisk listů vám otevřeme zdarma, stačí vyplnit e&#8209;mail.</p>'
      + '<a class="go" href="' + formHref() + '">Otevřít celou Písanku</a>'
      + '<button type="button">Zpět na ukázku</button></div>';
    el.querySelector('a.go').addEventListener('click', function () { track('cta_click', { cta: 'pisanka-zamek' }); flush(); });
    el.querySelector('button').addEventListener('click', function () {
      if (history.length > 1) history.back();
      else location.href = location.pathname;
    });
    document.body.appendChild(el);
    track('pisanka_lock', { pismeno: new URLSearchParams(location.search).get('pismeno') || null, hra: new URLSearchParams(location.search).get('hra') || null });
  }
  ['pushState', 'replaceState'].forEach(function (m) {
    var orig = history[m];
    history[m] = function () { var out = orig.apply(this, arguments); setTimeout(lock, 0); return out; };
  });
  addEventListener('popstate', function () { setTimeout(lock, 0); });

  /* Tlačítko na formulář (jen dokud není odemčeno). */
  function cta() {
    if (document.getElementById('vb-pisanka-cta')) return;
    styles();
    var a = document.createElement('a');
    a.id = 'vb-pisanka-cta';
    a.href = FORM_URL;
    a.innerHTML = '<span>✉️ Celá Písanka zdarma za e&#8209;mail</span><span class="x" role="button" aria-label="Zavřít">✕</span>';
    a.addEventListener('click', function (e) {
      if (e.target && e.target.className === 'x') {
        e.preventDefault();
        a.remove();
        try { sessionStorage.setItem('vb_pisanka_cta_off', '1'); } catch (er) {}
        return;
      }
      a.href = formHref();
      track('cta_click', { cta: 'pisanka-pristup' });
      flush();
    });
    document.body.appendChild(a);
  }
  var off = embedded || window.parent !== window || unlocked();
  try { off = off || sessionStorage.getItem('vb_pisanka_cta_off') === '1'; } catch (e) {}
  function start() { lock(); if (!off) cta(); }
  if (document.body) start(); else addEventListener('DOMContentLoaded', start);
})();
