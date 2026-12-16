import { getSupabaseBrowser } from '../lib/supabaseBrowser';
import { readCookieConsent } from '../lib/cookieConsentStorage';
import { metaClickFields } from './metaPixel';

const ANON_KEY = 'vb_id';
const TOUCHPOINT_FLAG = 'vb_touchpoint_sent';

function getAnonId(): string {
  try {
    let id = localStorage.getItem(ANON_KEY);
    if (!id) {
      id = 'anon_' + Math.random().toString(36).slice(2) + Date.now().toString(36);
      localStorage.setItem(ANON_KEY, id);
    }
    return id;
  } catch {
    return 'anon_' + Math.random().toString(36).slice(2);
  }
}

/**
 * Stejné anonymní ID, jaké nese `marketing_touchpoints.anon_id`. Pokladna ho
 * ukládá k objednávce, aby šel nákup dohledat zpět ke kliknutí z reklamy.
 */
export function getMarketingAnonId(): string {
  return getAnonId();
}

function readParams(): Record<string, string> {
  const p = new URLSearchParams(window.location.search);
  const out: Record<string, string> = {};
  // T-615: i fbclid (klik z reklamy na Metě), ať zdroj přežije procházení webu až k formuláři.
  for (const k of ['gclid', 'gbraid', 'wbraid', 'fbclid', 'utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term']) {
    const v = p.get(k);
    if (v) out[k] = v;
  }
  return out;
}

/* ───────────── Zdroj návštěvy pro žádost o trial (T-339) ─────────────
 *
 * Formulář trialu dřív četl UTM jen z adresy stránky s formulářem. Kdo přišel
 * z newsletteru na /fyzika a pak klikl na „Vyzkoušejte“, zdroj ztratil. Proto si
 * při vstupu na web zapamatujeme UTM / click ID, vstupní stránku a cizí
 * odkazující web: v sessionStorage vždy (jen do zavření záložky), v localStorage
 * na 30 dní jen se souhlasem s marketingovými cookies.
 */
const SOURCE_KEY = 'vb_src';
const SOURCE_TTL_MS = 30 * 86_400_000;

export type VisitSource = {
  params: Record<string, string>;
  landing_url: string | null;
  referrer: string | null;
  touched_at: string;
};

function externalReferrer(): string | null {
  try {
    if (!document.referrer) return null;
    const ref = new URL(document.referrer);
    if (ref.hostname === window.location.hostname || ref.hostname.endsWith('vividbooks.com')) return null;
    return document.referrer.slice(0, 1000);
  } catch {
    return null;
  }
}

function readSource(storage: Storage | undefined): VisitSource | null {
  try {
    const raw = storage?.getItem(SOURCE_KEY);
    if (!raw) return null;
    const v = JSON.parse(raw) as VisitSource;
    if (!v || typeof v !== 'object' || !v.touched_at) return null;
    if (Date.now() - Date.parse(v.touched_at) > SOURCE_TTL_MS) return null;
    return v;
  } catch {
    return null;
  }
}

/**
 * Zapamatuje zdroj návštěvy. Návštěva s UTM nebo click ID přepíše dřívější zdroj
 * (poslední kampaň vyhrává); obyčejné procházení webu ho nemění.
 */
export function rememberVisitSource(): void {
  if (typeof window === 'undefined') return;
  const params = readParams();
  const hasParams = Object.keys(params).length > 0;
  const referrer = externalReferrer();
  const session = readSource(window.sessionStorage);
  if (session && !hasParams) return;
  if (!session && !hasParams && !referrer) {
    // Přímý vstup: vstupní stránku si zapamatujeme, ale dřívější uloženou kampaň nepřepíšeme.
    if (readSource(window.localStorage)) return;
  }
  const v: VisitSource = {
    params,
    landing_url: window.location.href.slice(0, 1000),
    referrer,
    touched_at: new Date().toISOString(),
  };
  try { window.sessionStorage.setItem(SOURCE_KEY, JSON.stringify(v)); } catch { /* ignore */ }
  if (readCookieConsent()?.marketing === true && (hasParams || referrer)) {
    try { window.localStorage.setItem(SOURCE_KEY, JSON.stringify(v)); } catch { /* ignore */ }
  }
}

/**
 * Pole zdroje pro tělo žádosti o trial (snake_case, jak je čte Kabinet).
 * Parametry v aktuální adrese mají přednost před zapamatovanými.
 */
export function visitSourceFields(): Record<string, string | boolean | null> {
  if (typeof window === 'undefined') return {};
  const stored = readSource(window.sessionStorage) ?? readSource(window.localStorage);
  const current = readParams();
  const params = Object.keys(current).length ? current : stored?.params ?? {};
  let anonId: string | null = null;
  try { anonId = localStorage.getItem(ANON_KEY); } catch { /* ignore */ }
  return {
    gclid: params.gclid ?? null,
    gbraid: params.gbraid ?? null,
    wbraid: params.wbraid ?? null,
    utm_source: params.utm_source ?? null,
    utm_medium: params.utm_medium ?? null,
    utm_campaign: params.utm_campaign ?? null,
    utm_content: params.utm_content ?? null,
    utm_term: params.utm_term ?? null,
    anon_id: anonId,
    consent_marketing: readCookieConsent()?.marketing === true,
    referrer: stored?.referrer ?? externalReferrer(),
    landing_url: stored?.landing_url ?? null,
    touched_at: stored?.touched_at ?? null,
    // T-615: klik z Mety (fbclid, cookie _fbc/_fbp) pro Conversions API a k registraci.
    ...metaClickFields({ fbclid: params.fbclid ?? null, touchedAt: Object.keys(current).length ? null : stored?.touched_at ?? null }),
  };
}

export async function captureMarketingTouchpoint(): Promise<void> {
  if (typeof window === 'undefined') return;
  try { rememberVisitSource(); } catch { /* měření nesmí rozbít web */ }
  const params = readParams();
  const hasSignal = params.gclid || params.gbraid || params.wbraid || params.utm_source || params.utm_campaign;
  if (!hasSignal) return;

  // dedupe per session
  try {
    if (sessionStorage.getItem(TOUCHPOINT_FLAG) === '1') return;
  } catch { /* ignore */ }

  const consent = readCookieConsent();
  const anonId = getAnonId();

  try {
    const sb = getSupabaseBrowser();
    await sb.from('marketing_touchpoints').insert({
      anon_id: anonId,
      gclid: params.gclid || null,
      gbraid: params.gbraid || null,
      wbraid: params.wbraid || null,
      utm_source: params.utm_source || null,
      utm_medium: params.utm_medium || null,
      utm_campaign: params.utm_campaign || null,
      utm_content: params.utm_content || null,
      utm_term: params.utm_term || null,
      landing_url: window.location.href.slice(0, 2000),
      referrer: document.referrer ? document.referrer.slice(0, 2000) : null,
      consent_analytics: consent?.analytics === true,
      consent_marketing: consent?.marketing === true,
    });
    try { sessionStorage.setItem(TOUCHPOINT_FLAG, '1'); } catch { /* ignore */ }
  } catch {
    // best-effort; never block page load
  }
}
