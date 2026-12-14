import { hasValidCookieConsent, readCookieConsent } from '@/lib/cookieConsentStorage';

/**
 * Microsoft Clarity — nahrávky relací a heatmapy (T-534).
 *
 * Pravidla:
 * - Skript se načte AŽ po souhlasu s analytickými cookies (naše cookie lišta, ne GTM).
 *   Po odvolání souhlasu: Clarity dostane `consentv2` denied + `consent(false)` (smaže své cookies a přestane nahrávat).
 * - Formulářová pole a osobní údaje maskujeme (`data-clarity-mask="true"`), soukromé stránky
 *   (admin, pokladna, objednávky, certifikáty, studenti…) se nenahrávají vůbec (`stop`).
 * - ID projektu: VITE_CLARITY_ID. Když proměnná není nastavená, použije se veřejné ID projektu
 *   „Vividbooks web“ jen na produkční doméně (vividbooks.com). Prázdná hodnota = vypnuto.
 *   Lokální zkouška: ?clarity=1 v adrese (jen pro tuto záložku).
 */

const DEFAULT_PROJECT_ID = 'zsuhlbsaxs';
const PRODUCTION_HOSTS = new Set(['www.vividbooks.com', 'vividbooks.com']);
const DEBUG_KEY = 'vb_clarity_debug';

type ClarityFn = ((...args: unknown[]) => void) & { q?: unknown[][] };

declare global {
  interface Window {
    clarity?: ClarityFn;
  }
}

/** Cesty, které se nenahrávají (osobní údaje, platby, interní nástroje). */
const PRIVATE_PATH_PREFIXES = [
  '/admin',
  '/pokladna',
  '/platit',
  '/objednat',
  '/objednavka',
  '/skoleni/certifikat',
  '/webinar-dotaznik-vysledky',
  '/studenti',
  '/odhlaseni-z-newsletteru',
];

export function isPrivatePath(pathname: string): boolean {
  if (/^\/webinar\/[^/]+\/certifikat/.test(pathname)) return true;
  return PRIVATE_PATH_PREFIXES.some((p) => pathname === p || pathname.startsWith(`${p}/`));
}

function debugEnabled(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const q = new URLSearchParams(window.location.search).get('clarity');
    if (q === '1') sessionStorage.setItem(DEBUG_KEY, '1');
    if (q === '0') sessionStorage.removeItem(DEBUG_KEY);
    return sessionStorage.getItem(DEBUG_KEY) === '1';
  } catch {
    return false;
  }
}

export function getClarityProjectId(): string | null {
  const fromEnv = import.meta.env.VITE_CLARITY_ID;
  if (typeof fromEnv === 'string') return fromEnv.trim() || null;
  if (typeof window === 'undefined') return null;
  if (PRODUCTION_HOSTS.has(window.location.hostname) || debugEnabled()) return DEFAULT_PROJECT_ID;
  return null;
}

let loaded = false;
let stopped = false;
/**
 * Značky a události z doby před souhlasem (např. UTM při vstupu). Zůstávají jen v paměti záložky;
 * do Clarity odejdou, až když člověk analytické cookies povolí. Při odmítnutí se zahodí.
 */
let pending: unknown[][] = [];
const PENDING_MAX = 40;

function hasAnalyticsConsent(): boolean {
  const c = readCookieConsent();
  return !!c && hasValidCookieConsent() && c.analytics === true;
}

function call(...args: unknown[]): void {
  if (!loaded) {
    if (args[0] === 'event' || args[0] === 'set') {
      if (pending.length < PENDING_MAX) pending.push(args);
    }
    return;
  }
  if (typeof window.clarity !== 'function') return;
  try {
    window.clarity(...args);
  } catch {
    /* Clarity nesmí nikdy rozbít web */
  }
}

function injectScript(projectId: string): void {
  const w = window;
  if (typeof w.clarity !== 'function') {
    const stub: ClarityFn = function (...args: unknown[]) {
      (stub.q = stub.q || []).push(args);
    };
    w.clarity = stub;
  }
  const s = document.createElement('script');
  s.async = true;
  s.src = `https://www.clarity.ms/tag/${encodeURIComponent(projectId)}`;
  s.dataset.vbClarity = '1';
  document.head.appendChild(s);
}

/**
 * Srovná stav Clarity se souhlasem. Volá se po startu, po změně souhlasu a ze storage eventu.
 */
export function syncClarityWithConsent(): void {
  if (typeof window === 'undefined') return;
  const projectId = getClarityProjectId();
  if (!projectId) return;

  if (hasAnalyticsConsent()) {
    const first = !loaded;
    if (first) {
      injectScript(projectId);
      loaded = true;
    }
    call('consentv2', { ad_Storage: 'denied', analytics_Storage: 'granted' });
    call('consent');
    if (first) {
      const q = pending;
      pending = [];
      for (const args of q) call(...args);
    }
    setClarityTag('souhlas_marketing', readCookieConsent()?.marketing ? 'ano' : 'ne');
    return;
  }

  if (loaded) {
    call('consentv2', { ad_Storage: 'denied', analytics_Storage: 'denied' });
    call('consent', false);
  } else if (readCookieConsent()) {
    pending = []; // člověk se rozhodl a analytické odmítl
  }
}

/** Při změně stránky: soukromé stránky nenahrávat. */
export function onClarityRoute(pathname: string): void {
  if (!loaded) {
    if (!isPrivatePath(pathname)) setClarityTag('stranka', pathname);
    return;
  }
  if (isPrivatePath(pathname)) {
    if (!stopped) {
      call('stop');
      stopped = true;
    }
    return;
  }
  if (stopped) {
    call('start');
    stopped = false;
  }
  setClarityTag('stranka', pathname);
}

export function clarityEvent(name: string): void {
  call('event', name);
}

export function setClarityTag(key: string, value: string | string[]): void {
  const clean = (v: string) => v.replace(/[^\s@]+@[^\s@]+/g, '[e-mail]').slice(0, 120);
  call('set', key, Array.isArray(value) ? value.map(clean) : clean(value));
}

/** Upřednostní nahrávku relace (Clarity jinak při velkém provozu vzorkuje). */
export function clarityUpgrade(reason: string): void {
  call('upgrade', reason);
}

/** Pro testy. */
export function __resetClarityForTests(): void {
  loaded = false;
  stopped = false;
  pending = [];
}
