#!/usr/bin/env node
/**
 * Audit webu Vividbooks — produkční stránky ze sitemap + katalog produktů.
 * Výstup: scripts/web-audit/out/audit-<datum>.json a latest.json, souhrn latest.md.
 * --upload nahraje výsledek do KV přes /admin/web-audit (hlavička Authorization z ADMIN_JWT).
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.join(HERE, 'out');
const SITE = process.env.AUDIT_SITE || 'https://www.vividbooks.com';
const PROJECT = 'iekkundgizzdbmkzatdl';
const EDGE = `https://${PROJECT}.supabase.co/functions/v1/make-server-93a20b6f`;
const INFO = fs.readFileSync(path.join(HERE, '../../src/utils/supabase/info.tsx'), 'utf8');
const ANON = (INFO.match(/publicAnonKey\s*=\s*['"]([^'"]+)/) || [])[1];
const TODAY = new Date();

const findings = [];
const add = (f) => findings.push({ severity: 'důležité', ...f });

async function get(url, opts = {}) {
  for (let i = 0; i < 3; i++) {
    try {
      const ctrl = new AbortController();
      const t = setTimeout(() => ctrl.abort(), 30000);
      const res = await fetch(url, { ...opts, signal: ctrl.signal, redirect: 'follow' });
      clearTimeout(t);
      return res;
    } catch (e) {
      if (i === 2) return { ok: false, status: 0, text: async () => '', json: async () => null, error: String(e) };
      await new Promise((r) => setTimeout(r, 1500 * (i + 1)));
    }
  }
}

async function pool(items, n, fn) {
  const out = [];
  let i = 0;
  await Promise.all(
    Array.from({ length: n }, async () => {
      while (i < items.length) {
        const k = i++;
        out[k] = await fn(items[k], k);
      }
    }),
  );
  return out;
}

const stripDiacritics = (s) => s.normalize('NFD').replace(/\p{M}/gu, '');
const hasCzechDiacritics = (s) => /[áčďéěíňóřšťúůýž]/i.test(s);
const MONTHS = { leden: 0, ledna: 0, lednu: 0, únor: 1, února: 1, únoru: 1, březen: 2, března: 2, březnu: 2, duben: 3, dubna: 3, dubnu: 3, květen: 4, května: 4, květnu: 4, červen: 5, června: 5, červnu: 5, červenec: 6, července: 6, červenci: 6, srpen: 7, srpna: 7, srpnu: 7, září: 8, říjen: 9, října: 9, říjnu: 9, listopad: 10, listopadu: 10, prosinec: 11, prosince: 11, prosinci: 11 };
const PLACEHOLDER = /\[(CENA|TEXT|DOPLNIT|TODO)\]|\bTODO\b|lorem ipsum|xxx+/i;
const TYPOS = [
  [/Bousov/g, 'Bonusov'],
  [/Pracocn/g, 'Pracovn'],
  [/Učebncie/g, 'Učebnice'],
];

// ── Katalog produktů ─────────────────────────────────────────────
async function auditProducts() {
  const res = await get(`${EDGE}/products`, { headers: { Authorization: `Bearer ${ANON}` } });
  const data = res.ok ? await res.json() : null;
  const products = Array.isArray(data?.products) ? data.products : [];
  if (!products.length) {
    add({ severity: 'kritické', rule: 'katalog-nedostupny', area: 'katalog', title: 'Katalog produktů se nepodařilo načíst', detail: `HTTP ${res.status}` });
    return products;
  }
  for (const p of products) {
    const name = String(p.name || '').trim();
    const where = { area: 'produkt', productId: p.id, product: name, category: p.category, hidden: !!p.hideFromCatalog };
    const physical = p.type === 'workbook' || p.type === 'merch';
    const price = String(p.price ?? '').trim();
    const hiddenNote = p.hideFromCatalog ? ' (skrytý titul)' : '';

    if (physical && (!price || PLACEHOLDER.test(price) || !p.priceAmount)) {
      add({ ...where, severity: p.hideFromCatalog ? 'důležité' : 'kritické', rule: 'cena-chybi', title: `Chybí cena: ${name}${hiddenNote}`, detail: `price=${JSON.stringify(p.price)}`, fix: 'Doplnit cenu v adminu (Produkty).' });
    }
    if ((p.type === 'license' || p.type === 'online') && /zdarma/i.test(price) && /rozšířený|všechny digitální/i.test(name)) {
      add({ ...where, rule: 'zdarma-u-placeneho', title: `„Zdarma“ jako cena placené licence: ${name}`, detail: `price=${JSON.stringify(p.price)}`, fix: 'U školní licence uvést „Cena podle počtu žáků“, ne „Zdarma“.' });
    }
    if (!p.hideFromCatalog && !String(p.image || '').trim()) {
      add({ ...where, severity: 'kritické', rule: 'obrazek-chybi', title: `Veřejný produkt bez obrázku: ${name}` });
    }
    const desc = String(p.description || '').replace(/<[^>]+>/g, ' ').trim();
    if (!p.hideFromCatalog && desc.length < 120) {
      add({ ...where, rule: 'popis-kratky', title: `Krátký nebo chybějící popis: ${name}`, detail: `${desc.length} znaků`, fix: 'Doplnit popis: co to je, pro koho, co obsahuje, čím se liší od jiných řad.' });
    }
    for (const [field, val] of Object.entries({ name, description: desc, note: p.note, obsah: p.obsah })) {
      if (val && PLACEHOLDER.test(String(val)) && !(field === 'name')) {
        add({ ...where, rule: 'zastupny-text', title: `Zástupný text v poli ${field}: ${name}`, detail: String(val).match(PLACEHOLDER)?.[0] });
      }
      for (const [re, good] of TYPOS) {
        if (val && re.test(String(val))) add({ ...where, severity: 'drobnost', rule: 'preklep', title: `Překlep v poli ${field}: ${name}`, detail: `${String(val).match(re)?.[0]} → ${good}` });
      }
    }
    if (physical && p.type === 'workbook' && !p.hideFromCatalog) {
      const missing = ['pocetStranek', 'format', 'isbn', 'rokVydani'].filter((k) => !String(p[k] ?? '').trim());
      if (missing.length) add({ ...where, severity: 'drobnost', rule: 'specifikace-neuplna', title: `Neúplná specifikace: ${name}`, detail: `chybí ${missing.join(', ')}` });
    }
    // zastaralé termíny v textech produktu
    const productText = [desc, p.note, p.poznamka, p.availabilityDisplay, p.dolozka].filter(Boolean).map(String).join(' ');
    for (const m of productText.matchAll(/\b(?:do|od|platí do|nejpozději do)\s+(\d{1,2})\.\s*(\d{1,2})\.\s*(20\d\d)/gi)) {
      if (new Date(Number(m[3]), Number(m[2]) - 1, Number(m[1])) < TODAY) {
        add({ ...where, rule: 'zastaraly-termin', title: `Prošlý termín v textu produktu: ${name}`, detail: m[0] });
        break;
      }
    }
    for (const m of productText.matchAll(/\b(připravujeme|chystáme|brzy|vyjde|vychází)\b[^.]{0,60}\b(20\d\d)\b/gi)) {
      if (Number(m[2]) < TODAY.getFullYear()) {
        add({ ...where, rule: 'zastaraly-slib', title: `Slib do minulosti v textu produktu: ${name}`, detail: m[0] });
        break;
      }
    }
    // prošlý štítek dostupnosti
    const note = String(p.note || '');
    const m = note.match(/dostupn\S*\s+(?:v|od)\s+([a-zá-ž]+)\s+(\d{4})/i);
    if (m && MONTHS[m[1].toLowerCase()] != null) {
      const until = new Date(Number(m[2]), MONTHS[m[1].toLowerCase()] + 1, 1);
      if (until < TODAY) add({ ...where, rule: 'dostupnost-prosla', title: `Prošlý štítek dostupnosti: ${name}`, detail: note, fix: 'Ověřit, zda je titul už skladem, a štítek odstranit nebo posunout.' });
    }
  }
  // ── Hloubková kontrola údajů (ISBN, sourozenci, formáty) ───────
  const live = products.filter((p) => !p.unpublished);
  const isbnValid = (raw) => {
    const d = String(raw).replace(/[^0-9X]/gi, '');
    if (d.length === 13) { let t = 0; for (let i = 0; i < 12; i++) t += Number(d[i]) * (i % 2 ? 3 : 1); return (10 - (t % 10)) % 10 === Number(d[12]); }
    if (d.length === 10) { let t = 0; for (let i = 0; i < 10; i++) t += (d[i].toUpperCase() === 'X' ? 10 : Number(d[i])) * (10 - i); return t % 11 === 0; }
    return false;
  };
  const isbnSeen = new Map();
  for (const p of live) {
    const name = String(p.name || '').trim();
    const where = { area: 'produkt', productId: p.id, product: name, category: p.category, hidden: !!p.hideFromCatalog };
    if (p.type === 'workbook') {
      const isbn = String(p.isbn || '').trim();
      if (!isbn) add({ ...where, rule: 'isbn-chybi', title: `Chybí ISBN: ${name}` });
      else {
        if (!isbnValid(isbn)) add({ ...where, severity: 'kritické', rule: 'isbn-neplatne', title: `Neplatné ISBN (kontrolní číslice): ${name}`, detail: isbn });
        const key = isbn.replace(/[^0-9X]/gi, '');
        isbnSeen.set(key, [...(isbnSeen.get(key) || []), name]);
      }
      const year = Number(p.rokVydani);
      if (p.rokVydani && !(year >= 2015 && year <= TODAY.getFullYear() + 1)) add({ ...where, rule: 'rok-podezrely', title: `Podezřelý rok vydání ${p.rokVydani}: ${name}` });
      const pages = Number(String(p.pocetStranek || '').replace(/\D/g, ''));
      if (p.pocetStranek && !(pages >= 8 && pages <= 400)) add({ ...where, rule: 'strany-podezrele', title: `Podezřelý počet stran ${p.pocetStranek}: ${name}` });
      if (!String(p.previewLink || '').trim() && !String(p.flipbookLink || '').trim()) add({ ...where, rule: 'ukazka-chybi', title: `Chybí ukázka (náhled ani listovačka): ${name}` });
      else if (!String(p.previewLink || '').trim()) add({ ...where, severity: 'drobnost', rule: 'nahled-chybi', title: `Chybí náhled (previewLink): ${name}` });
    }
    if (p.type === 'online') {
      if (p.priceYearly && /měsíc/i.test(p.priceYearly)) add({ ...where, severity: 'kritické', rule: 'predplatne-format', title: `Roční cena předplatného uvádí „/měsíc“: ${name}`, detail: p.priceYearly });
      if (p.priceMonthly && /rok/i.test(p.priceMonthly)) add({ ...where, severity: 'kritické', rule: 'predplatne-format', title: `Měsíční cena předplatného uvádí „/rok“: ${name}`, detail: p.priceMonthly });
      for (const f of ['priceMonthly', 'priceYearly']) {
        if (p[f] && !/^\d{1,3}(\.\d{3})*,-\/(měsíc|rok)$/.test(String(p[f]).trim())) add({ ...where, severity: 'drobnost', rule: 'predplatne-format', title: `Nejednotný zápis ceny ${f}: ${name}`, detail: p[f] });
      }
    }
    for (const [f, v] of Object.entries(p)) {
      if (typeof v === 'string' && v.trim() && v !== v.trim() && ['name', 'price', 'isbn', 'autori', 'pocetStranek', 'format'].includes(f)) {
        add({ ...where, severity: 'drobnost', rule: 'mezery', title: `Mezera na začátku/konci pole ${f}: ${name}`, autofix: true });
      }
    }
    // štítek dostupnosti bez roku („Dostupné 28. srpna“)
    const short = String(p.note || '').match(/dostupn\S*\s+(?:od\s+)?(\d{1,2})\.\s*([a-zá-ž]+)/i);
    if (short && MONTHS[short[2].toLowerCase()] != null && p.updatedAt) {
      const upd = new Date(p.updatedAt);
      let d = new Date(upd.getFullYear(), MONTHS[short[2].toLowerCase()], Number(short[1]));
      if (d < upd) d = new Date(upd.getFullYear() + 1, d.getMonth(), d.getDate());
      if (d < TODAY) add({ ...where, rule: 'dostupnost-prosla', title: `Prošlý štítek dostupnosti: ${name}`, detail: p.note });
    }
  }
  for (const [isbn, names] of isbnSeen) {
    if (names.length > 1) add({ area: 'katalog', severity: 'kritické', rule: 'isbn-duplicitni', title: `Stejné ISBN u ${names.length} produktů`, detail: `${isbn}: ${names.join(' / ')}` });
  }
  // sourozenci téže řady (kategorie + typ) — rozdílné hláskování autorů, doložka jen u části dílů
  const series = new Map();
  for (const p of live.filter((x) => x.type === 'workbook')) {
    // řada = název bez čísla dílu („… pro 6. ročník – 1. díl“ → „… pro 6. ročník“)
    const key = String(p.name).trim().replace(/[\s–\-\/]*\d\.\s*díl.*$/i, '').replace(/\s*\(\d\.\s*ročník\)/i, '').trim();
    series.set(key, [...(series.get(key) || []), p]);
  }
  const authorNames = new Map();
  for (const p of live) for (const a of String(p.autori || '').split(/,\s*/).map((x) => x.trim()).filter(Boolean)) {
    const k = stripDiacritics(a.toLowerCase()).replace(/(.)\1/g, '$1');
    authorNames.set(k, new Map([...(authorNames.get(k) || new Map()), [a, [...((authorNames.get(k) || new Map()).get(a) || []), p.name]]]));
  }
  for (const [, variants] of authorNames) {
    if (variants.size > 1) add({ area: 'katalog', rule: 'autor-hlaskovani', title: `Jméno autora ve více podobách: ${[...variants.keys()].join(' × ')}`, detail: [...variants].map(([a, n]) => `${a}: ${n.slice(0, 3).join(', ')}`).join(' | '), fix: 'Ověřit správné jméno a sjednotit.' });
  }
  for (const [key, list] of series) {
    if (list.length < 2) continue;
    const withD = list.filter((p) => String(p.dolozka || '').trim());
    if (withD.length && withD.length < list.length) {
      add({ area: 'katalog', rule: 'dolozka-castecne', title: `Doložka MŠMT jen u části dílů řady ${key}`, detail: `bez doložky: ${list.filter((p) => !String(p.dolozka || '').trim()).map((p) => p.name.trim()).join(', ')}` });
    }
    const parts = list.map((p) => ({ p, n: Number((String(p.name).match(/(\d)\.\s*díl/) || [])[1]) })).filter((x) => x.n).sort((a, b) => a.n - b.n);
    for (let i = 1; i < parts.length; i++) {
      if (Number(parts[i].p.rokVydani) < Number(parts[i - 1].p.rokVydani)) add({ area: 'katalog', severity: 'drobnost', rule: 'rok-poradi', title: `${parts[i].p.name.trim()} má starší rok vydání (${parts[i].p.rokVydani}) než ${parts[i - 1].n}. díl (${parts[i - 1].p.rokVydani})` });
    }
  }
  const dashMix = live.filter((p) => / - \d\. díl/.test(p.name));
  for (const p of dashMix) add({ area: 'produkt', productId: p.id, severity: 'drobnost', rule: 'nazev-pomlcka', title: `Spojovník místo pomlčky v názvu: ${p.name.trim()}`, fix: 'Sjednotit na „–“ — POZOR, změní adresu stránky (slug), oprava jen s přesměrováním.' });
  const dilMix = live.filter((p) => /\d\.díl/.test(p.name));
  if (dilMix.length) add({ area: 'katalog', severity: 'drobnost', rule: 'nazev-dil', title: `„1.díl“ bez mezery u ${dilMix.length} produktů (jinde „1. díl“)`, detail: dilMix.slice(0, 4).map((p) => p.name.trim()).join(', '), fix: 'Sjednotit — změní adresy stránek, jen s přesměrováním.' });

  // duplicitní názvy
  const byName = new Map();
  for (const p of products) {
    const k = stripDiacritics(String(p.name || '').toLowerCase()).replace(/\s+/g, ' ').trim();
    byName.set(k, [...(byName.get(k) || []), p]);
  }
  for (const [, list] of byName) {
    if (list.length > 1 && list.filter((p) => !p.hideFromCatalog).length > 1) {
      add({ area: 'katalog', severity: 'drobnost', rule: 'duplicitni-nazev', title: `Více veřejných produktů se stejným názvem: ${list[0].name}`, detail: list.map((p) => p.id).join(', ') });
    }
  }
  return products;
}

