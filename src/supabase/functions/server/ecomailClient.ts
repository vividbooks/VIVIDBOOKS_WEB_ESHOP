/**
 * Ecomail — rozesílání newsletterů (náhrada Mailchimp kampaní).
 * Transakční e-maily sem nepatří (Ecomail je u transakčního API zakazuje posílat s marketingovým obsahem),
 * ty jdou přes Resend — viz supabase/functions/_shared/transactional-mail.ts.
 *
 * Secrets:
 * - ECOMAIL_KEY                (povinný)
 * - ECOMAIL_LIST_NEWSLETTER    ID seznamu odběratelů newsletteru; když chybí a účet má jediný seznam, použije se ten
 * - ECOMAIL_FROM_EMAIL         (default `vitek@vividbooks.com`)
 * - ECOMAIL_FROM_NAME          (default `Vítek Škop z Vividbooks`)
 * - ECOMAIL_REPLY_TO           (default `vitek@vividbooks.com`)
 */

const ECOMAIL_API = 'https://api2.ecomailapp.cz';

export type EcomailList = { id: number; name: string; subscribers?: number };

export function getEcomailKey(): string | null {
  return Deno.env.get('ECOMAIL_KEY')?.trim() || null;
}

export function getEcomailSender(): { fromName: string; fromEmail: string; replyTo: string } {
  return {
    fromName: Deno.env.get('ECOMAIL_FROM_NAME')?.trim() || 'Vítek Škop z Vividbooks',
    fromEmail: Deno.env.get('ECOMAIL_FROM_EMAIL')?.trim() || 'vitek@vividbooks.com',
    replyTo: Deno.env.get('ECOMAIL_REPLY_TO')?.trim() || 'vitek@vividbooks.com',
  };
}

/** Webové rozhraní účtu (subdoména z Ecomailu), pro odkaz z EmailBuilderu. */
export function getEcomailAppBase(): string {
  return (Deno.env.get('ECOMAIL_APP_URL')?.trim() || 'https://vividbooks.ecomailapp.cz').replace(/\/$/, '');
}

async function ecomailFetch(path: string, init: { method?: string; body?: unknown } = {}): Promise<{ ok: boolean; status: number; data: any }> {
  const key = getEcomailKey();
  if (!key) return { ok: false, status: 0, data: { error: 'ECOMAIL_KEY není nastaven' } };
  const res = await fetch(`${ECOMAIL_API}${path}`, {
    method: init.method || 'GET',
    headers: { key, 'Content-Type': 'application/json' },
    ...(init.body !== undefined ? { body: JSON.stringify(init.body) } : {}),
  });
  const text = await res.text();
  let data: any = text;
  try {
    data = text ? JSON.parse(text) : null;
  } catch { /* necháme text */ }
  return { ok: res.ok, status: res.status, data };
}

function errorDetail(r: { status: number; data: any }): string {
  const d = r.data;
  const msg = typeof d === 'string' ? d : JSON.stringify(d?.errors ?? d?.message ?? d);
  return `Ecomail ${r.status}: ${String(msg).slice(0, 300)}`;
}

export async function ecomailListLists(): Promise<EcomailList[]> {
  const r = await ecomailFetch('/lists');
  if (!r.ok) throw new Error(errorDetail(r));
  const rows: any[] = Array.isArray(r.data) ? r.data : Array.isArray(r.data?.data) ? r.data.data : [];
  return rows.map((l) => ({ id: Number(l.id), name: String(l.name || ''), subscribers: l.active_subscribers ?? l.subscribers }));
}

/** ID seznamu newsletteru: secret, jinak jediný seznam v účtu. */
export async function resolveNewsletterListId(): Promise<number> {
  const fromEnv = Number(Deno.env.get('ECOMAIL_LIST_NEWSLETTER')?.trim() || '');
  if (Number.isFinite(fromEnv) && fromEnv > 0) return fromEnv;
  const lists = await ecomailListLists();
  if (lists.length === 1) return lists[0].id;
  const names = lists.map((l) => `${l.id} = ${l.name}`).join(', ') || 'žádné';
  throw new Error(`Nastavte secret ECOMAIL_LIST_NEWSLETTER (ID seznamu). Seznamy v účtu: ${names}`);
}

