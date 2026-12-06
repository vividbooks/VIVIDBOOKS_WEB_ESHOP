/**
 * Vercel Routing Middleware — náhled odkazu (OG / Twitter) pro roboty bez JavaScriptu
 * (Slack, Facebook, LinkedIn, WhatsApp, Google…).
 *
 * - /produkt/:slug — má-li produkt statické /produkt/:slug/index.html, nic neděláme. Jinak vezmeme
 *   neutrální SPA shell (spa.html) a dosadíme do něj title, popis a obrázek z živého katalogu.
 *   Slug musí sedět s assignProductSlugs v prerender-seo.mjs (a src/utils/slugify.ts).
 * - /webinar/:slug, /blog/:slug, /novinky/:slug — vždy z živých dat webu (název, popis, cover,
 *   kanonická adresa). Build-time prerender zná jen slug, a co vzniklo po buildu, nezná vůbec (T-257).
 */
export const config = { matcher: ['/produkt/:slug', '/webinar/:slug', '/blog/:slug', '/novinky/:slug'] };

const PROJECT_ID = 'iekkundgizzdbmkzatdl';
const ANON_KEY =
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJla2t1bmRnaXp6ZGJta3phdGRsIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzM5MjYwMDIsImV4cCI6MjA4OTUwMjAwMn0.PsD7gEnhCushlJwnCkFIwfrGLws0KFa0QsCb54_6WHk';
const PRODUCTS_URL = `https://${PROJECT_ID}.supabase.co/functions/v1/make-server-93a20b6f/products`;
const SITE_URL = 'https://www.vividbooks.com';
const SITE_NAME = 'Vividbooks';
const DEFAULT_OG_IMAGE = `${SITE_URL}/og-image.png`;
const SERVER_URL = `https://${PROJECT_ID}.supabase.co/functions/v1/make-server-93a20b6f`;
const CATALOG_TTL_MS = 5 * 60 * 1000;
const FETCH_TIMEOUT_MS = 4000;

let catalogCache = null;
/** Živé kolekce webu (webináře, blog, novinky) — klíč = sekce v adrese. */
const collectionCache = new Map();

const COLLECTIONS = {
  webinar: { url: `${SERVER_URL}/webinare`, ogType: 'website' },
  blog: { url: `${SERVER_URL}/admin/blog`, ogType: 'article' },
  novinky: { url: `${SERVER_URL}/admin/novinky`, ogType: 'article' },
};

const MONTHS_GENITIVE = [
  'ledna', 'února', 'března', 'dubna', 'května', 'června',
  'července', 'srpna', 'září', 'října', 'listopadu', 'prosince',
];