// ── Stránky ze sitemap ───────────────────────────────────────────
function attr(html, re) {
  return (html.match(re) || [])[1] || '';
}

async function auditPages(products) {
  const smRes = await get(`${SITE}/sitemap.xml`);
  const sm = smRes.ok ? await smRes.text() : '';
  const entries = [...sm.matchAll(/<url>\s*<loc>([^<]+)<\/loc>(?:\s*<lastmod>([^<]+)<\/lastmod>)?/g)].map((m) => ({ url: m[1].trim(), lastmod: m[2] }));
  if (!entries.length) {
    add({ severity: 'kritické', rule: 'sitemap-chybi', area: 'web', title: 'Sitemap se nepodařilo načíst', detail: `${SITE}/sitemap.xml HTTP ${smRes.status}` });
    return [];
  }
  const priceById = new Map(products.map((p) => [String(p.id), p]));
  const productByName = new Map(products.map((p) => [String(p.name || '').trim(), p]));
  const titles = new Map();
  const pages = await pool(entries, 6, async ({ url, lastmod }) => {
    // AUDIT_SITE=http://localhost:4599 → kontrola lokálního buildu se sitemap z produkce
    const res = await get(url.replace('https://www.vividbooks.com', SITE));
    const html = res.ok ? await res.text() : '';
    const where = { area: 'stránka', url };
    if (!res.ok) {
      add({ ...where, severity: 'kritické', rule: 'stranka-chyba', title: `Stránka nefunguje (HTTP ${res.status})`, detail: url });
      return { url, status: res.status };
    }
    const title = attr(html, /<title>([^<]*)<\/title>/i).replace(/&amp;/g, '&');
    const desc = attr(html, /<meta\s+name="description"\s+content="([^"]*)"/i);
    const ogImage = attr(html, /<meta\s+property="og:image"\s+content="([^"]*)"/i);
    const h1Count = (html.match(/<h1[\s>]/gi) || []).length;
    const pathName = new URL(url).pathname;
    const isProduct = pathName.startsWith('/produkt/');
    const isArticle = pathName.startsWith('/blog/') || pathName.startsWith('/novinky/');

    if (title) titles.set(title, [...(titles.get(title) || []), url]);
    if ((isProduct || isArticle) && title && !hasCzechDiacritics(title) && /\b(pracovni|sesit|rocnik|ucebnice|cesky|prirodopis)\b/i.test(title)) {
      add({ ...where, severity: 'kritické', rule: 'titulek-ze-slugu', title: `Titulek bez diakritiky (náhradní ze slugu): ${title}`, fix: 'Prerender neměl při buildu katalog nebo článek — opravit načítání v scripts/prerender-seo.mjs a znovu nasadit.' });
    }
    if (isProduct && /— produkt Vividbooks pro základní školy\. Pracovní sešity a digitální učebnice\.$/.test(desc)) {
      add({ ...where, rule: 'popis-obecny', title: `Obecný meta popis místo popisu produktu: ${title}`, detail: desc });
    }
    if (!desc) add({ ...where, rule: 'popis-chybi', title: `Chybí meta popis: ${title || url}` });
    if (!ogImage) add({ ...where, severity: 'drobnost', rule: 'og-image-chybi', title: `Chybí obrázek pro sdílení: ${title || url}` });
    if (h1Count !== 1) add({ ...where, severity: 'drobnost', rule: 'h1', title: `Stránka má ${h1Count}× h1: ${title || url}` });
    if (PLACEHOLDER.test(html.replace(/<script[\s\S]*?<\/script>/gi, ''))) {
      add({ ...where, rule: 'zastupny-text', title: `Zástupný text na stránce: ${title || url}`, detail: html.match(PLACEHOLDER)?.[0] });
    }
    // Zastaralé termíny ve viditelném textu (školní rok, „do 30. 9. 2025“, „v roce 2024 připravujeme“)
    const visible = html.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/gi, ' ').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
    const schoolYearStart = TODAY.getMonth() >= 8 ? TODAY.getFullYear() : TODAY.getFullYear() - 1;
    for (const m of visible.matchAll(/školní(?:m|ho)? rok(?:u|em)?\s+(20\d\d)\s*\/\s*(?:20)?(\d\d)/gi)) {
      if (Number(m[1]) < schoolYearStart && !isArticle) {
        add({ ...where, rule: 'zastaraly-termin', title: `Zmínka o minulém školním roce: ${title || url}`, detail: m[0], fix: 'Aktualizovat na aktuální školní rok nebo zmínku odstranit.' });
        break;
      }
    }
    for (const m of visible.matchAll(/\b(?:do|od|až do|platí do|nejpozději do)\s+(\d{1,2})\.\s*(\d{1,2})\.\s*(20\d\d)/gi)) {
      const d = new Date(Number(m[3]), Number(m[2]) - 1, Number(m[1]));
      if (d < TODAY && !isArticle && !pathName.startsWith('/webinar')) {
        add({ ...where, rule: 'zastaraly-termin', title: `Prošlý termín v textu: ${title || url}`, detail: m[0], fix: 'Termín už proběhl — aktualizovat nebo odstranit.' });
        break;
      }
    }
    for (const m of visible.matchAll(/\b(připravujeme|chystáme|brzy|již brzy|nově od)\b[^.]{0,60}\b(20\d\d)\b/gi)) {
      if (Number(m[2]) < TODAY.getFullYear() && !isArticle) {
        add({ ...where, rule: 'zastaraly-slib', title: `Slib do minulosti („${m[1]} … ${m[2]}“): ${title || url}`, detail: m[0] });
        break;
      }
    }
    // JSON-LD cena vs katalog
    for (const m of html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/gi)) {
      try {
        const ld = JSON.parse(m[1]);
        const items = Array.isArray(ld) ? ld : [ld];
        for (const it of items) {
          const offerPrice = it?.offers?.price;
          if (it?.['@type'] !== 'Product' || offerPrice == null) continue;
          const p = (it.sku && priceById.get(String(it.sku))) || productByName.get(String(it.name || '').trim());
          if (!p) continue;
          const catalogText = String(p.price || '');
          if (Number(offerPrice) === 0 && !/zdarma/i.test(catalogText)) {
            add({ ...where, severity: 'kritické', rule: 'cena-jsonld-nula', title: `Google vidí cenu 0 Kč, katalog uvádí „${catalogText.trim()}“: ${p.name}`, fix: 'Prerender nesmí psát Product schema s cenou 0 u licencí s cenou podle počtu žáků.' });
          } else if (p.priceAmount && Number(offerPrice) !== Number(p.priceAmount)) {
            add({ ...where, rule: 'cena-jsonld', title: `Cena pro vyhledávače (${offerPrice} Kč) neodpovídá katalogu (${p.priceAmount} Kč): ${p.name}` });
          }
        }
      } catch {
        add({ ...where, severity: 'drobnost', rule: 'jsonld-chyba', title: `Neplatná strukturovaná data: ${title || url}` });
      }
    }
    if (lastmod) {
      const age = (TODAY - new Date(lastmod)) / 86400000;
      if (age > 60 && (pathName === '/' || pathName.startsWith('/predmet/'))) {
        add({ ...where, severity: 'drobnost', rule: 'sitemap-stara', title: `Sitemap uvádí poslední změnu před ${Math.round(age)} dny: ${pathName}` });
      }
    }
    return { url, status: res.status, title, desc, h1Count };
  });
  for (const [t, urls] of titles) {
    if (urls.length > 1) add({ area: 'web', severity: 'drobnost', rule: 'duplicitni-titulek', title: `Stejný titulek na ${urls.length} stránkách: ${t}`, detail: urls.slice(0, 5).join(', ') });
  }
  return pages;
}