export type EcomailCampaignInput = {
  title: string;
  subject: string;
  html: string;
  listId: number;
};

/**
 * Založí draft kampaně, nebo aktualizuje existující (pokud ještě neodešla).
 * Odeslání kampaně se dělá v Ecomailu — z webu se nerozesílá.
 */
export async function ecomailUpsertCampaignDraft(
  input: EcomailCampaignInput,
  existingId?: string | number | null,
): Promise<{ id: number; updated: boolean; url: string }> {
  const sender = getEcomailSender();
  const payload = {
    title: input.title.slice(0, 190),
    from_name: sender.fromName,
    from_email: sender.fromEmail,
    reply_to: sender.replyTo,
    subject: input.subject,
    html_text: input.html,
    recepient_lists: [input.listId],
  };
  const url = (id: number) => `${getEcomailAppBase()}/campaigns/edit/${id}`;

  const prevId = Number(existingId);
  if (Number.isFinite(prevId) && prevId > 0) {
    const put = await ecomailFetch(`/campaigns/${prevId}`, { method: 'PUT', body: payload });
    if (put.ok) return { id: prevId, updated: true, url: url(prevId) };
    /* Odeslaná nebo smazaná kampaň → založíme novou. */
    console.log(`[Ecomail] Update kampaně ${prevId} selhal (${errorDetail(put)}) — zakládám novou`);
  }
  const created = await ecomailFetch('/campaigns', { method: 'POST', body: payload });
  if (!created.ok || !created.data?.id) throw new Error(errorDetail(created));
  const id = Number(created.data.id);
  return { id, updated: false, url: url(id) };
}

export async function ecomailSendCampaignTest(campaignId: number, emails: string[]): Promise<void> {
  const r = await ecomailFetch(`/campaigns/${campaignId}/send-test`, { method: 'POST', body: { emails: emails.slice(0, 5) } });
  if (!r.ok) throw new Error(errorDetail(r));
}

/**
 * Přidá odběratele do seznamu newsletteru. Souhlas dal na webu, proto bez double opt-in.
 * Dřív odhlášené kontakty znovu nepřihlašuje (`resubscribe: false`). Tagy neposílá — Ecomail je při
 * `update_existing` přepisuje celé, takže by smazal štítky z dřívějších registrací.
 * Nikdy nevyhazuje — zápis do Ecomailu nesmí shodit registraci.
 */
export async function ecomailSubscribeNewsletter(opts: {
  email: string;
  name?: string;
  source?: string;
}): Promise<{ ok: boolean; skipped?: boolean; detail?: string }> {
  if (!getEcomailKey()) return { ok: false, skipped: true, detail: 'ECOMAIL_KEY není nastaven' };
  try {
    const listId = await resolveNewsletterListId();
    const parts = String(opts.name || '').trim().split(/\s+/).filter(Boolean);
    const r = await ecomailFetch(`/lists/${listId}/subscribe`, {
      method: 'POST',
      body: {
        subscriber_data: {
          email: opts.email,
          ...(parts[0] ? { name: parts[0] } : {}),
          ...(parts.length > 1 ? { surname: parts.slice(1).join(' ') } : {}),
          ...(opts.source ? { source: opts.source.slice(0, 100) } : {}),
        },
        update_existing: true,
        skip_confirmation: true,
        resubscribe: false,
        trigger_autoresponders: true,
      },
    });
    if (!r.ok) {
      console.log(`[Ecomail] subscribe ${opts.email}: ${errorDetail(r)}`);
      return { ok: false, detail: errorDetail(r) };
    }
    return { ok: true };
  } catch (e) {
    const detail = e instanceof Error ? e.message : String(e);
    console.log(`[Ecomail] subscribe ${opts.email}: ${detail}`);
    return { ok: false, detail };
  }
}

