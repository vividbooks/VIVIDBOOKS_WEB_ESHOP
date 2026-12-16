/**
 * Anonymní měření chování na webu → tabulka `web_events` (vyhodnocuje marketingový agent).
 *
 * - Bez cookies a osobních údajů: session_id platí jen pro jednu návštěvu (sessionStorage),
 *   anon_id (vb_id) se přidá jen se souhlasem s analytickými cookies.
 * - Události se posílají po dávkách (každé 4 s a při odchodu ze stránky přes fetch keepalive).
 * - Admin, náhledy a lokální vývoj se neměří.
 */
import { projectId, publicAnonKey } from './supabase/info';
import { readCookieConsent } from '../lib/cookieConsentStorage';
import { AB_TRIAL_CTA_ACTIVE, getTrialCtaVariant } from '../lib/abTrialCta';

type WebEvent = {
  event: string;
  path: string;
  product_id?: string | null;
  props?: Record<string, unknown>;
};

const ENDPOINT = `https://${projectId}.supabase.co/rest/v1/web_events`;
const SESSION_KEY = 'vb_session';
const queue: Record<string, unknown>[] = [];
let flushTimer: number | null = null;
let disabled = false;
let pageStart = 0;
let maxScroll = 0;
let currentPath = '';
let currentProductId: string | null = null;
let scrollMarks = new Set<number>();

function enabled(): boolean {
  if (disabled || typeof window === 'undefined') return false;
  const host = window.location.hostname;
  if (!/vividbooks\.com$/i.test(host) && !(window as any).__VB_ANALYTICS_DEBUG) return false;
  const path = window.location.pathname;
  if (path.startsWith('/admin') || new URLSearchParams(window.location.search).has('embed')) return false;
  if (navigator.webdriver) return false;
  return true;
}

function sessionId(): string {
  try {
    let id = sessionStorage.getItem(SESSION_KEY);
    if (!id) {
      id = Math.random().toString(36).slice(2, 12) + Date.now().toString(36);
      sessionStorage.setItem(SESSION_KEY, id);
    }
    return id;
  } catch {
    return 'nostore' + Math.random().toString(36).slice(2, 10);
  }
}

function device(): 'mobile' | 'tablet' | 'desktop' {
  const w = window.innerWidth;
  return w < 640 ? 'mobile' : w < 1024 ? 'tablet' : 'desktop';
}

let firstTouch: { referrer_host: string | null; utm_source: string | null; utm_campaign: string | null } | null = null;
function touch() {
  if (firstTouch) return firstTouch;
  const p = new URLSearchParams(window.location.search);
  let ref: string | null = null;
  try {
    const r = document.referrer ? new URL(document.referrer).hostname : '';
    ref = r && !/vividbooks\.com$/i.test(r) ? r.slice(0, 120) : null;
  } catch { /* nic */ }
  firstTouch = {
    referrer_host: ref,
    utm_source: p.get('utm_source')?.slice(0, 120) || (p.get('gclid') ? 'google-ads' : null),
    utm_campaign: p.get('utm_campaign')?.slice(0, 120) || null,
  };
  return firstTouch;
}

function anonId(): string | null {
  try {
    if (readCookieConsent()?.analytics !== true) return null;
    return localStorage.getItem('vb_id');
  } catch {
    return null;
  }
}

export function trackWebEvent(e: WebEvent): void {
  if (!enabled()) return;
  const t = touch();
  // A/B test „Vyzkoušet zdarma“: varianta návštěvníka u každé události (jen písmeno A/B).
  const ab = AB_TRIAL_CTA_ACTIVE ? getTrialCtaVariant() : null;
  const props = ab && e.props?.ab === undefined ? { ...(e.props ?? {}), ab } : e.props ?? {};
  queue.push({
    session_id: sessionId(),
    anon_id: anonId(),
    event: e.event,
    path: (e.path || window.location.pathname).slice(0, 300),
    product_id: e.product_id ?? currentProductId ?? null,
    props,
    referrer_host: t.referrer_host,
    utm_source: t.utm_source,
    utm_campaign: t.utm_campaign,
    device: device(),
  });
  if (queue.length >= 20) flush();
  else if (flushTimer == null) flushTimer = window.setTimeout(flush, 4000);
}

function flush(): void {
  if (flushTimer != null) {
    clearTimeout(flushTimer);
    flushTimer = null;
  }
  if (!queue.length) return;
  const batch = queue.splice(0, queue.length);
  try {
    fetch(ENDPOINT, {
      method: 'POST',
      keepalive: true,
      headers: {
        apikey: publicAnonKey,
        Authorization: `Bearer ${publicAnonKey}`,
        'Content-Type': 'application/json',
        Prefer: 'return=minimal',
      },
      body: JSON.stringify(batch),
    })
      .then((r) => {
        // Tabulka ještě neexistuje / zakázáno → přestat posílat.
        if (r.status === 404 || r.status === 401 || r.status === 403) disabled = true;
      })
      .catch(() => { /* best-effort */ });
  } catch { /* best-effort */ }
}

function leavePage(): void {
  if (!currentPath) return;
  trackWebEvent({
    event: 'page_leave',
    path: currentPath,
    product_id: currentProductId,
    props: { ms: Math.min(Date.now() - pageStart, 30 * 60 * 1000), scroll: maxScroll },
  });
}

