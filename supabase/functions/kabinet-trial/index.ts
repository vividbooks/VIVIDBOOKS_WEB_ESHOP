/**
 * kabinet-trial — most z webu na Kabinet (registr škol a licencí Vividbooks Ultra).
 *
 * Prohlížeč (stránka /vyzkousejte-kabinet) volá tuhle funkci s anon klíčem, funkce
 * doplní tajemství KABINET_SECRET a přepošle žádost na Kabinet:
 *   POST /request  → POST  …/api/registr/hooks/web/trial-request  (založení / prodloužení trialu)
 *   POST /request-atlas → totéž pro kampaň Atlas zeměpisu zdarma (/atlas-zdarma): stejný trial z webu
 *                    (se všemi ochranami) a k němu pilot Zeměpisu do září 2027 (`campaign: 'atlas-zemepis'`)
 *   POST /request-pilot → totéž pro přihlášku k pilotování kterékoli nové řady (/pilotujte-s-nami, T-451):
 *                    trial z webu + pilot Zeměpisu a Dějepisu do září 2027 (`campaign: 'pilot-titulu'`)
 *                    a k tomu zápis přihlášky s vybranými řadami (jako /pilot-signup)
 *   POST /lead     → POST  …/api/registr/hooks/web/lead            (kontakt z lead magnetu, T-573: Písanka online
 *                    → přístup do Písanky online za e-mail; osoba do registru a úkol „Ozvat se“ obchodníkovi, nic dalšího)
 *   POST /ozvete-se → POST …/api/registr/hooks/web/trial-request/:requestId/ozvete-se (T-619: tlačítko
 *                    „Chci, ať se mi ozvete“ u školy, která zkoušela nedávno; teprve pak úkol obchodníkovi)
 *   GET  /check    → GET   …/api/registr/hooks/web/trial-check     (jen stav školy)
 *   POST /pilot-signup → POST …/api/registr/hooks/web/pilot-signup  (přihláška k pilotování nových titulů,
 *                    jen zápis; admin ji vidí v Mozku → Pilotování)
 * Odpověď Kabinetu se vrací beze změny až na kódy školy: ty z veřejného webu nikdy neodejdou
 * (u odmítnutých žádostí a u kontroly stavu se odstraní). Nic jiného funkce nedělá.
 *
 * Secrets: KABINET_SECRET (musí sedět s tajemstvím, které Kabinet ověřuje u
 * `/registr/hooks/web/*` — dnes `REGISTR_MAKE_SECRET`), volitelně KABINET_API_BASE,
 * KABINET_ANON_KEY (anon klíč projektu Ultra, výchozí je veřejný klíč níže).
 * Popis flow: vividbooks-ultra/docs/TRIAL-FLOW.md.
 */
import { resolveAllowedOrigin } from '../_shared/cors.ts';
import { metaClickFrom, metaEventIdFrom, sendMetaEvent } from '../_shared/meta-capi.ts';

const DEFAULT_KABINET_BASE = 'https://qypiuvqglsmxdsnyazih.supabase.co/functions/v1/api/registr/hooks/web';
const DEFAULT_KABINET_ANON =
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InF5cGl1dnFnbHNteGRzbnlhemloIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzA4MjU3NDAsImV4cCI6MjA4NjQwMTc0MH0.lVO7a-wuM2vkqsJcgqvLkthTmrt5g0R3U_Tu0jU7bfY';

function corsHeaders(origin: string | null): Record<string, string> {
  return {
    'Access-Control-Allow-Origin': resolveAllowedOrigin(origin),
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info',
    Vary: 'Origin',
  };
}

function json(body: unknown, status: number, origin: string | null): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', ...corsHeaders(origin) },
  });
}