/**
 * Odhlásí adresu ze seznamu newsletteru v Ecomailu (stav „odhlášen“, kontakt zůstává).
 * Nikdy nevyhazuje — výpadek Ecomailu nesmí shodit odhlášení u nás.
 */
export async function ecomailUnsubscribeNewsletter(email: string): Promise<{ ok: boolean; skipped?: boolean; detail?: string }> {
  if (!getEcomailKey()) return { ok: false, skipped: true, detail: 'ECOMAIL_KEY není nastaven' };
  try {
    const listId = await resolveNewsletterListId();
    const r = await ecomailFetch(`/lists/${listId}/unsubscribe`, { method: 'DELETE', body: { email } });
    /* 404 = adresa v seznamu není → není co odhlašovat. */
    if (!r.ok && r.status !== 404) {
      console.log(`[Ecomail] unsubscribe ${email}: ${errorDetail(r)}`);
      return { ok: false, detail: errorDetail(r) };
    }
    return { ok: true };
  } catch (e) {
    const detail = e instanceof Error ? e.message : String(e);
    console.log(`[Ecomail] unsubscribe ${email}: ${detail}`);
    return { ok: false, detail };
  }
}

export type EcomailBulkSubscriber = {
  email: string;
  status: 1 | 2 | 4;
  name?: string;
  surname?: string;
  tags?: string[];
  source?: string;
};

/** Ecomail měří délku tagu v bajtech (max 50) — čeština s diakritikou by jinak přetekla. */
function truncateUtf8(value: string, maxBytes: number): string {
  const enc = new TextEncoder();
  let out = value;
  while (out && enc.encode(out).length > maxBytes) out = out.slice(0, -1);
  return out.trim();
}

/**
 * Hromadný zápis (max 3000 na volání, bez double opt-in). Dřív odhlášené neobnovuje.
 * Ecomail při jediné vadné položce (neplatný e-mail, dlouhý tag) odmítne celou dávku s 422 —
 * vadné řádky vyřadíme (u tagů jen tagy) a dávku pošleme znovu.
 */
export async function ecomailSubscribeBulk(
  listId: number,
  input: EcomailBulkSubscriber[],
): Promise<{ inserts: number; rejected: { email: string; reason: string }[] }> {
  let rows = input.slice(0, 3000).map((r) => ({
    ...r,
    ...(r.tags ? { tags: [...new Set(r.tags.map((t) => truncateUtf8(t, 50)).filter(Boolean))] } : {}),
  }));
  const rejected: { email: string; reason: string }[] = [];
  for (let attempt = 0; attempt < 3; attempt++) {
    const r = await ecomailFetch(`/lists/${listId}/subscribe-bulk`, {
      method: 'POST',
      body: { subscriber_data: rows, update_existing: true, resubscribe: false, trigger_autoresponders: false },
    });
    if (r.ok) return { inserts: Number(r.data?.inserts ?? 0), rejected };
    if (r.status !== 422 || !r.data || typeof r.data !== 'object') throw new Error(errorDetail(r));
    const errors = (r.data.errors ?? r.data) as Record<string, Record<string, string[]>>;
    const drop = new Set<number>();
    let touched = false;
    for (const [key, fields] of Object.entries(errors)) {
      const idx = Number(key.match(/^subscriber_data\.(\d+)$/)?.[1]);
      if (!Number.isInteger(idx) || !rows[idx] || !fields || typeof fields !== 'object') continue;
      const fieldNames = Object.keys(fields);
      if (fieldNames.every((f) => f.startsWith('tags'))) {
        const { tags: _drop, ...rest } = rows[idx];
        rows[idx] = rest;
      } else {
        drop.add(idx);
        rejected.push({ email: rows[idx].email, reason: JSON.stringify(fields).slice(0, 200) });
      }
      touched = true;
    }
    if (!touched) throw new Error(errorDetail(r));
    rows = rows.filter((_, i) => !drop.has(i));
  }
  throw new Error('Ecomail subscribe-bulk: dávka neprošla ani po vyřazení vadných řádků');
}