function slugifyText(text) {
  return String(text ?? '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-zA-Z0-9\s-]/g, '')
    .trim()
    .replace(/\s+/g, '-')
    .toLowerCase();
}

function productBaseSlug(product) {
  const fromName = slugifyText(String(product?.name ?? product?.title ?? '').trim());
  if (fromName) return fromName;
  return slugifyText(String(product?.id ?? '').trim()) || 'produkt';
}

function productIdentity(product) {
  return String(product?.id ?? product?.name ?? product?.title ?? '').trim();
}

function productsBySlug(products) {
  const byBase = new Map();
  for (const product of products) {
    const base = productBaseSlug(product);
    if (!byBase.has(base)) byBase.set(base, []);
    byBase.get(base).push(product);
  }
  const bySlug = new Map();
  for (const [base, group] of byBase) {
    group.sort((a, b) => productIdentity(a).localeCompare(productIdentity(b), 'cs'));
    group.forEach((product, idx) => bySlug.set(idx <= 0 ? base : `${base}-${idx + 1}`, product));
  }
  return bySlug;
}

async function fetchWithTimeout(url, init = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

async function loadCollection(section) {
  const cached = collectionCache.get(section);
  if (cached && Date.now() - cached.at < CATALOG_TTL_MS) return cached.items;
  try {
    const res = await fetchWithTimeout(COLLECTIONS[section].url, {
      headers: { Authorization: `Bearer ${ANON_KEY}`, apikey: ANON_KEY },
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    const items = Array.isArray(data?.items) ? data.items : Array.isArray(data) ? data : [];
    collectionCache.set(section, { at: Date.now(), items });
    return items;
  } catch {
    // Výpadek API: radši starší data než obecný náhled.
    return cached?.items ?? null;
  }
}

/** Stejné hledání jako na webu: webinář podle id nebo slugu, články podle slugu (a id jako záloha). */
function findItem(section, items, slug) {
  if (!Array.isArray(items)) return null;
  const item =
    items.find((i) => String(i?.slug || '') === slug) || items.find((i) => String(i?.id || '') === slug);
  if (!item) return null;
  if (section !== 'webinar' && item.published === false) return null;
  return item;
}

async function loadCatalog() {
  if (catalogCache && Date.now() - catalogCache.at < CATALOG_TTL_MS) return catalogCache.bySlug;
  const res = await fetchWithTimeout(PRODUCTS_URL, {
    headers: { Authorization: `Bearer ${ANON_KEY}`, apikey: ANON_KEY },
  });
  if (!res.ok) return null;
  const data = await res.json();
  const products = Array.isArray(data?.products) ? data.products : [];
  catalogCache = { at: Date.now(), bySlug: productsBySlug(products) };
  return catalogCache.bySlug;
}

function escapeAttr(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function plainText(value, maxLen) {
  const t = String(value || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
  return t.length <= maxLen ? t : `${t.slice(0, maxLen - 1).trimEnd()}…`;
}

function webinarDateText(w) {
  const day = parseInt(String(w.day ?? ''), 10);
  const month = parseInt(String(w.monthNum ?? ''), 10);
  const year = String(w.year ?? '').trim();
  if (!day || !month || month < 1 || month > 12) return '';
  const time = String(w.time ?? '').trim();
  return `${day}. ${MONTHS_GENITIVE[month - 1]}${year ? ` ${year}` : ''}${time ? ` v ${time}` : ''}`;
}

function isPastWebinar(w) {
  if (w.isPast === true) return true;
  const day = parseInt(String(w.day ?? ''), 10);
  const month = parseInt(String(w.monthNum ?? ''), 10);
  const year = parseInt(String(w.year ?? ''), 10);
  if (!day || !month || !year) return false;
  return new Date(Date.UTC(year, month - 1, day, 23, 59)).getTime() < Date.now();
}

/** Titulek, popis, obrázek a kanonická cesta pro webinář / článek / novinku. */
export function itemMeta(section, item) {
  const title = String(item.title || '').trim() || SITE_NAME;
  const image = String(item.coverImage || item.image || '').trim() || DEFAULT_OG_IMAGE;
  const ogType = COLLECTIONS[section].ogType;

  if (section === 'webinar') {
    const seg = String(item.slug || item.id || '').trim();
    const when = webinarDateText(item);
    const lecturer = String(item.lecturer || '').trim();
    const head = isPastWebinar(item)
      ? `Záznam webináře Vividbooks${lecturer ? ` · ${lecturer}` : ''}.`
      : `Webinář Vividbooks pro učitele${when ? ` · ${when}` : ''}${lecturer ? ` · ${lecturer}` : ''}.`;
    const body =
      plainText(item.subtitle, 200) ||
      plainText(item.description, 240) ||
      plainText(item.targetAudience, 120);
    const tail = body && !/[.!?…]$/.test(body) ? `${body}.` : body;
    return {
      title,
      description: plainText(tail ? `${head} ${tail}` : head, 300),
      image,
      ogType,
      path: `/webinar/${seg}`,
    };
  }

  const seg = String(item.slug || item.id || '').trim();
  const description =
    plainText(item.excerpt, 300) ||
    plainText(item.contentHtml, 300) ||
    `${title} — ${section === 'blog' ? 'článek na blogu' : 'novinka z'} Vividbooks.`;
  return { title, description, image, ogType, path: `/${section}/${seg}` };
}

/** Přepíše title, popis, canonical a OG/Twitter tagy v HTML stránky. */
export function applyMeta(shell, meta) {
  const name = meta.title;
  const title = name.includes(SITE_NAME) ? name : `${name} | ${SITE_NAME}`;
  const canonical = `${SITE_URL}${meta.path}`;
  const t = escapeAttr(title);
  const d = escapeAttr(meta.description);
  const img = escapeAttr(meta.image);
  const alt = escapeAttr(`${name} — ${SITE_NAME}`);

  const head = `
    <link rel="canonical" href="${escapeAttr(canonical)}" />
    <meta property="og:title" content="${escapeAttr(name)}" />
    <meta property="og:description" content="${d}" />
    <meta property="og:url" content="${escapeAttr(canonical)}" />
    <meta property="og:image" content="${img}" />
    <meta property="og:image:alt" content="${alt}" />
    <meta property="og:type" content="${escapeAttr(meta.ogType)}" />
    <meta property="og:site_name" content="${SITE_NAME}" />
    <meta property="og:locale" content="cs_CZ" />
    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:title" content="${escapeAttr(name)}" />
    <meta name="twitter:description" content="${d}" />
    <meta name="twitter:image" content="${img}" />
    <meta name="twitter:image:alt" content="${alt}" />
`;

  const body = `<main id="seo-prerender">
  <article>
    <h1>${escapeAttr(name)}</h1>
    <p>${d}</p>
    <p><a href="${escapeAttr(canonical)}">${escapeAttr(canonical)}</a></p>
  </article>
</main>`;

  return shell
    .replace(/<link\b[^>]*\brel=["']canonical["'][^>]*>\s*/gi, '')
    .replace(/<meta\b[^>]*\bproperty=["']og:[^"']+["'][^>]*>\s*/gi, '')
    .replace(/<meta\b[^>]*\bname=["']twitter:[^"']+["'][^>]*>\s*/gi, '')
    .replace(/<title>[\s\S]*?<\/title>/i, `<title>${t}</title>`)
    .replace(/<meta\s+name=["']description["'][^>]*>/i, `<meta name="description" content="${d}" />`)
    .replace(/<main id="seo-prerender">[\s\S]*?<\/main>/i, body)
    .replace(/<\/head>/i, `${head}  </head>`);
}

export function applyProductMeta(shell, product, pathname) {
  const name = String(product.name || product.title || '').trim() || SITE_NAME;
  const title = `${name} | ${SITE_NAME}`;
  const description =
    plainText(product.description, 300) ||
    `${name} — produkt Vividbooks pro základní školy. Pracovní sešity a digitální učebnice.`;
  const image = String(product.image || '').trim() || DEFAULT_OG_IMAGE;
  const canonical = `${SITE_URL}${pathname}`;
  const t = escapeAttr(title);
  const d = escapeAttr(description);
  const alt = escapeAttr(`${name} — ${SITE_NAME}`);

  const head = `
    <link rel="canonical" href="${escapeAttr(canonical)}" />
    <meta property="og:title" content="${t}" />
    <meta property="og:description" content="${d}" />
    <meta property="og:url" content="${escapeAttr(canonical)}" />
    <meta property="og:image" content="${escapeAttr(image)}" />
    <meta property="og:image:alt" content="${alt}" />
    <meta property="og:type" content="product" />
    <meta property="og:site_name" content="${SITE_NAME}" />
    <meta property="og:locale" content="cs_CZ" />
    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:title" content="${t}" />
    <meta name="twitter:description" content="${d}" />
    <meta name="twitter:image" content="${escapeAttr(image)}" />
    <meta name="twitter:image:alt" content="${alt}" />
`;

  return shell
    .replace(/<link\b[^>]*\brel=["']canonical["'][^>]*>\s*/gi, '')
    .replace(/<meta\b[^>]*\bproperty=["']og:[^"']+["'][^>]*>\s*/gi, '')
    .replace(/<meta\b[^>]*\bname=["']twitter:[^"']+["'][^>]*>\s*/gi, '')
    .replace(/<title>[\s\S]*?<\/title>/i, `<title>${t}</title>`)
    .replace(/<meta\s+name=["']description["'][^>]*>/i, `<meta name="description" content="${d}" />`)
    .replace(/<\/head>/i, `${head}  </head>`);
}

async function productResponse(url, slug) {
  // Předrenderovaná stránka z buildu má přednost (nese i JSON-LD a tělo pro crawlery).
  const prerendered = await fetch(new URL(`/produkt/${encodeURIComponent(slug)}/index.html`, url));
  if (prerendered.ok) return;

  const catalog = await loadCatalog();
  const product = catalog?.get(slug);
  if (!product) return;

  const shellRes = await fetch(new URL('/spa.html', url));
  if (!shellRes.ok) return;
  return htmlResponse(applyProductMeta(await shellRes.text(), product, `/produkt/${slug}`));
}

async function itemResponse(url, section, slug) {
  const item = findItem(section, await loadCollection(section), slug);
  if (!item) return;

  // Základ: předrenderovaná stránka (nese JSON-LD), jinak neutrální SPA shell.
  let baseRes = await fetch(new URL(`/${section}/${encodeURIComponent(slug)}/index.html`, url));
  if (!baseRes.ok) baseRes = await fetch(new URL('/spa.html', url));
  if (!baseRes.ok) return;
  return htmlResponse(applyMeta(await baseRes.text(), itemMeta(section, item)));
}

function htmlResponse(html) {
  return new Response(html, {
    headers: {
      'content-type': 'text/html; charset=utf-8',
      'cache-control': 'public, max-age=0, s-maxage=300',
    },
  });
}

export default async function middleware(request) {
  try {
    const url = new URL(request.url);
    const [, section, ...rest] = url.pathname.replace(/\/+$/, '').split('/');
    if (rest.length !== 1) return;
    const slug = decodeURIComponent(rest[0]);
    if (!slug) return;

    if (section === 'produkt') return await productResponse(url, slug);
    if (section in COLLECTIONS) return await itemResponse(url, section, slug);
  } catch {
    // Při jakékoli chybě necháme Vercel servírovat obvyklý SPA shell.
  }
}
