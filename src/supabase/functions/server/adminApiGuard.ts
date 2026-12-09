/**
 * Kontrola přístupu ke všem `/admin/*` cestám backendu e-shopu (make-server-93a20b6f).
 *
 * Dřív měla vlastní kontrolu jen malá část admin cest a mailingová brána pustila každý požadavek
 * bez uživatelského JWT („legacy client“). S veřejným anon klíčem tak šlo číst seznam kontaktů,
 * registrace na webináře, koncepty e-mailů i spouštět rozesílky. Teď middleware v index.tsx
 * vyžaduje u každé admin cesty jedno z:
 *  - JWT přihlášeného admina v `X-User-Access-Token` (allowlist ADMIN_ALLOWED_EMAILS),
 *  - `X-Asistent-Token` botů asistenta (secret ASISTENT_WEB_TOKEN),
 *  - `X-Ecomail-Admin-Token` (secret ECOMAIL_ADMIN_TOKEN),
 *  - `Authorization: Bearer` se service role klíčem nebo cron secretem (server → server).
 *
 * Výjimka: GET/HEAD na kolekce obsahu webu (blog, novinky, webináře, …) — čte je i veřejný web.
 * Zápis do nich hlídá contentWriteGuard.
 *
 * Tenhle soubor je čistá logika bez Deno API, aby ho šlo importovat i z frontendu a z testů.
 */

/** Kolekce obsahu, jejichž GET pod /admin/ čte i veřejný web (BlogContext, NovinkyContext, …). */
export const PUBLIC_ADMIN_READ_PREFIXES = [
  '/admin/webinare',
  '/admin/blog',
  '/admin/novinky',
  '/admin/hero-slidy',
  '/admin/fixed-pages',
  '/admin/predmety',
  '/admin/tabs',
  '/admin/notifikace',
  '/admin/product-bundles',
];

/** Cesta bez `/functions/v1` a prefixu funkce, bez koncových lomítek a s dekódovanými znaky. */
export function normalizeFnPath(pathname: string): string {
  let p = pathname;
  try {
    p = decodeURIComponent(p);
  } catch {
    /* necháme původní */
  }
  p = p.toLowerCase().replace(/\/{2,}/g, '/');
  p = p.replace(/^\/functions\/v1/, '').replace(/^\/make-server-93a20b6f/, '');
  return p.replace(/\/+$/, '');
}

export function isAdminApiPath(pathname: string): boolean {
  const p = normalizeFnPath(pathname);
  return p === '/admin' || p.startsWith('/admin/');
}

function isPublicAdminRead(method: string, p: string): boolean {
  const m = method.toUpperCase();
  if (m !== 'GET' && m !== 'HEAD') return false;
  return PUBLIC_ADMIN_READ_PREFIXES.some((pre) => p === pre || p.startsWith(`${pre}/`));
}

/** Potřebuje požadavek ověření admina / bota / serveru? */
export function needsAdminApiAuth(method: string, pathname: string): boolean {
  if (method.toUpperCase() === 'OPTIONS') return false;
  const p = normalizeFnPath(pathname);
  if (!(p === '/admin' || p.startsWith('/admin/'))) return false;
  return !isPublicAdminRead(method, p);
}

/** Porovnání v konstantním čase (délka se prozradí, obsah ne). */
export function safeEqual(a: string, b: string): boolean {
  const ea = new TextEncoder().encode(a);
  const eb = new TextEncoder().encode(b);
  if (ea.length !== eb.length) return false;
  let diff = 0;
  for (let i = 0; i < ea.length; i++) diff |= ea[i] ^ eb[i];
  return diff === 0;
}

/** Shoduje se token s některým ze serverových tajemství? Prázdná a krátká tajemství se ignorují. */
export function tokenMatchesAnySecret(token: string, secrets: Array<string | undefined | null>): boolean {
  const t = token.trim();
  if (!t) return false;
  return secrets.some((s) => {
    const v = (s ?? '').trim();
    return v.length >= 24 && safeEqual(t, v);
  });
}