/**
 * Přidá štítek existujícím odběratelům seznamu (T-385, segment pro rozesílku jen na část kontaktů).
 * Nikoho nepřidává ani znovu nepřihlašuje: kdo v seznamu není nebo nemá stav 1 (přihlášen), se přeskočí.
 * Ecomail při zápisu tagy přepisuje celé, proto se nejdřív načtou stávající a štítek se k nim připojí.
 * Max 400 adres na volání (limit běhu Edge funkce), `dryRun` nic nezapíše a vrátí ukázku odpovědi Ecomailu.
 */
export async function ecomailTagSubscribers(
  listId: number,
  emailsIn: string[],
  tagIn: string,
  dryRun: boolean,
): Promise<{ tagged: string[]; already: string[]; skipped: { email: string; reason: string }[]; sample?: unknown }> {
  const tag = truncateUtf8(String(tagIn || '').trim(), 50);
  if (!tag) throw new Error('chybí štítek');
  const emails = [...new Set(emailsIn.map((e) => String(e || '').trim().toLowerCase()).filter((e) => e.includes('@')))].slice(0, 400);
  const tagged: string[] = [];
  const already: string[] = [];
  const skipped: { email: string; reason: string }[] = [];
  let sample: unknown;
  const one = async (email: string) => {
    const g = await ecomailFetch(`/lists/${listId}/subscriber/${encodeURIComponent(email)}`);
    if (sample === undefined) sample = { email, status: g.status, data: g.data };
    if (g.status === 404 || (g.ok && !g.data)) return skipped.push({ email, reason: 'není v seznamu' });
    if (!g.ok) return skipped.push({ email, reason: errorDetail(g) });
    const d = g.data || {};
    const sub = d.subscriber && typeof d.subscriber === 'object' ? d.subscriber : d;
    const state = Number(d.status ?? d.state ?? sub?.lists?.[String(listId)]?.state ?? sub?.lists?.[String(listId)]?.status ?? sub?.status ?? NaN);
    if (state !== 1) return skipped.push({ email, reason: Number.isNaN(state) ? 'neznámý stav' : `stav ${state}` });
    const raw = Array.isArray(sub?.tags) ? sub.tags : Array.isArray(d.tags) ? d.tags : [];
    const current: string[] = raw.map((t: any) => String(typeof t === 'string' ? t : t?.name ?? '')).filter(Boolean);
    if (current.includes(tag)) return already.push(email);
    if (dryRun) return tagged.push(email);
    const u = await ecomailFetch(`/lists/${listId}/update-subscriber`, {
      method: 'PUT',
      body: { email, subscriber_data: { tags: [...current, tag] } },
    });
    if (!u.ok) return skipped.push({ email, reason: errorDetail(u) });
    tagged.push(email);
  };
  for (let i = 0; i < emails.length; i += 4) await Promise.all(emails.slice(i, i + 4).map(one));
  return { tagged, already, skipped, sample };
}

/** Statistiky kampaně: doručení, otevření, prokliky, bounce, odhlášení, spam. */
export async function ecomailCampaignStats(campaignId: number): Promise<Record<string, number>> {
  const r = await ecomailFetch(`/campaigns/${campaignId}/stats`);
  if (!r.ok) throw new Error(errorDetail(r));
  return r.data?.stats ?? r.data ?? {};
}

/**
 * Mailchimp účet je od září 2026 deaktivovaný (API vrací 403 „User Disabled“), newslettery jdou přes Ecomail.
 * Klíč vracíme jen při `MAILCHIMP_ENABLED=1` — jinak všechna volání Mailchimpu jdou do větve „není nastaveno“
 * a registrace nehlásí selhanou integraci.
 */
export function getMailchimpApiKey(): string | undefined {
  const enabled = ['1', 'true'].includes(String(Deno.env.get('MAILCHIMP_ENABLED') || '').trim().toLowerCase());
  return enabled ? Deno.env.get('MAILCHIMP_API_KEY') || undefined : undefined;
}