async function forward(path: string, init: RequestInit, origin: string | null): Promise<Response> {
  const secret = (Deno.env.get('KABINET_SECRET') || '').trim();
  if (!secret) return json({ ok: false, status: 'failed', message: 'KABINET_SECRET není nastavený.' }, 503, origin);
  const base = (Deno.env.get('KABINET_API_BASE') || DEFAULT_KABINET_BASE).replace(/\/+$/, '');
  const anon = (Deno.env.get('KABINET_ANON_KEY') || DEFAULT_KABINET_ANON).trim();
  try {
    const upstream = await fetch(`${base}${path}`, {
      ...init,
      headers: {
        ...(init.headers as Record<string, string> | undefined),
        'x-registr-secret': secret,
        'x-registr-client': 'web',
        apikey: anon,
        Authorization: `Bearer ${anon}`,
      },
      signal: AbortSignal.timeout(45_000),
    });
    let text = await upstream.text();
    // Veřejný web nesmí vydat kódy školy nikomu, kdo jen zná IČO: u odmítnutých žádostí je odstraníme.
    if (path.startsWith('/trial-request')) {
      try {
        const body = JSON.parse(text) as Record<string, unknown>;
        if (body && body.status !== 'created' && body.status !== 'extended') {
          delete body.teacherCode;
          delete body.studentCode;
          if (body.eligibility && typeof body.eligibility === 'object') {
            const elig = body.eligibility as Record<string, unknown>;
            delete elig.teacherCode;
            delete elig.studentCode;
            if (elig.activeTrial && typeof elig.activeTrial === 'object') {
              delete (elig.activeTrial as Record<string, unknown>).teacherCode;
              delete (elig.activeTrial as Record<string, unknown>).studentCode;
            }
          }
          text = JSON.stringify(body);
        }
      } catch {
        // není JSON — pošleme beze změny
      }
    }
    if (path.startsWith('/trial-check')) {
      try {
        const body = JSON.parse(text) as Record<string, unknown>;
        // Kódy zůstanou jen u známé školy bez přístupu (jsou neaktivní; aktivují se až vyplněním formuláře).
        const inactiveCodes = body.status === 'CAN_REGISTER' && body.known === true;
        if (!inactiveCodes) {
          delete body.teacherCode;
          delete body.studentCode;
        }
        if (body.activeTrial && typeof body.activeTrial === 'object') {
          delete (body.activeTrial as Record<string, unknown>).teacherCode;
          delete (body.activeTrial as Record<string, unknown>).studentCode;
        }
        text = JSON.stringify(body);
      } catch {
        // není JSON
      }
    }
    return new Response(text, {
      status: upstream.status,
      headers: { 'content-type': upstream.headers.get('content-type') || 'application/json; charset=utf-8', ...corsHeaders(origin) },
    });
  } catch (error) {
    console.error('[kabinet-trial] upstream failed:', error instanceof Error ? error.message : error);
    return json({ ok: false, status: 'failed', code: 'LEGACY_UNAVAILABLE', message: 'Kabinet neodpovídá, zkuste to prosím za chvíli.' }, 502, origin);
  }
}

/**
 * T-615: po založeném nebo prodlouženém trialu pošle Lead do Mety (Conversions API, stejné event_id
 * jako Pixel v prohlížeči) a zapíše událost `trial_requested` s UTM a fbclid do funnel_events webu.
 * Odmítnuté žádosti (škola už trial nebo předplatné má) se do Mety neposílají — Meta má hledat nové školy.
 * Nikdy neshodí odpověď trialu.
 */
