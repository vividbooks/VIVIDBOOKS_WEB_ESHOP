/**
 * Čtení marketingových čísel webu pro boty asistenta (T-339).
 *
 *   GET /asistent/marketing?dni=30
 *
 * Jen čtení. Pustí bota s hlavičkou `X-Asistent-Token` (secret `ASISTENT_WEB_TOKEN`)
 * nebo přihlášeného admina. Vrací souhrn toho, co web už sbírá:
 *  - které napojení je nastavené (Google Ads, Meta, GA4) — klíče samotné nikdy,
 *  - reklamy z `growth_metrics_daily` po kampaních (Google i Meta s prefixem `meta:`);
 *    zkušební data, která Growth Agent zapisuje bez napojení na Google Ads (`mock_*`),
 *    se nepočítají a jen se vykáže jejich počet,
 *  - příchody z kampaní (`marketing_touchpoints`) po zdroji a kampani,
 *  - konverze (`marketing_conversions`) po typu,
 *  - stav Google Ads automatu (rozpočet, poslední běhy) a čekající návrhy Growth Agenta,
 *  - poslední snapshot z Ultra a poslední běhy stahování.
 */
import { hasValidAsistentToken, requireAdminJwt } from '../../../../supabase/functions/_shared/admin-auth.ts';
import { sbService } from './dvpp/shared.ts';
import { gadsConfig } from './googleAdsGrowth.ts';
import * as kv from './growthKv.ts';

type Row = Record<string, any>;

const num = (v: unknown) => (Number.isFinite(Number(v)) ? Number(v) : 0);
const round = (v: number, d = 2) => Math.round(v * 10 ** d) / 10 ** d;

/** Načte všechny řádky dotazu po stránkách (PostgREST vrací nejvýš 1000 naráz). */
async function all(build: (from: number, to: number) => PromiseLike<{ data: Row[] | null; error: { message: string } | null }>): Promise<Row[]> {
  const out: Row[] = [];
  for (let from = 0; from < 50_000; from += 1000) {
    const { data, error } = await build(from, from + 999);
    if (error) throw new Error(error.message);
    out.push(...(data || []));
    if (!data || data.length < 1000) break;
  }
  return out;
}

const lastRuns = async (key: string, n = 3) => (((await kv.get(key)) as Row[] | null) || []).slice(0, n);

