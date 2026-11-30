#!/usr/bin/env node
/**
 * Mapa prezentace: vykreslí stránky webu v prohlížeči (SPA) a zapíše, kde se který produkt
 * ukazuje a s jakou cenou. Výstup: out/presence.json + out/presence.md, nálezy do out/presence-findings.json
 * (audit.mjs je přibere do výsledku).
 *
 *   node scripts/web-audit/presence.mjs              # rozcestníky (homepage, předměty, katalog…)
 *   node scripts/web-audit/presence.mjs --products   # + každá produktová stránka (cena, ukázka, košík)
 *
 * Playwright: PLAYWRIGHT_MODULE=/cesta/k/node_modules/playwright (jinak se hledá v ~/Dev/*).
 */
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '../..');
const OUT = path.join(HERE, 'out');
fs.mkdirSync(OUT, { recursive: true });
const SITE = process.env.AUDIT_SITE || 'https://www.vividbooks.com';
const INFO = fs.readFileSync(path.join(ROOT, 'src/utils/supabase/info.tsx'), 'utf8');
const PROJECT = (INFO.match(/projectId\s*=\s*['"]([^'"]+)/) || [])[1];
const ANON = (INFO.match(/publicAnonKey\s*=\s*['"]([^'"]+)/) || [])[1];
const EDGE = `https://${PROJECT}.supabase.co/functions/v1/make-server-93a20b6f`;
const WITH_PRODUCTS = process.argv.includes('--products');
// --shots → screenshoty do out/shots/ pro kritickou revizi (agent je prohlíží proti NABIDKA.md)
const SHOTS = process.argv.includes('--shots');
const ONLY = (process.argv.find((a) => a.startsWith('--only=')) || '').slice(7).split(',').filter(Boolean);
if (SHOTS) fs.mkdirSync(path.join(OUT, 'shots'), { recursive: true });

function loadPlaywright() {
  const candidates = [process.env.PLAYWRIGHT_MODULE, path.join(ROOT, 'node_modules/playwright')];
  const dev = path.join(os.homedir(), 'Dev');
  for (const d of fs.existsSync(dev) ? fs.readdirSync(dev) : []) candidates.push(path.join(dev, d, 'node_modules/playwright'));
  for (const c of candidates.filter(Boolean)) {
    if (fs.existsSync(path.join(c, 'package.json'))) return createRequire(import.meta.url)(c);
  }
  throw new Error('Playwright nenalezen — nastav PLAYWRIGHT_MODULE.');
}

const slugify = (t) => String(t ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-zA-Z0-9\s-]/g, '').trim().replace(/\s+/g, '-').toLowerCase();
function assignSlugs(products) {
  const byBase = new Map();
  for (const p of products) {
    const base = slugify(String(p.name || '').trim()) || slugify(p.id) || 'produkt';
    byBase.set(base, [...(byBase.get(base) || []), p]);
  }
  const out = new Map();
  for (const [base, group] of byBase) {
    group.sort((a, b) => String(a.id).localeCompare(String(b.id), 'cs'));
    group.forEach((p, i) => out.set(i ? `${base}-${i + 1}` : base, p));
  }
  return out;
}
const normName = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[–—-]/g, ' ').replace(/\s+/g, ' ');
const nameParts = (name) => String(name || '').split(/\s[–—-]\s|\s\/\s|,\s/).map((x) => normName(x).trim()).filter((x) => x.length > 1);
const priceNumber = (s) => {
  const m = String(s || '').replace(/\s/g, '').match(/(\d[\d.]*)(?:,-|,00|Kč)/i);
  return m ? Number(m[1].replace(/\./g, '')) : null;
};

const products = (await (await fetch(`${EDGE}/products`, { headers: { Authorization: `Bearer ${ANON}` } })).json()).products || [];
const bySlug = assignSlugs(products);
const sitemap = await (await fetch(`${SITE}/sitemap.xml`)).text();
const urls = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => new URL(m[1]).pathname);
const hubsAll = ['/', ...urls.filter((u) => u !== '/' && !/^\/(produkt|blog|novinky|webinar)\//.test(u))];
const hubs = ONLY.length ? hubsAll.filter((u) => ONLY.includes(u)) : hubsAll;
const productPages = urls.filter((u) => u.startsWith('/produkt/') && (!ONLY.length || ONLY.includes(u)));

const { chromium } = loadPlaywright();
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, locale: 'cs-CZ' });
const findings = [];
const add = (f) => findings.push({ severity: 'důležité', ...f });

async function render(p) {
  const page = await ctx.newPage();
  try {
    await page.goto(`${SITE}${p}`, { waitUntil: 'networkidle', timeout: 45000 });
    // dorolovat kvůli lazy sekcím
    for (let i = 0; i < 8; i++) {
      await page.mouse.wheel(0, 1600);
      await page.waitForTimeout(250);
    }
    await page.waitForTimeout(800);
    if (SHOTS) {
      // cookie lišta by zakryla stránku — zavřít volbou „Pouze nezbytné“
      await page.getByRole('button', { name: 'Pouze nezbytné' }).click({ timeout: 1500 }).catch(() => {});
      await page.evaluate(() => window.scrollTo(0, 0));
      await page.waitForTimeout(400);
      const name = (p.replace(/^\//, '').replace(/\//g, '__') || 'home') + '.png';
      await page.screenshot({ path: path.join(OUT, 'shots', name), fullPage: true }).catch(() => {});
    }
    return await page.evaluate(() => {
      const links = [...document.querySelectorAll('a[href*="/produkt/"]')].map((a) => {
        const href = new URL(a.getAttribute('href'), location.href).pathname;
        const card = a.closest('article, li, [class*="card"], [class*="Card"]') || a;
        return { href, text: (card.innerText || '').replace(/\s+/g, ' ').slice(0, 200) };
      });
      // Karty v katalogu jsou klikací prvky bez <a href> — sbíráme nejmenší klikací bloky s textem.
      const cards = [];
      for (const e of document.querySelectorAll('body *')) {
        if (getComputedStyle(e).cursor !== 'pointer') continue;
        const t = (e.innerText || '').replace(/\s+/g, ' ').trim();
        if (t.length < 4 || t.length > 400) continue;
        if (e.parentElement && getComputedStyle(e.parentElement).cursor === 'pointer' && (e.parentElement.innerText || '').length <= 400) continue;
        cards.push(t);
      }
      const body = document.body.innerText;
      return { links, cards, title: document.title, h1: document.querySelector('h1')?.innerText || '', body: body.slice(0, 20000), finalPath: location.pathname };
    });
  } catch (e) {
    return { error: String(e?.message || e) };
  } finally {
    await page.close();
  }
}

// Čeština na vykreslené stránce — texty skládané v kódu (např. „naše {předmět}“) jinde neuvidíme.
const CZ_RULES = [
  { re: /\bnaše (Přírodopis|Dějepis|Zeměpis|Český jazyk|Člověk)/g, fix: 'náš' },
  { re: /\bnáš (Fyzika|Chemie|Matematika|Prvouka|Informatika|Písanka|Vlastivěda|Přírodověda)/g, fix: 'naše' },
  { re: /\b(\w+) \1\b/g, fix: 'zdvojené slovo', skip: /^(\d+|to|tak|je)$/i },
  { re: /\[(CENA|TODO|DOPLNIT)[^\]]*\]|lorem ipsum|undefined|NaN Kč/gi, fix: 'zástupný text' },
];
function lintCzech(hub, body) {
  for (const { re, fix, skip } of CZ_RULES) {
    for (const m of body.matchAll(re)) {
      if (skip && skip.test(m[1] || '')) continue;
      const at = Math.max(0, m.index - 30);
      add({ area: 'jazyk', url: `${SITE}${hub}`, rule: 'cestina', title: `Jazyková chyba „${m[0]}“ (${fix})`, detail: body.slice(at, m.index + m[0].length + 30).replace(/\s+/g, ' ') });
    }
  }
}

async function pool(items, n, fn) {
  let i = 0;
  await Promise.all(Array.from({ length: n }, async () => { while (i < items.length) { const k = i++; await fn(items[k]); } }));
}

const presence = new Map(); // slug -> [{page, text}]
await pool(hubs, 4, async (hub) => {
  const r = await render(hub);
  if (r.error) return add({ area: 'stránka', url: `${SITE}${hub}`, rule: 'render-chyba', title: `Stránka se nevykreslila: ${hub}`, detail: r.error });
  lintCzech(hub, r.body || '');
  // párování karet podle názvu (všechny části názvu musí být v textu karty)
  for (const text of r.cards || []) {
    const norm = normName(text);
    let best = null;
    for (const [slug, p] of bySlug) {
      if (p.unpublished) continue;
      const parts = nameParts(p.name);
      if (parts.length && parts.every((x) => norm.includes(x)) && (!best || parts.join('').length > best.len)) best = { slug, p, len: parts.join('').length };
    }
    if (!best) continue;
    r.links.push({ href: `/produkt/${best.slug}`, text, viaCard: true });
  }
  for (const l of r.links) {
    const slug = decodeURIComponent(l.href.replace(/^\/produkt\//, '').replace(/\/$/, ''));
    if (!bySlug.has(slug)) {
      add({ area: 'odkaz', url: `${SITE}${hub}`, rule: 'odkaz-na-neexistujici-produkt', title: `Odkaz na neexistující produkt na ${hub}`, detail: l.href });
      continue;
    }
    if (!(presence.get(slug) || []).some((x) => x.page === hub)) presence.set(slug, [...(presence.get(slug) || []), { page: hub, text: l.text }]);
    const p = bySlug.get(slug);
    const shown = priceNumber(l.text);
    if (p.type === 'workbook' && shown != null && p.priceAmount && shown !== Number(p.priceAmount)) {
      add({ area: 'prezentace', url: `${SITE}${hub}`, productId: p.id, rule: 'cena-na-karte', title: `Karta na ${hub} ukazuje ${shown} Kč, katalog ${p.priceAmount} Kč: ${p.name}` });
    }
  }
  process.stdout.write('.');
});

if (WITH_PRODUCTS) {
  await pool(productPages, 4, async (pp) => {
    const slug = decodeURIComponent(pp.replace(/^\/produkt\//, '').replace(/\/$/, ''));
    const p = bySlug.get(slug);
    const r = await render(pp);
    if (r.error) return add({ area: 'stránka', url: `${SITE}${pp}`, rule: 'render-chyba', title: `Produktová stránka se nevykreslila: ${pp}`, detail: r.error });
    if (!p) return add({ area: 'stránka', url: `${SITE}${pp}`, rule: 'produkt-mimo-katalog', title: `Stránka v sitemap bez produktu v katalogu: ${pp}` });
    if (r.finalPath !== pp) add({ area: 'stránka', url: `${SITE}${pp}`, productId: p.id, rule: 'presmerovani', title: `Produktová stránka přesměrovává na ${r.finalPath}: ${p.name}` });
    if (/\bZdarma\b/.test(r.body) && p.type !== 'online' && !/zdarma/i.test(p.price || '')) {
      add({ area: 'prezentace', url: `${SITE}${pp}`, productId: p.id, rule: 'zdarma-na-strance', title: `Stránka placeného produktu ukazuje „Zdarma“: ${p.name}` });
    }
    if (p.type === 'workbook' && p.priceAmount && !r.body.replace(/\s/g, '').includes(String(p.priceAmount))) {
      add({ area: 'prezentace', url: `${SITE}${pp}`, productId: p.id, rule: 'cena-neni-videt', title: `Na stránce není vidět cena ${p.priceAmount} Kč: ${p.name}` });
    }
    if (p.type === 'workbook' && p.isbn && !r.body.includes(String(p.isbn).trim())) {
      add({ area: 'prezentace', url: `${SITE}${pp}`, productId: p.id, severity: 'drobnost', rule: 'isbn-neni-videt', title: `ISBN není na stránce vidět: ${p.name}` });
    }
    process.stdout.write('+');
  });
}
await browser.close();

// produkty, které nikde nejsou (veřejné, ne skryté)
const rows = [];
for (const [slug, p] of bySlug) {
  if (p.unpublished) continue;
  const where = [...new Set((presence.get(slug) || []).map((x) => x.page))];
  rows.push({ slug, id: p.id, name: p.name, type: p.type, category: p.category, hidden: !!p.hideFromCatalog, price: p.price, pages: where });
  if (!ONLY.length && !where.length && !p.hideFromCatalog && p.type !== 'merch') {
    add({ area: 'prezentace', productId: p.id, rule: 'produkt-nikde', title: `Veřejný produkt nemá odkaz z žádné stránky webu: ${p.name}`, detail: `/produkt/${slug}` });
  }
}
rows.sort((a, b) => (a.category + a.name).localeCompare(b.category + b.name, 'cs'));
fs.writeFileSync(path.join(OUT, 'presence.json'), JSON.stringify({ generatedAt: new Date().toISOString(), hubs, rows }, null, 1));
fs.writeFileSync(path.join(OUT, 'presence-findings.json'), JSON.stringify(findings, null, 1));
const md = [
  `# Kde se který produkt ukazuje (${new Date().toISOString().slice(0, 10)})`,
  `Prošlo ${hubs.length} rozcestníků${WITH_PRODUCTS ? ` a ${productPages.length} produktových stránek` : ''}. Nálezů: ${findings.length}.`,
  '',
  '| Produkt | Typ | Skrytý | Stránky |',
  '|---|---|---|---|',
  ...rows.filter((r) => r.type !== 'merch').map((r) => `| ${r.name.trim()} | ${r.type} | ${r.hidden ? 'ano' : ''} | ${r.pages.join(', ') || '—'} |`),
  '',
  `Nástěnné obrazy (merch): ${rows.filter((r) => r.type === 'merch').length} produktů, s odkazem z webu ${rows.filter((r) => r.type === 'merch' && r.pages.length).length}.`,
  '',
  '## Nálezy',
  ...findings.map((f) => `- [${f.severity}] ${f.title}${f.detail ? ` — ${f.detail}` : ''}`),
].join('\n');
fs.writeFileSync(path.join(OUT, 'presence.md'), md);
console.log(`\n${md.split('\n').slice(0, 4).join('\n')}`);
