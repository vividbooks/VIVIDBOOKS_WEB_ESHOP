/**
 * Meta Pixel + Conversions API (T-615).
 *
 * Konverze (registrace na webinář, žádost o trial) jdou do Mety dvakrát se stejným `event_id`:
 * Pixelem z prohlížeče (jen když ho GTM po souhlasu s cookies načetl — bez `fbq` se nic neposílá)
 * a ze serveru přes Conversions API. Meta je spáruje a započítá jednou.
 */

/** Nové id události pro deduplikaci Pixel × Conversions API. */
export function newMetaEventId(prefix: string): string {
  let id = '';
  try {
    id = crypto.randomUUID();
  } catch {
    id = Math.random().toString(36).slice(2) + Date.now().toString(36);
  }
  return `${prefix}-${id}`;
}

function readCookie(name: string): string | null {
  if (typeof document === 'undefined') return null;
  const m = document.cookie.match(new RegExp(`(?:^|; )${name}=([^;]*)`));
  return m ? decodeURIComponent(m[1]) : null;
}

/**
 * Údaje o kliknutí z Mety pro server: `fbc` (cookie, nebo složené z fbclid a času kliknutí),
 * `fbp` (cookie Pixelu, jen po souhlasu) a holé `fbclid`.
 * `fbclid` a čas bere z adresy, nebo ze zapamatovaného zdroje návštěvy.
 */
export function metaClickFields(stored?: { fbclid?: string | null; touchedAt?: string | null }): Record<string, string | null> {
  if (typeof window === 'undefined') return {};
  let fbclid: string | null = null;
  let clickMs = Date.now();
  try {
    fbclid = new URLSearchParams(window.location.search).get('fbclid');
  } catch { /* ignore */ }
  if (!fbclid && stored?.fbclid) {
    fbclid = stored.fbclid;
    const t = stored.touchedAt ? Date.parse(stored.touchedAt) : NaN;
    if (Number.isFinite(t)) clickMs = t;
  }
  const fbcCookie = readCookie('_fbc');
  const fbc = fbcCookie || (fbclid ? `fb.1.${clickMs}.${fbclid}` : null);
  return {
    fbclid: fbclid ? fbclid.slice(0, 500) : null,
    fbc: fbc ? fbc.slice(0, 600) : null,
    fbp: readCookie('_fbp'),
  };
}

/** Událost Pixelem se zadaným event_id. Bez souhlasu (Pixel nenačtený) nic nedělá. */
export function trackMetaPixel(eventName: string, eventId: string, props: Record<string, unknown> = {}): void {
  try {
    const w = window as unknown as { fbq?: (...args: unknown[]) => void };
    if (typeof w.fbq === 'function') w.fbq('track', eventName, props, { eventID: eventId });
  } catch { /* měření nesmí rozbít formulář */ }
}