// ── Odkazy na ukázky a PDF z katalogu ────────────────────────────
async function auditLinks(products) {
  const links = [];
  for (const p of products) {
    if (p.hideFromCatalog) continue;
    for (const field of ['flipbookLink', 'previewLink', 'appLink', 'pdfLink']) {
      const u = String(p[field] || '').trim();
      if (/^https?:\/\//.test(u)) links.push({ p, field, u });
    }
  }
  const seen = new Map();
  await pool(links, 6, async ({ p, field, u }) => {
    if (!seen.has(u)) seen.set(u, get(u, { method: 'GET' }).then((r) => r.status));
    const status = await seen.get(u);
    if (!(status >= 200 && status < 400)) {
      add({ area: 'produkt', productId: p.id, product: p.name, severity: 'kritické', rule: 'odkaz-nefunkcni', title: `Nefunkční odkaz (${field}, HTTP ${status}): ${p.name}`, detail: u });
    }
  });
}

const t0 = Date.now();
const products = await auditProducts();
// ── Karty „Co vše obsahuje“ (admin /admin/tabs) — překlepy a zástupné texty ──
async function auditTabs() {
  const res = await get(`${EDGE}/admin/tabs`, { headers: { Authorization: `Bearer ${ANON}` } });
  const items = res.ok ? ((await res.json())?.items || []) : [];
  for (const t of items) {
    const txt = [t.tabText, t.contentHeadline, t.contentRichText].filter(Boolean).join(' ');
    for (const [re, good] of TYPOS) if (re.test(txt)) add({ area: 'karty předmětu', severity: 'důležité', rule: 'preklep', title: `Překlep v kartě „${String(t.tabText || '').trim()}“ (${t.subject})`, detail: `${txt.match(re)?.[0]} → ${good}` });
    if (PLACEHOLDER.test(txt)) add({ area: 'karty předmětu', rule: 'zastupny-text', title: `Zástupný text v kartě „${String(t.tabText || '').trim()}“ (${t.subject})` });
    if (/website-files\.com/.test(String(t.contentImage || ''))) add({ area: 'karty předmětu', severity: 'drobnost', rule: 'webflow-obrazek', title: `Obrázek karty „${String(t.tabText || '').trim()}“ (${t.subject}) je na Webflow` });
  }
}
await auditTabs();

// ── Webináře (checklist po termínu) ──────────────────────────────
async function auditWebinars() {
  const res = await get(`${EDGE}/webinare`, { headers: { Authorization: `Bearer ${ANON}` } });
  const items = res.ok ? ((await res.json())?.items || []) : [];
  for (const w of items) {
    const date = w.year && w.monthNum && w.day ? new Date(Number(w.year), Number(w.monthNum) - 1, Number(w.day)) : null;
    if (!date) continue;
    const where = { area: 'webinář', url: `${SITE}/webinar/${w.slug || w.id}`, product: w.title };
    const ageDays = (TODAY - date) / 86400000;
    if (ageDays > 1 && ageDays < 120 && !String(w.recordingUrl || w.youtubeUrl || '').trim()) {
      add({ ...where, rule: 'webinar-bez-zaznamu', title: `Webinář proběhl ${Math.round(ageDays)} dní zpět a nemá záznam: ${w.title}`, fix: 'Doplnit záznam (YouTube) v adminu → Webináře.' });
    }
    if (ageDays > 1 && !w.isPast) add({ ...where, rule: 'webinar-neoznaceny', title: `Proběhlý webinář není označený jako proběhlý: ${w.title}` });
    if (ageDays < 0 && w.isPast) add({ ...where, severity: 'kritické', rule: 'webinar-oznaceny-predcasne', title: `Budoucí webinář je označený jako proběhlý: ${w.title}` });
    if (ageDays < 0 && ageDays > -21 && !String(w.zoomLink || '').trim()) add({ ...where, rule: 'webinar-bez-odkazu', title: `Webinář za ${Math.round(-ageDays)} dní nemá odkaz na připojení: ${w.title}` });
  }
}
await auditWebinars();

const pages = await auditPages(products);
await auditLinks(products);
// nálezy z mapy prezentace (presence.mjs), pokud je čerstvá
try {
  const pf = path.join(OUT, 'presence-findings.json');
  if (fs.existsSync(pf) && Date.now() - fs.statSync(pf).mtimeMs < 3 * 86400000) {
    for (const f of JSON.parse(fs.readFileSync(pf, 'utf8'))) findings.push(f);
  }
} catch { /* nic */ }

const order = { kritické: 0, důležité: 1, drobnost: 2 };
findings.sort((a, b) => order[a.severity] - order[b.severity] || a.rule.localeCompare(b.rule));
const byRule = {};
for (const f of findings) byRule[f.rule] = (byRule[f.rule] || 0) + 1;
const result = {
  generatedAt: new Date().toISOString(),
  site: SITE,
  durationSec: Math.round((Date.now() - t0) / 1000),
  stats: {
    pages: pages.length,
    products: products.length,
    findings: findings.length,
    critical: findings.filter((f) => f.severity === 'kritické').length,
    byRule,
  },
  findings,
};
fs.mkdirSync(OUT, { recursive: true });
const stamp = result.generatedAt.slice(0, 16).replace(/[:T]/g, '-');
fs.writeFileSync(path.join(OUT, `audit-${stamp}.json`), JSON.stringify(result, null, 2));
fs.writeFileSync(path.join(OUT, 'latest.json'), JSON.stringify(result, null, 2));
const md = [
  `# Audit webu ${result.generatedAt.slice(0, 10)}`,
  `Stránek ${result.stats.pages}, produktů ${result.stats.products}, nálezů ${result.stats.findings} (kritických ${result.stats.critical}).`,
  '',
  ...Object.entries(byRule).sort((a, b) => b[1] - a[1]).map(([r, n]) => `- ${r}: ${n}`),
  '',
  ...findings.slice(0, 200).map((f) => `- [${f.severity}] ${f.title}${f.detail ? ` — ${f.detail}` : ''}`),
].join('\n');
fs.writeFileSync(path.join(OUT, 'latest.md'), md);
console.log(md.split('\n').slice(0, 30).join('\n'));

if (process.argv.includes('--upload')) {
  // Bot (naplánovaná úloha) posílá X-Asistent-Token = secret ASISTENT_WEB_TOKEN webové Edge funkce,
  // člověk může poslat svůj přihlašovací JWT (ADMIN_JWT).
  const botToken = process.env.WEB_AUDIT_TOKEN || process.env.ASISTENT_WEB_TOKEN;
  const jwt = process.env.ADMIN_JWT;
  if (!botToken && !jwt) {
    console.error('Chybí WEB_AUDIT_TOKEN nebo ADMIN_JWT — výsledek jen lokálně.');
  } else {
    let fixed = [];
    try { fixed = JSON.parse(fs.readFileSync(path.join(OUT, 'fixed.json'), 'utf8')); } catch { /* nic */ }
    const headers = { Authorization: `Bearer ${ANON}`, 'Content-Type': 'application/json' };
    if (botToken) headers['X-Asistent-Token'] = botToken;
    if (jwt) headers['X-User-Access-Token'] = jwt;
    const r = await fetch(`${EDGE}/admin/web-audit`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ ...result, fixed }),
    });
    console.log('upload', r.status, (await r.text()).slice(0, 200));
  }
}