export async function buildMarketingSummary(dni: number): Promise<Record<string, unknown>> {
  const sb = sbService();
  const od = new Date(Date.now() - dni * 86_400_000).toISOString().slice(0, 10);
  const odTs = `${od}T00:00:00Z`;

  const [metrics, touchpoints, conversions, proposals] = await Promise.all([
    all((a, b) => sb.from('growth_metrics_daily').select('date,level,campaign_id,campaign_name,impressions,clicks,cost_micros,conversions,conversion_value').eq('level', 'campaign').gte('date', od).range(a, b)),
    all((a, b) => sb.from('marketing_touchpoints').select('created_at,utm_source,utm_medium,utm_campaign,gclid,gbraid,wbraid').gte('created_at', odTs).range(a, b)),
    all((a, b) => sb.from('marketing_conversions').select('type,value,gclid,gbraid,wbraid,utm_campaign,ga4_sent_at,occurred_at').gte('occurred_at', odTs).range(a, b)),
    sb.from('growth_proposals').select('id,type,status,created_at').in('status', ['draft', 'approved']).order('created_at', { ascending: false }).limit(50)
      .then((r) => (r.error ? [] : (r.data as Row[]) || [])),
  ]);

  // Reklamy po kampaních; mock řádky Growth Agenta zvlášť.
  let mockRows = 0;
  const kampane = new Map<string, Row>();
  for (const r of metrics) {
    const id = String(r.campaign_id || '');
    if (id.startsWith('mock_')) { mockRows++; continue; }
    const platforma = id.startsWith('meta:') ? 'meta' : 'google';
    const k = kampane.get(id) || { platforma, kampan: r.campaign_name || id, zobrazeni: 0, kliky: 0, utrata_czk: 0, konverze: 0, hodnota_konverzi: 0, od: r.date, do: r.date };
    k.zobrazeni += num(r.impressions);
    k.kliky += num(r.clicks);
    k.utrata_czk += num(r.cost_micros) / 1_000_000;
    k.konverze += num(r.conversions);
    k.hodnota_konverzi += num(r.conversion_value);
    if (r.date < k.od) k.od = r.date;
    if (r.date > k.do) k.do = r.date;
    kampane.set(id, k);
  }
  const reklamy: Row[] = [...kampane.values()]
    .map((k) => ({ ...k, utrata_czk: round(k.utrata_czk), konverze: round(k.konverze), cena_za_klik_czk: k.kliky ? round(k.utrata_czk / k.kliky) : null }))
    .sort((a, b) => b.utrata_czk - a.utrata_czk) as Row[];
  const soucet = (platforma: string) => {
    const xs = reklamy.filter((k) => k.platforma === platforma);
    return {
      kampani: xs.length,
      zobrazeni: xs.reduce((s, k) => s + k.zobrazeni, 0),
      kliky: xs.reduce((s, k) => s + k.kliky, 0),
      utrata_czk: round(xs.reduce((s, k) => s + k.utrata_czk, 0)),
      konverze: round(xs.reduce((s, k) => s + k.konverze, 0)),
    };
  };

  // Příchody z kampaní po zdroji / médiu / kampani.
  const prichody = new Map<string, Row>();
  for (const t of touchpoints) {
    const zdroj = t.utm_source || (t.gclid || t.gbraid || t.wbraid ? 'google (gclid)' : '(bez utm)');
    const key = `${zdroj}|${t.utm_medium || ''}|${t.utm_campaign || ''}`;
    const p = prichody.get(key) || { zdroj, medium: t.utm_medium || null, kampan: t.utm_campaign || null, navstev: 0 };
    p.navstev++;
    prichody.set(key, p);
  }

  // Konverze po typu.
  const konverze = new Map<string, Row>();
  for (const c of conversions) {
    const k = konverze.get(c.type) || { typ: c.type, pocet: 0, hodnota_czk: 0, s_reklamou: 0, s_utm: 0, odeslano_ga4: 0 };
    k.pocet++;
    k.hodnota_czk += num(c.value);
    if (c.gclid || c.gbraid || c.wbraid) k.s_reklamou++;
    if (c.utm_campaign) k.s_utm++;
    if (c.ga4_sent_at) k.odeslano_ga4++;
    konverze.set(c.type, k);
  }

  const gadsSettings = ((await kv.get('gads:settings')) as Row | null) || {};
  const snapshot = (await kv.get('marketing:snapshot:latest')) as Row | null;

  return {
    obdobi: { od, do: new Date().toISOString().slice(0, 10), dni },
    napojeni: {
      google_ads: !!gadsConfig(),
      meta_ads: !!(Deno.env.get('META_ACCESS_TOKEN')?.trim() && Deno.env.get('META_AD_ACCOUNT_ID')?.trim()),
      ga4: !!(Deno.env.get('GA4_MEASUREMENT_ID')?.trim() && Deno.env.get('GA4_API_SECRET')?.trim()),
    },
    reklamy: {
      google: soucet('google'),
      meta: soucet('meta'),
      kampane: reklamy.slice(0, 40),
      zkusebni_radky_vynechany: mockRows,
    },
    prichody_z_kampani: {
      celkem: touchpoints.length,
      po_zdrojich: [...prichody.values()].sort((a, b) => b.navstev - a.navstev).slice(0, 40),
    },
    konverze: [...konverze.values()].map((k) => ({ ...k, hodnota_czk: round(k.hodnota_czk) })),
    google_ads_automat: {
      denni_rozpocet_czk: num(gadsSettings.dailyBudgetCzk),
      max_cpc_czk: num(gadsSettings.maxCpcCzk) || null,
      kampan: gadsSettings.campaign ?? null,
      posledni_behy: await lastRuns('gads:runs'),
    },
    growth_navrhy_cekaji: proposals.length,
    growth_navrhy: proposals.slice(0, 10),
    snapshot_ultra: snapshot ? { at: snapshot.at ?? snapshot.generatedAt ?? null, data: snapshot } : null,
    behy: {
      google_metriky: await lastRuns('growth:metrics:runs'),
      meta_metriky: await lastRuns('meta:metrics:runs'),
      konverze: await lastRuns('marketing:conversions:runs'),
      offline_konverze: await lastRuns('marketing:offline:runs'),
      snapshot: await lastRuns('marketing:snapshot:runs'),
    },
  };
}

export function registerAsistentMarketingRoutes(app: any): void {
  const handler = async (c: any) => {
    if (!hasValidAsistentToken(c.req.raw)) {
      const gate = await requireAdminJwt(c.req.raw);
      if (gate instanceof Response) return gate;
    }
    const dni = Math.min(Math.max(Math.round(Number(c.req.query('dni')) || 30), 1), 180);
    try {
      return c.json({ ok: true, ...(await buildMarketingSummary(dni)) });
    } catch (e: any) {
      return c.json({ ok: false, error: e?.message || String(e) }, 500);
    }
  };
  app.get('/make-server-93a20b6f/asistent/marketing', handler);
  app.get('/asistent/marketing', handler);
}
