/**
 * Meta Conversions API (T-615) — serverová kopie konverzí z webu do Mety.
 *
 * Prohlížeč pošle stejnou událost Pixelem (jen po souhlasu s cookies, Pixel vkládá GTM)
 * se stejným `event_id`; Meta je pak spáruje a započítá jednou (deduplikace).
 *
 * Secrets webového projektu (bez nich se nic neposílá a nic se nerozbije):
 *   META_PIXEL_ID         id datasetu / pixelu (629692971074793)
 *   META_CAPI_TOKEN       přístupový token z Events Manageru → Nastavení → Conversions API
 *   META_TEST_EVENT_CODE  volitelně kód z „Test events“ (události jdou jen do testu, ne do kampaní)
 */

export type MetaClick = {
  /** Cookie `_fbc` nebo složené `fb.1.<ms>.<fbclid>`. */
  fbc?: string | null;
  /** Cookie `_fbp` (existuje jen po souhlasu, když Pixel běží). */
  fbp?: string | null;
  /** Holé fbclid z adresy (ukládá se k registraci, Metě jde jako fbc). */
  fbclid?: string | null;
};

export type MetaEventInput = {
  eventName: string;
  eventId?: string | null;
  email?: string | null;
  firstName?: string | null;
  lastName?: string | null;
  phone?: string | null;
  /** Naše stabilní id člověka (subscriber, e-mail) — zahashuje se. */
  externalId?: string | null;
  click?: MetaClick | null;
  request?: { url?: string | null; ip?: string | null; userAgent?: string | null } | null;
  customData?: Record<string, unknown>;
};

export type MetaSendResult = { ok: boolean; skipped?: string; status?: number; detail?: string };

async function sha256Hex(text: string): Promise<string> {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, '0')).join('');
}

async function hashNorm(value: string | null | undefined, kind: 'text' | 'phone' = 'text'): Promise<string | null> {
  let v = String(value ?? '').trim().toLowerCase();
  if (kind === 'phone') {
    v = v.replace(/[^0-9]/g, '');
    if (v.length === 9) v = `420${v}`;
    else if (v.startsWith('00')) v = v.slice(2);
  }
  return v ? await sha256Hex(v) : null;
}

const SAFE = /^[A-Za-z0-9._\-]+$/;

/** fbc/fbp/fbclid z těla požadavku (přijde z veřejného formuláře → jen bezpečné znaky a rozumná délka). */
export function metaClickFrom(body: Record<string, unknown> | null | undefined): MetaClick {
  const o = body || {};
  const pick = (k: string, max: number) => {
    const s = String(o[k] ?? '').trim();
    return s && s.length <= max && SAFE.test(s) ? s : null;
  };
  const fbclid = pick('fbclid', 500);
  let fbc = pick('fbc', 600);
  if (!fbc && fbclid) fbc = `fb.1.${Date.now()}.${fbclid}`;
  return { fbc, fbp: pick('fbp', 200), fbclid };
}

/** event_id z prohlížeče (UUID nebo podobné), jinak null. */
export function metaEventIdFrom(body: Record<string, unknown> | null | undefined): string | null {
  const s = String((body || {}).metaEventId ?? '').trim();
  return s && s.length <= 100 && SAFE.test(s) ? s : null;
}

export function metaCapiConfigured(): boolean {
  return Boolean(Deno.env.get('META_PIXEL_ID')?.trim() && Deno.env.get('META_CAPI_TOKEN')?.trim());
}

/** Pošle jednu událost do Mety. Nikdy nevyhazuje, čeká nejvýš 3 s. */
export async function sendMetaEvent(input: MetaEventInput): Promise<MetaSendResult> {
  const pixelId = Deno.env.get('META_PIXEL_ID')?.trim();
  const token = Deno.env.get('META_CAPI_TOKEN')?.trim();
  if (!pixelId || !token) return { ok: false, skipped: 'not_configured' };
  try {
    const testCode = Deno.env.get('META_TEST_EVENT_CODE')?.trim();
    const email = String(input.email ?? '').trim().toLowerCase();
    const [em, fn, ln, ph, ext, country] = await Promise.all([
      hashNorm(email),
      hashNorm(input.firstName),
      hashNorm(input.lastName),
      hashNorm(input.phone, 'phone'),
      hashNorm(input.externalId || email || null),
      hashNorm('cz'),
    ]);
    const userData: Record<string, unknown> = {};
    if (em) userData.em = [em];
    if (fn) userData.fn = [fn];
    if (ln) userData.ln = [ln];
    if (ph) userData.ph = [ph];
    if (ext) userData.external_id = [ext];
    if (country) userData.country = [country];
    if (input.click?.fbc) userData.fbc = input.click.fbc;
    if (input.click?.fbp) userData.fbp = input.click.fbp;
    if (input.request?.ip) userData.client_ip_address = input.request.ip;
    if (input.request?.userAgent) userData.client_user_agent = input.request.userAgent;

    const customData: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(input.customData || {})) {
      if (v !== undefined && v !== null && v !== '') customData[k] = v;
    }
    const body = {
      data: [{
        event_name: input.eventName,
        event_time: Math.floor(Date.now() / 1000),
        action_source: 'website',
        ...(input.request?.url ? { event_source_url: input.request.url } : {}),
        ...(input.eventId ? { event_id: input.eventId } : {}),
        user_data: userData,
        custom_data: customData,
      }],
      ...(testCode ? { test_event_code: testCode } : {}),
    };
    const res = await fetch(`https://graph.facebook.com/v24.0/${pixelId}/events?access_token=${encodeURIComponent(token)}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(3000),
    });
    const text = (await res.text()).slice(0, 300);
    if (!res.ok) {
      console.warn('[meta-capi]', input.eventName, res.status, text);
      return { ok: false, status: res.status, detail: text };
    }
    console.log('[meta-capi]', input.eventName, 'ok', input.eventId || '-', testCode ? '(test)' : '', text);
    return { ok: true, status: res.status };
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    console.warn('[meta-capi] threw', input.eventName, msg);
    return { ok: false, detail: msg };
  }
}