function onScroll(): void {
  const doc = document.documentElement;
  const max = doc.scrollHeight - window.innerHeight;
  const pct = max > 0 ? Math.round((window.scrollY / max) * 100) : 100;
  if (pct > maxScroll) maxScroll = Math.min(100, pct);
  for (const mark of [50, 90]) {
    if (maxScroll >= mark && !scrollMarks.has(mark)) {
      scrollMarks.add(mark);
      trackWebEvent({ event: 'scroll', path: currentPath, props: { depth: mark } });
    }
  }
}

/** Volat při každé změně stránky (SPA). */
export function trackPageView(path: string): void {
  if (!enabled()) return;
  if (path === currentPath) return;
  leavePage();
  currentPath = path;
  currentProductId = null;
  pageStart = Date.now();
  maxScroll = 0;
  scrollMarks = new Set();
  trackWebEvent({ event: 'page_view', path });
}

/** Produktová stránka ohlásí id produktu, aby se k němu vázaly další události. */
export function setCurrentProduct(productId: string | null): void {
  currentProductId = productId;
}

const CTA_PATTERNS: Array<[RegExp, string]> = [
  [/\/vyzkousejte|vyzkoušet|vyzkoušejte/i, 'trial'],
  [/flipbook|listovat|prolistovat|ukázk|ukazka|\/ukazka\//i, 'preview'],
  [/do košíku|přidat do košíku/i, 'cart'],
  [/objednat|koupit|předplat/i, 'buy'],
  [/registr|přihlásit se na webinář/i, 'register'],
];

function onClick(ev: MouseEvent): void {
  const el = (ev.target as HTMLElement | null)?.closest('a, button, [role="button"]') as HTMLElement | null;
  if (!el) return;
  const label = (el.getAttribute('aria-label') || el.innerText || '').replace(/\s+/g, ' ').trim().slice(0, 80);
  const href = el instanceof HTMLAnchorElement ? el.getAttribute('href') || '' : '';
  const hay = `${label} ${href}`;
  const kind = CTA_PATTERNS.find(([re]) => re.test(hay))?.[1];
  if (!kind) return;
  trackWebEvent({ event: kind === 'preview' ? 'preview_open' : 'click_cta', path: currentPath || window.location.pathname, props: { kind, label, href: href.slice(0, 200) } });
}

let installed = false;
/** Jednou při startu aplikace. */
export function installWebAnalytics(): void {
  if (installed || typeof window === 'undefined') return;
  installed = true;
  window.addEventListener('scroll', onScroll, { passive: true });
  document.addEventListener('click', onClick, { capture: true });
  window.addEventListener('pagehide', () => { leavePage(); flush(); });
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') flush(); });
}

const SCHOOL_STEP_NAMES: Record<string, string> = {
  school_order_step2: 'school_order_counts',
  school_order_step3: 'school_order_details',
  school_order_step4: 'school_order_shipping',
  school_order_step5: 'school_order_payment',
  school_order_step6: 'school_order_confirm',
};

/** Zrcadlení e-commerce událostí z dataLayer (view_content, add_to_cart, checkout, purchase). */
export function mirrorEcommerceEvent(payload: Record<string, any>): void {
  const raw = String(payload?.event || '');
  if (!/^(view_content|add_to_cart|begin_checkout|add_shipping_info|add_payment_info|purchase|checkout_[a-z0-9_]+|school_order_[a-z0-9_]+)$/.test(raw)) return;
  /* RLS web_events pouští jen názvy ^[a-z_]{2,40}$ — číslo kroku by shodilo celou dávku. */
  const name = SCHOOL_STEP_NAMES[raw] ?? raw;
  if (!/^[a-z_]{2,40}$/.test(name)) return;
  const item = payload?.ecommerce?.items?.[0];
  trackWebEvent({
    event: name,
    path: currentPath || window.location.pathname,
    // na produktové stránce známe id z katalogu; v košíku je item_id (id nebo ISBN z feedu)
    product_id: (name === 'view_content' && currentProductId) || (item?.item_id ? String(item.item_id).slice(0, 80) : currentProductId),
    props: {
      value: payload?.ecommerce?.value ?? null,
      items: payload?.ecommerce?.items?.length ?? null,
      ...(payload?.checkout_option ? { option: String(payload.checkout_option).slice(0, 60) } : {}),
    },
  });
}

/**
 * Kontakt z lead magnetu (Písanka, Atlas zdarma) pro reklamy: Meta pixel `Lead` (pixel 629692971074793 vkládá GTM,
 * jen po souhlasu s cookies – bez `fbq` se nic neposílá) a událost `lead_magnet_submit` do dataLayer pro GTM/Google.
 * Kampaň na Metě od ledna 2027 optimalizuje na tuto konverzi.
 */
export function trackLeadConversion(magnet: string, props: Record<string, string> = {}): void {
  try {
    const w = window as unknown as { fbq?: (...args: unknown[]) => void; dataLayer?: unknown[] };
    if (typeof w.fbq === 'function') w.fbq('track', 'Lead', { content_name: magnet, ...props });
    w.dataLayer = w.dataLayer ?? [];
    w.dataLayer.push({ event: 'lead_magnet_submit', magnet, ...props });
  } catch {
    /* měření nesmí rozbít formulář */
  }
}