async function afterTrial(req: Request, record: Record<string, unknown>, response: Response, campaign: string): Promise<void> {
  if (record.dryRun === true || !response.ok) return;
  let status = '';
  try {
    const data = await response.clone().json();
    status = data && typeof data === 'object' && typeof (data as Record<string, unknown>).status === 'string' ? String((data as Record<string, unknown>).status) : '';
  } catch {
    return;
  }
  if (status !== 'created' && status !== 'extended') return;
  const str = (v: unknown, max = 200) => { const t = String(v ?? '').trim(); return t ? t.slice(0, max) : null; };
  const email = (str(record.email, 320) || '').toLowerCase();
  const eventId = metaEventIdFrom(record);
  const click = metaClickFrom(record);
  const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || req.headers.get('cf-connecting-ip') || null;
  const tasks: Promise<unknown>[] = [
    sendMetaEvent({
      eventName: 'Lead',
      eventId,
      email,
      firstName: str(record.firstName),
      lastName: str(record.lastName),
      phone: str(record.phone, 40),
      click,
      request: { url: req.headers.get('referer'), ip, userAgent: req.headers.get('user-agent') },
      customData: { content_name: 'trial', content_category: campaign, trial_status: status },
    }),
  ];
  const sbUrl = Deno.env.get('SUPABASE_URL')?.trim();
  const sbKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')?.trim();
  if (sbUrl && sbKey) {
    tasks.push((async () => {
      const buf = email ? await crypto.subtle.digest('SHA-256', new TextEncoder().encode(email)) : null;
      const emailHash = buf ? Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, '0')).join('') : null;
      const meta: Record<string, unknown> = { campaign, trial_status: status };
      if (click.fbclid) meta.fbclid = click.fbclid;
      if (click.fbc) meta.fbc = click.fbc;
      if (eventId) meta.meta_event_id = eventId;
      for (const k of ['gclid', 'utm_term', 'landing_url', 'referrer']) { const v = str(record[k], 500); if (v) meta[k] = v; }
      const r = await fetch(`${sbUrl}/rest/v1/funnel_events`, {
        method: 'POST',
        headers: { apikey: sbKey, Authorization: `Bearer ${sbKey}`, 'Content-Type': 'application/json', Prefer: 'return=minimal' },
        body: JSON.stringify({
          event: 'trial_requested',
          email_hash: emailHash,
          source: str(record.utm_source, 120),
          medium: str(record.utm_medium, 120),
          campaign: str(record.utm_campaign, 120),
          content: str(record.utm_content, 120),
          session_key: str(record.anon_id, 80),
          meta,
        }),
        signal: AbortSignal.timeout(3000),
      });
      if (!r.ok) console.warn('[kabinet-trial] funnel_events', r.status, (await r.text()).slice(0, 200));
    })());
  }
  await Promise.allSettled(tasks);
}

/** Pole jen pro měření (T-615) do Kabinetu neposíláme. */
function withoutMetaFields(record: Record<string, unknown>): Record<string, unknown> {
  const { metaEventId: _e, fbc: _c, fbp: _p, fbclid: _f, ...rest } = record;
  return rest;
}

Deno.serve(async (req) => {
  const origin = req.headers.get('origin');
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: corsHeaders(origin) });

  const url = new URL(req.url);
  // Cesta za názvem funkce: /functions/v1/kabinet-trial/<akce>
  const action = url.pathname.replace(/^.*\/kabinet-trial\/?/, '').replace(/\/+$/, '');

  if (req.method === 'POST' && action === 'request-pilot') {
    let body: unknown = {};
    try {
      body = await req.json();
    } catch {
      return json({ ok: false, status: 'rejected', code: 'INVALID', message: 'Tělo musí být JSON.' }, 400, origin);
    }
    const record = body && typeof body === 'object' ? (body as Record<string, unknown>) : {};
    const { campaign: _campaign, pilot: rawPilot, ...rest } = withoutMetaFields(record);
    const pilot = rawPilot && typeof rawPilot === 'object' ? (rawPilot as Record<string, unknown>) : {};
    const rady = Array.isArray(pilot.series) ? pilot.series.map((s) => String(s)).filter(Boolean).slice(0, 12) : [];
    if (!rady.length) return json({ ok: false, status: 'rejected', code: 'INVALID', message: 'Vyberte aspoň jednu řadu.' }, 400, origin);
    const payload = { ...rest, reason: 'web', campaign: 'pilot-titulu', override: false, dryRun: record.dryRun === true };
    const trial = await forward('/trial-request', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(payload) }, origin);
    if (record.dryRun !== true) {
      // Přihlášku s řadami zapíšeme vždy (admin ji vidí v Mozku → Pilotování); chyba zápisu neshodí odpověď trialu.
      const signup = {
        school: rest.schoolName,
        name: rest.fullName,
        email: rest.email,
        subjects: rady,
        why: pilot.why,
        teaching: pilot.teaching,
        source: pilot.source || '/pilotujte-s-nami',
      };
      try {
        const r = await forward('/pilot-signup', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(signup) }, origin);
        if (!r.ok) console.error('[kabinet-trial] pilot-signup zápis selhal:', r.status, await r.text());
      } catch (error) {
        console.error('[kabinet-trial] pilot-signup zápis selhal:', error instanceof Error ? error.message : error);
      }
    }
    await afterTrial(req, record, trial, 'trial-pilot');
    return trial;
  }

  if (req.method === 'POST' && (action === 'request' || action === 'request-atlas')) {
    let body: unknown = {};
    try {
      body = await req.json();
    } catch {
      return json({ ok: false, status: 'rejected', code: 'INVALID', message: 'Tělo musí být JSON.' }, 400, origin);
    }
    const record = body && typeof body === 'object' ? (body as Record<string, unknown>) : {};
    // Důvod, kampaň ani override si prohlížeč zvolit nesmí — určuje je jen cesta.
    const { campaign: _campaign, ...rest } = withoutMetaFields(record);
    const atlas = action === 'request-atlas';
    // T-619: jen formulář /vyzkousejte. Kabinet pak u školy s přístupem ověří člověka a pošle mu pozvánku mailem.
    const { accessFlow: rawAccessFlow, ...restNoFlow } = rest;
    const accessFlow = !atlas && rawAccessFlow === true;
    const payload = {
      ...restNoFlow,
      ...(accessFlow ? { accessFlow: true } : {}),
      reason: 'web',
      ...(atlas ? { campaign: 'atlas-zemepis' } : {}),
      override: false,
      dryRun: record.dryRun === true,
    };
    const trial = await forward('/trial-request', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(payload) }, origin);
    await afterTrial(req, record, trial, atlas ? 'trial-atlas' : 'trial');
    return trial;
  }

  if (req.method === 'POST' && action === 'ozvete-se') {
    let body: unknown = {};
    try {
      body = await req.json();
    } catch {
      return json({ ok: false, error: 'Tělo musí být JSON.' }, 400, origin);
    }
    const requestId = String((body as Record<string, unknown> | null)?.requestId ?? '').trim();
    if (!/^[0-9a-f-]{36}$/i.test(requestId)) return json({ ok: false, error: 'invalid_request' }, 400, origin);
    return forward(`/trial-request/${requestId}/ozvete-se`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' }, origin);
  }

  if (req.method === 'POST' && action === 'pilot-signup') {
    let body: unknown = {};
    try {
      body = await req.json();
    } catch {
      return json({ success: false, error: 'Tělo musí být JSON.' }, 400, origin);
    }
    const r = body && typeof body === 'object' ? (body as Record<string, unknown>) : {};
    // Skryté pole proti robotům: vyplněné = tváříme se, že je hotovo, a nic neposíláme.
    if (typeof r.website === 'string' && r.website.trim()) return json({ success: true }, 200, origin);
    const payload = {
      school: r.school,
      name: r.name,
      email: r.email,
      subjects: Array.isArray(r.subjects) ? r.subjects : [],
      why: r.why,
      teaching: r.teaching,
      source: r.source,
    };
    return forward('/pilot-signup', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(payload) }, origin);
  }

  if (req.method === 'POST' && action === 'lead') {
    let body: unknown = {};
    try {
      body = await req.json();
    } catch {
      return json({ ok: false, error: 'Tělo musí být JSON.' }, 400, origin);
    }
    const r = body && typeof body === 'object' ? (body as Record<string, unknown>) : {};
    // Skryté pole proti robotům: vyplněné = tváříme se, že je hotovo, a nic neposíláme.
    if (typeof r.website === 'string' && r.website.trim()) return json({ ok: true }, 200, origin);
    // Magnet určuje jen prohlížeč z pevného seznamu; Kabinet ho stejně ověří.
    const keys = ['magnet', 'name', 'email', 'schoolName', 'ico', 'teaching', 'consent', 'page', 'utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term', 'gclid', 'referrer', 'landing_url', 'anon_id'];
    const payload = Object.fromEntries(keys.filter((k) => k in r).map((k) => [k, r[k]]));
    return forward('/lead', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(payload) }, origin);
  }

  if (req.method === 'GET' && action === 'check') {
    const params = new URLSearchParams();
    for (const key of ['ico', 'email', 'teacherCode']) {
      const value = (url.searchParams.get(key) || '').trim();
      if (value) params.set(key, value);
    }
    if (![...params.keys()].length) return json({ ok: false, message: 'Zadejte IČO nebo e-mail.' }, 400, origin);
    return forward(`/trial-check?${params.toString()}`, { method: 'GET' }, origin);
  }

  return json({ ok: false, message: 'Neznámá akce. Použij POST /request, POST /request-atlas, POST /request-pilot, POST /ozvete-se, POST /lead nebo GET /check.' }, 404, origin);
});
