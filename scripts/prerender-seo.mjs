/**
 * Post-build SEO prerender pro AI / retrieval crawlers i link preview (Slack, iMessage, …).
 * Vezme Vite shell (build/index.html nebo docs/) a pro každou stránku
 * zapíše HTML s title, canonical, OG, JSON-LD a sémantickým tělem.
 *
 * Zdroje:
 * - curated SEO_PAGES
 * - blog / novinky / webinář ze sitemap (lokální + živá Edge sitemap)
 * - **všechny produkty z katalogu API** (ne jen zastaralý public/sitemap.xml)
 * - homepage OG z prvního aktivního hero slideru (`/public/hero-slidy`)
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  DEFAULT_OG_IMAGE,
  NAV_LINKS,
  ORGANIZATION_JSON_LD,
  SEO_PAGES,
  SITE_NAME,
  SITE_URL,
} from './seo-pages.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');
const outDir = process.env.DOCS_BUILD === '1' ? path.join(root, 'docs') : path.join(root, 'build');

/** Prefixy ze sitemap, které prerenderujeme (kromě ručního katalogu SEO_PAGES). */
const SITEMAP_PREFIXES = ['/blog/', '/novinky/', '/produkt/', '/webinar/'];

/** Drž v souladu s src/utils/supabase/info.tsx — veřejný anon klíč pro načtení katalogu při buildu. */
const PROJECT_ID = 'iekkundgizzdbmkzatdl';
const ANON_KEY =
  process.env.SUPABASE_ANON_KEY ||
  process.env.VITE_SUPABASE_ANON_KEY ||
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJla2t1bmRnaXp6ZGJta3phdGRsIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzM5MjYwMDIsImV4cCI6MjA4OTUwMjAwMn0.PsD7gEnhCushlJwnCkFIwfrGLws0KFa0QsCb54_6WHk';
const EDGE_BASE = `https://${PROJECT_ID}.supabase.co/functions/v1/make-server-93a20b6f`;
const PRODUCTS_URL = `${EDGE_BASE}/products`;
const HERO_SLIDES_URL = `${EDGE_BASE}/public/hero-slidy`;
const LIVE_SITEMAP_URL = `${EDGE_BASE}/sitemap.xml`;

function authHeaders() {
  return { Authorization: `Bearer ${ANON_KEY}`, apikey: ANON_KEY };
}

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function escapeAttr(value) {
  return escapeHtml(value);
}

function fullTitle(page) {
  if (page.path === '/') return page.title;
  if (page.title.includes(SITE_NAME)) return page.title;
  return `${page.title} | ${SITE_NAME}`;
}

function canonicalUrl(pagePath) {
  if (pagePath === '/') return `${SITE_URL}/`;
  return `${SITE_URL}${pagePath}`;
}

function ogTypeFor(page) {
  if (page.ogType) return page.ogType;
  if (String(page.path || '').startsWith('/produkt/')) return 'product';
  return 'website';
}

function buildHeadInjection(page) {
  const title = fullTitle(page);
  const description = page.description;
  const canonical = canonicalUrl(page.path);
  const image = page.image || DEFAULT_OG_IMAGE;
  const imageAlt = page.imageAlt || `${page.h1} — ${SITE_NAME}`;
  const ogType = ogTypeFor(page);

  const allJsonLd = [ORGANIZATION_JSON_LD, ...(page.jsonLd || [])];

  const jsonLdScripts = allJsonLd
    .map(
      (ld) =>
        `<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, '\\u003c')}</script>`,
    )
    .join('\n    ');

  return `
    <!-- SEO prerender (build-time) -->
    ${page.noCanonical ? '' : `<link rel="canonical" href="${escapeAttr(canonical)}" />`}${page.noIndex ? '\n    <meta name="robots" content="noindex, nofollow" />' : ''}
    <meta property="og:title" content="${escapeAttr(title)}" />
    <meta property="og:description" content="${escapeAttr(description)}" />${page.noCanonical ? '' : `\n    <meta property="og:url" content="${escapeAttr(canonical)}" />`}
    <meta property="og:image" content="${escapeAttr(image)}" />
    <meta property="og:image:alt" content="${escapeAttr(imageAlt)}" />
    <meta property="og:type" content="${escapeAttr(ogType)}" />
    <meta property="og:site_name" content="${escapeAttr(SITE_NAME)}" />
    <meta property="og:locale" content="cs_CZ" />
    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:title" content="${escapeAttr(title)}" />
    <meta name="twitter:description" content="${escapeAttr(description)}" />
    <meta name="twitter:image" content="${escapeAttr(image)}" />
    <meta name="twitter:image:alt" content="${escapeAttr(imageAlt)}" />
    ${jsonLdScripts}
    <!-- /SEO prerender -->
`;
}

/** Odstraní staré canonical / OG / Twitter tagy ze shellu, ať crawler nebere první (obecné) meta. */
function stripShareMeta(html) {
  return html
    .replace(/<link\b[^>]*\brel=["']canonical["'][^>]*>\s*/gi, '')
    .replace(/<meta\b[^>]*\bproperty=["']og:[^"']+["'][^>]*>\s*/gi, '')
    .replace(/<meta\b[^>]*\bname=["']twitter:[^"']+["'][^>]*>\s*/gi, '');
}

function plainText(value, maxLen = 300) {
  const t = String(value || '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (t.length <= maxLen) return t;
  return `${t.slice(0, maxLen - 1).trimEnd()}…`;
}

function buildBodyHtml(page) {
  const nav = NAV_LINKS.map(
    (link) => `<a href="${escapeAttr(link.href)}">${escapeHtml(link.label)}</a>`,
  ).join(' · ');

  const h2 = page.h2
    ? `<h2>${escapeHtml(page.h2)}</h2>`
    : '';

  return `<main id="seo-prerender">
  <nav aria-label="Hlavní navigace">${nav}</nav>
  <article>
    <h1>${escapeHtml(page.h1)}</h1>
    ${h2}
    <p data-answer-capsule="true">${escapeHtml(page.answer)}</p>
    <p>${escapeHtml(page.description)}</p>
    <section>
      <h2>Další stránky</h2>
      <ul>
        ${NAV_LINKS.map(
          (link) =>
            `<li><a href="${escapeAttr(link.href)}">${escapeHtml(link.label)}</a></li>`,
        ).join('\n        ')}
      </ul>
    </section>
  </article>
</main>`;
}

function applyPageToTemplate(template, page) {
  const title = fullTitle(page);
  const description = page.description;
  const headInjection = buildHeadInjection(page);
  const bodyHtml = buildBodyHtml(page);

  let html = template;

  // Remove previous prerender head block if re-running
  html = html.replace(/\n?\s*<!-- SEO prerender \(build-time\) -->[\s\S]*?<!-- \/SEO prerender -->\n?/g, '\n');
  // Shell / starší build může mít obecné OG — pryč, ať zůstane jen per-URL sada.
  html = stripShareMeta(html);

  // Title
  if (/<title>[\s\S]*?<\/title>/i.test(html)) {
    html = html.replace(/<title>[\s\S]*?<\/title>/i, `<title>${escapeHtml(title)}</title>`);
  } else {
    html = html.replace(/<\/head>/i, `    <title>${escapeHtml(title)}</title>\n  </head>`);
  }

  // Meta description
  if (/<meta\s+name=["']description["'][^>]*>/i.test(html)) {
    html = html.replace(
      /<meta\s+name=["']description["'][^>]*>/i,
      `<meta name="description" content="${escapeAttr(description)}" />`,
    );
  } else {
    html = html.replace(
      /<\/head>/i,
      `    <meta name="description" content="${escapeAttr(description)}" />\n  </head>`,
    );
  }

  // Inject SEO head before </head>
  html = html.replace(/<\/head>/i, `${headInjection}  </head>`);

  // Inject crawlable body into #root
  if (/<div id="root">[\s\S]*?<\/div>/i.test(html)) {
    html = html.replace(
      /<div id="root">[\s\S]*?<\/div>/i,
      `<div id="root">${bodyHtml}</div>`,
    );
  } else if (/<div id="root"><\/div>/i.test(html)) {
    html = html.replace(
      /<div id="root"><\/div>/i,
      `<div id="root">${bodyHtml}</div>`,
    );
  } else {
    throw new Error('Template missing <div id="root">…</div>');
  }

  return html;
}

function outputPathFor(pagePath) {
  if (pagePath === '/') return path.join(outDir, 'index.html');
  const segments = pagePath.replace(/^\//, '').split('/').filter(Boolean);
  return path.join(outDir, ...segments, 'index.html');
}

function slugToTitle(slug) {
  const cleaned = decodeURIComponent(slug)
    .replace(/----+/g, ' — ')
    .replace(/---/g, ' — ')
    .replace(/--/g, ' – ')
    .replace(/-/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!cleaned) return 'Vividbooks';
  return cleaned.charAt(0).toUpperCase() + cleaned.slice(1);
}

/** Stejná logika jako src/utils/slugify.ts — kvůli párování /produkt/:slug s katalogem. */
function slugifyText(text) {
  return String(text ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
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

function assignProductSlugs(products) {
  const byBase = new Map();
  for (const product of products) {
    const base = productBaseSlug(product);
    if (!byBase.has(base)) byBase.set(base, []);
    byBase.get(base).push(product);
  }
  const slugById = new Map();
  for (const [, group] of byBase) {
    group.sort((a, b) => productIdentity(a).localeCompare(productIdentity(b), 'cs'));
    group.forEach((product, idx) => {
      const base = productBaseSlug(product);
      const slug = idx <= 0 ? base : `${base}-${idx + 1}`;
      slugById.set(productIdentity(product), slug);
    });
  }
  return slugById;
}

function parseProductPriceKc(product) {
  // Školní licence („cena podle počtu žáků“) nemají jednu cenu — Product schema s cenou 0 Kč
  // by Google ukázal jako „zdarma“.
  if (/podle|na dotaz|na míru|individu/i.test(String(product?.price ?? ''))) return null;
  if (typeof product?.priceAmount === 'number' && Number.isFinite(product.priceAmount)) {
    return Math.max(0, product.priceAmount);
  }
  const text = String(product?.price ?? '').trim();
  if (!text) return null;
  if (/zdarma/i.test(text)) return 0;
  const compact = text.replace(/\s/g, '');
  if (/^[^\d]*$/.test(compact)) return null;
  const normalized = compact
    .replace(/Kč/gi, '')
    .replace(/\./g, '')
    .replace(',', '.')
    .replace(/[^\d.]/g, '');
  const parsed = Number.parseFloat(normalized);
  return Number.isFinite(parsed) ? Math.max(0, parsed) : null;
}

function formatOfferPrice(priceKc) {
  if (!Number.isFinite(priceKc)) return null;
  // Google chce holé desetinné číslo jako string (bez měny a oddělovačů tisíců).
  return Number.isInteger(priceKc) ? String(priceKc) : priceKc.toFixed(2);
}

/** fetch JSON s opakováním (Vercel build občas dostane timeout / 5xx z Edge). */
async function fetchJsonRetry(url, label, attempts = 4) {
  let lastErr = null;
  for (let i = 1; i <= attempts; i += 1) {
    try {
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 30000);
      const res = await fetch(url, { headers: authHeaders(), signal: ctrl.signal });
      clearTimeout(timer);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return await res.json();
    } catch (err) {
      lastErr = err;
      console.warn(`[prerender-seo] ${label} pokus ${i}/${attempts}: ${err?.message || err}`);
      if (i < attempts) await new Promise((r) => setTimeout(r, 1500 * i));
    }
  }
  throw lastErr || new Error(`${label} failed`);
}

/** Skutečné titulky a perexy blogu, novinek a webinářů (místo titulku ze slugu). */
const CONTENT_BY_SLUG = { blog: new Map(), novinky: new Map(), webinar: new Map() };

async function fetchContentCollections() {
  const sources = [
    ['blog', `${EDGE_BASE}/admin/blog`],
    ['novinky', `${EDGE_BASE}/admin/novinky`],
    ['webinar', `${EDGE_BASE}/webinare`],
  ];
  for (const [key, url] of sources) {
    try {
      const data = await fetchJsonRetry(url, key, 3);
      const items = Array.isArray(data?.items) ? data.items : [];
      for (const item of items) {
        const slug = String(item?.slug || '').trim();
        if (slug) CONTENT_BY_SLUG[key].set(slug, item);
        // webináře mají v URL i id
        if (key === 'webinar' && item?.id) CONTENT_BY_SLUG[key].set(String(item.id), item);
      }
      console.log(`[prerender-seo] ${key}: ${items.length} položek pro titulky`);
    } catch (err) {
      console.warn(`[prerender-seo] ${key}: titulky nedostupné (${err?.message || err}) — použije se slug`);
    }
  }
}

function contentText(item) {
  const fromExcerpt = plainText(item?.excerpt || item?.subtitle || item?.perex || item?.description || '', 300);
  if (fromExcerpt) return fromExcerpt;
  const blocks = Array.isArray(item?.content) ? item.content : [];
  const firstPara = blocks.find((b) => b && typeof b.text === 'string' && b.text.trim());
  return firstPara ? plainText(firstPara.text, 300) : '';
}

function absoluteImageUrl(image) {
  const v = String(image || '').trim();
  if (!v) return undefined;
  if (/^https?:\/\//i.test(v)) return v;
  if (v.startsWith('/')) return `${SITE_URL}${v}`;
  return undefined;
}

async function fetchProductsCatalog() {
  let data;
  try {
    data = await fetchJsonRetry(PRODUCTS_URL, 'products', 4);
  } catch (err) {
    console.warn(`[prerender-seo] products fetch error: ${err?.message || err}`);
    return { bySlug: new Map(), unpublishedSlugs: new Set(), count: 0 };
  }
  const products = Array.isArray(data?.products) ? data.products : [];
  const slugById = assignProductSlugs(products);
  const bySlug = new Map();
  const unpublishedSlugs = new Set();
  for (const product of products) {
    const slug = slugById.get(productIdentity(product));
    if (!slug) continue;
    // Neveřejné produkty neprerenderujeme (slugy ostatních se počítají z celého katalogu, takže se nezmění).
    if (product?.unpublished === true) unpublishedSlugs.add(slug);
    else bySlug.set(slug, product);
  }
  return { bySlug, unpublishedSlugs, count: products.length };
}

/** První aktivní hero slide (CMS) — OG náhled homepage. */
async function fetchHomepageHeroOg() {
  try {
    const res = await fetch(HERO_SLIDES_URL, { headers: authHeaders() });
    if (!res.ok) {
      console.warn(`[prerender-seo] hero-slidy fetch failed: HTTP ${res.status}`);
      return null;
    }
    const data = await res.json();
    const items = Array.isArray(data?.items) ? data.items : [];
    const active = items
      .filter((s) => s && s.isActive !== false && s.hidden !== true)
      .sort((a, b) => Number(a.order ?? 0) - Number(b.order ?? 0));
    const slide = active[0];
    if (!slide) return null;

    const title = plainText(slide.title || '', 110).replace(/\s*·\s*/g, ' — ') || SITE_NAME;
    const subtitle = plainText(slide.subtitle || slide.bottom || '', 200);
    const image = String(slide.image || slide.coverImage || slide.bgImage || '').trim();
    const absoluteImage =
      !image
        ? null
        : /^https?:\/\//i.test(image)
          ? image
          : image.startsWith('/')
            ? `${SITE_URL}${image}`
            : null;

    return {
      title: title.includes(SITE_NAME) ? title : `${title} | ${SITE_NAME}`,
      description:
        subtitle ||
        'Digitální učebnice a pracovní sešity Vividbooks pro české základní školy.',
      h1: title.replace(/\s*\|\s*Vividbooks\s*$/i, '').trim() || title,
      answer: subtitle
        ? `${title}. ${subtitle}`
        : `${title}. Aktuální novinka na homepage Vividbooks.`,
      ...(absoluteImage
        ? { image: absoluteImage, imageAlt: `${title} — ${SITE_NAME}` }
        : {}),
    };
  } catch (err) {
    console.warn(`[prerender-seo] hero-slidy error: ${err?.message || err}`);
    return null;
  }
}

/** Stáhne živou Edge sitemap (obsahuje aktuální produkty) do outDir. */
async function syncLiveSitemap() {
  try {
    const res = await fetch(LIVE_SITEMAP_URL, { headers: authHeaders() });
    if (!res.ok) {
      console.warn(`[prerender-seo] live sitemap fetch failed: HTTP ${res.status}`);
      return false;
    }
    let xml = await res.text();
    if (!xml.includes('<urlset')) {
      console.warn('[prerender-seo] live sitemap: unexpected body');
      return false;
    }
    // Edge sitemap nezná ručně kurátorované stránky (Dějepis, Zeměpis, Nové RVP, Vividboard…) —
    // doplnit každou indexovatelnou stránku ze SEO_PAGES, která v ní chybí.
    const missing = SEO_PAGES.filter((pg) => !pg.noIndex)
      .map((pg) => canonicalUrl(pg.path))
      .filter((loc) => !xml.includes(`<loc>${loc}</loc>`));
    if (missing.length) {
      const extra = missing.map((loc) => `  <url><loc>${loc}</loc></url>`).join('\n');
      xml = xml.replace(/<\/urlset>\s*$/, `${extra}\n</urlset>\n`);
      console.log(`[prerender-seo] sitemap: +${missing.length} kurátorovaných stránek`);
    }
    writeFileSync(path.join(outDir, 'sitemap.xml'), xml, 'utf8');
    // Drž public/sitemap.xml v syncu pro další lokální běhy (best-effort).
    try {
      writeFileSync(path.join(root, 'public', 'sitemap.xml'), xml, 'utf8');
    } catch {
      /* ignore */
    }
    console.log('[prerender-seo] Synced sitemap.xml from Edge API');
    return true;
  } catch (err) {
    console.warn(`[prerender-seo] live sitemap error: ${err?.message || err}`);
    return false;
  }
}

function breadcrumbJsonLd(items) {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, i) => ({
      '@type': 'ListItem',
      position: i + 1,
      name: item.name,
      item: item.url.startsWith('http') ? item.url : `${SITE_URL}${item.url}`,
    })),
  };
}

/** Odvozený SEO záznam ze slug path (blog / novinky / produkt / webinar). */
function pageFromSitemapPath(pathname, productsBySlug = new Map()) {
  if (pathname.startsWith('/blog/')) {
    const slug = pathname.slice('/blog/'.length);
    const post = CONTENT_BY_SLUG.blog.get(decodeURIComponent(slug)) || null;
    const title = plainText(post?.title || '', 110) || slugToTitle(slug);
    const postText = contentText(post);
    const postImage = absoluteImageUrl(post?.coverImage || post?.image);
    return {
      path: pathname,
      title,
      description:
        postText || `${title} — článek na blogu Vividbooks o moderním vzdělávání a digitálních učebnicích.`,
      ...(postImage ? { image: postImage, imageAlt: title } : {}),
      h1: title,
      h2: 'Blog Vividbooks',
      answer: `${title}. Článek Vividbooks o vzdělávání, výuce a digitálních učebnicích pro české základní školy.`,
      jsonLd: [
        breadcrumbJsonLd([
          { name: 'Blog', url: '/blog' },
          { name: title, url: pathname },
        ]),
        {
          '@context': 'https://schema.org',
          '@type': 'Article',
          headline: title,
          description: postText || `${title} — blog Vividbooks`,
          author: { '@type': 'Organization', name: SITE_NAME },
          publisher: {
            '@type': 'Organization',
            name: SITE_NAME,
            logo: { '@type': 'ImageObject', url: `${SITE_URL}/icon-512.png` },
          },
          mainEntityOfPage: { '@type': 'WebPage', '@id': `${SITE_URL}${pathname}` },
        },
      ],
    };
  }

  if (pathname.startsWith('/novinky/')) {
    const slug = pathname.slice('/novinky/'.length);
    const item = CONTENT_BY_SLUG.novinky.get(decodeURIComponent(slug)) || null;
    const title = plainText(item?.title || '', 110) || slugToTitle(slug);
    const itemText = contentText(item);
    const itemImage = absoluteImageUrl(item?.coverImage || item?.image);
    return {
      path: pathname,
      title,
      description: itemText || `${title} — novinka z Vividbooks o produktech a digitálních učebnicích.`,
      ...(itemImage ? { image: itemImage, imageAlt: title } : {}),
      h1: title,
      h2: 'Novinky Vividbooks',
      answer: `${title}. Aktuální novinka z Vividbooks — informace o produktech, aktualizacích a dění ve firmě.`,
      jsonLd: [
        breadcrumbJsonLd([
          { name: 'Novinky', url: '/novinky' },
          { name: title, url: pathname },
        ]),
      ],
    };
  }

  if (pathname.startsWith('/produkt/')) {
    const slug = decodeURIComponent(pathname.slice('/produkt/'.length));
    const catalogProduct = productsBySlug.get(slug) || null;
    const title = String(catalogProduct?.name || '').trim() || slugToTitle(slug);
    const rawDescription = String(catalogProduct?.description || '').trim();
    const description =
      rawDescription ||
      `${title} — produkt Vividbooks pro základní školy. Pracovní sešity a digitální učebnice.`;
    const image = String(catalogProduct?.image || '').trim() || undefined;
    const priceKc = catalogProduct ? parseProductPriceKc(catalogProduct) : null;
    const price = priceKc === null ? null : formatOfferPrice(priceKc);
    const category = String(catalogProduct?.category || '').trim();

    const jsonLd = [
      breadcrumbJsonLd([
        { name: 'Katalog', url: '/' },
        ...(category
          ? [{
              name: category,
              url: `/predmet/${slugifyText(category)}`,
            }]
          : []),
        { name: title, url: pathname },
      ]),
    ];

    // Product snippet vyžaduje validní offers.price — bez ceny schema nevypisujeme.
    // Merchant listings doporučují i offers.validFrom (spolu s priceValidUntil).
    if (price !== null) {
      const validFrom = new Date().toISOString().slice(0, 10);
      const priceValidUntil = new Date();
      priceValidUntil.setFullYear(priceValidUntil.getFullYear() + 1);
      jsonLd.push({
        '@context': 'https://schema.org',
        '@type': 'Product',
        name: title,
        description: description.slice(0, 5000),
        ...(image ? { image } : {}),
        ...(category ? { category } : {}),
        brand: { '@type': 'Brand', name: SITE_NAME },
        offers: {
          '@type': 'Offer',
          url: `${SITE_URL}${pathname}`,
          price,
          priceCurrency: 'CZK',
          validFrom,
          priceValidUntil: priceValidUntil.toISOString().slice(0, 10),
          availability: 'https://schema.org/InStock',
          itemCondition: 'https://schema.org/NewCondition',
          seller: { '@type': 'Organization', name: SITE_NAME },
        },
      });
    }

    return {
      path: pathname,
      title,
      description: description.slice(0, 300),
      h1: title,
      h2: category || 'Produkt Vividbooks',
      answer: `${title} je produkt Vividbooks pro české základní školy. Součást nabídky pracovních sešitů a digitálních učebnic s online podporou.`,
      ...(image ? { image, imageAlt: `${title} — ${SITE_NAME}` } : {}),
      jsonLd,
    };
  }

  if (pathname.startsWith('/webinar/')) {
    const rest = pathname.slice('/webinar/'.length);
    // /webinar/:id nebo /webinar/:id/live — bereme jen detail, ne /live /dotaznik
    const id = rest.split('/').filter(Boolean)[0];
    if (!id || rest.includes('/')) {
      // přeskoč nested jako /webinar/x/live pokud path má víc segmentů kromě id
      const parts = rest.split('/').filter(Boolean);
      if (parts.length !== 1) return null;
    }
    const webinar = CONTENT_BY_SLUG.webinar.get(decodeURIComponent(id)) || null;
    const title = webinar?.title ? `Webinář: ${plainText(webinar.title, 100)}` : `Webinář ${slugToTitle(id)}`;
    const webinarText = contentText(webinar);
    const webinarImage = absoluteImageUrl(webinar?.coverImage || webinar?.image);
    return {
      path: pathname,
      title,
      description:
        webinarText ||
        (webinar?.lecturer
          ? `${title}. Webinář Vividbooks pro učitele, vede ${plainText(webinar.lecturer, 60)}. Záznam a materiály k výuce.`
          : `${title} — webinář Vividbooks pro učitele. Interaktivní výuka a digitální učebnice.`),
      ...(webinarImage ? { image: webinarImage, imageAlt: title } : {}),
      h1: title,
      h2: 'Webinář Vividbooks',
      answer: `${title}. Webinář Vividbooks pro učitele — tipy k interaktivní výuce a digitálním učebnicím.`,
      jsonLd: [
        breadcrumbJsonLd([
          { name: 'Webináře', url: '/webinare' },
          { name: title, url: pathname },
        ]),
      ],
    };
  }

  return null;
}

function loadSitemapPaths() {
  const candidates = [
    path.join(outDir, 'sitemap.xml'),
    path.join(root, 'public', 'sitemap.xml'),
  ];
  const sitemapPath = candidates.find((p) => existsSync(p));
  if (!sitemapPath) {
    console.warn('[prerender-seo] sitemap.xml not found — skipping dynamic pages');
    return [];
  }

  const xml = readFileSync(sitemapPath, 'utf8');
  const locs = [...xml.matchAll(/<loc>\s*([^<]+)\s*<\/loc>/gi)].map((m) => m[1].trim());
  const paths = [];

  for (const loc of locs) {
    let pathname;
    try {
      pathname = new URL(loc).pathname.replace(/\/+$/, '') || '/';
    } catch {
      continue;
    }
    if (!SITEMAP_PREFIXES.some((prefix) => pathname.startsWith(prefix))) continue;
    // jen přímé detaily webinářů (/webinar/:id), ne /live /dotaznik
    if (pathname.startsWith('/webinar/')) {
      const parts = pathname.slice('/webinar/'.length).split('/').filter(Boolean);
      if (parts.length !== 1) continue;
    }
    paths.push(pathname);
  }

  return [...new Set(paths)];
}

/**
 * Samostatné stránky pozic (Kariéra) — hlavně kvůli náhledu odkazu při sdílení (název pozice
 * místo obecného Vividbooks). Texty: src/data/careerPositions.json, adresy a zveřejnění:
 * src/config/careerPreview.ts. Neveřejné adresy dostanou noindex.
 */
function careerPositionPages() {
  try {
    const config = readFileSync(path.join(root, 'src/config/careerPreview.ts'), 'utf8');
    const previewPath = config.match(/CAREER_PREVIEW_PATH\s*=\s*'([^']+)'/)?.[1];
    const publicPath = config.match(/CAREER_PUBLIC_PATH\s*=\s*'([^']+)'/)?.[1];
    const isPublic = /CAREER_PUBLIC\s*=\s*true/.test(config);
    const positions = JSON.parse(readFileSync(path.join(root, 'src/data/careerPositions.json'), 'utf8'));
    const pages = [];
    for (const position of positions) {
      if (!position?.published || !position.id || !position.title) continue;
      const base = {
        title: `${position.title} – kariéra`,
        description: position.intro,
        h1: position.title,
        h2: position.place,
        answer: `Vividbooks hledá do týmu: ${position.title} (${position.place}).`,
        // Vlastní náhled pro sdílení (1200×630, public/og/kariera/<id>.png); bez něj obecný.
        ...(existsSync(path.join(root, 'public/og/kariera', `${position.id}.png`))
          ? {
              image: `${SITE_URL}/og/kariera/${position.id}.png`,
              imageAlt: `Kariéra ve Vividbooks: ${position.title} (${position.place})`,
            }
          : {}),
      };
      if (previewPath) pages.push({ ...base, path: `${previewPath}/${position.id}`, noIndex: true });
      // `preview: true` = jen neveřejná adresa (inzerát ke kontrole), veřejnou stránku nedostane.
      if (isPublic && publicPath && !position.preview) pages.push({ ...base, path: `${publicPath}/${position.id}` });
    }
    return pages;
  } catch (e) {
    console.warn('[prerender-seo] Stránky pozic (Kariéra) přeskočeny:', e?.message || e);
    return [];
  }
}

async function collectPages(productsBySlug, homepageHeroOg = null, unpublishedSlugs = new Set()) {
  const byPath = new Map();
  for (const page of SEO_PAGES) {
    byPath.set(page.path, { ...page });
  }
  for (const page of careerPositionPages()) {
    byPath.set(page.path, page);
  }

  // Homepage: z prvního hero slideru (aktuální kampaň) jen OG obrázek. Titulek a popis
  // zůstávají obecné za celé Vividbooks — Google je ukazuje u hledání „vividbooks"
  // (dřív tam svítil „Svět nejen na mapě" z kampaně Atlasu).
  if (homepageHeroOg && byPath.has('/')) {
    const home = byPath.get('/');
    byPath.set('/', {
      ...home,
      ...(homepageHeroOg.image
        ? { image: homepageHeroOg.image, imageAlt: homepageHeroOg.imageAlt }
        : {}),
    });
  }

  let fromSitemap = 0;
  for (const pathname of loadSitemapPaths()) {
    if (byPath.has(pathname)) continue;
    // Starší sitemap (build před nasazením Edge funkce) může neveřejný produkt ještě obsahovat.
    if (pathname.startsWith('/produkt/') && unpublishedSlugs.has(decodeURIComponent(pathname.slice('/produkt/'.length)))) continue;
    const page = pageFromSitemapPath(pathname, productsBySlug);
    if (!page) continue;
    byPath.set(pathname, page);
    fromSitemap += 1;
  }

  // Produkty vždy z živého katalogu — static sitemap často zaostává za novými SKU.
  let fromCatalog = 0;
  for (const [slug, product] of productsBySlug) {
    const pathname = `/produkt/${slug}`;
    const page = pageFromSitemapPath(pathname, productsBySlug);
    if (!page) continue;
    if (!byPath.has(pathname)) fromCatalog += 1;
    byPath.set(pathname, page);
  }

  return { pages: [...byPath.values()], fromSitemap, fromCatalog };
}

async function main() {
  const templatePath = path.join(outDir, 'index.html');
  if (!existsSync(templatePath)) {
    console.error(`[prerender-seo] Missing ${templatePath}. Run vite build first.`);
    process.exit(1);
  }

  // Vite už mohl zapsat homepage — čteme shell před přepsáním curated home stránkou.
  // Pokud už obsahuje seo-prerender (re-run), odebereme body a head SEO blok.
  let template = readFileSync(templatePath, 'utf8');
  template = template.replace(/\n?\s*<!-- SEO prerender \(build-time\) -->[\s\S]*?<!-- \/SEO prerender -->\n?/g, '\n');
  template = template.replace(/<div id="root">[\s\S]*?<\/div>/i, '<div id="root"></div>');
  template = stripShareMeta(template);

  await syncLiveSitemap();

  const { bySlug: productsBySlug, unpublishedSlugs, count: productCount } = await fetchProductsCatalog();
  console.log(`[prerender-seo] Loaded ${productCount} products for Product OG + JSON-LD`);
  if (productCount === 0 && process.env.PRERENDER_ALLOW_EMPTY_CATALOG !== '1') {
    // Bez katalogu by produktové stránky dostaly titulky ze slugu a obecné popisy (stalo se na Vercelu).
    console.error('[prerender-seo] Katalog produktů se nenačetl — build zastaven, aby se nenasadily špatné titulky.');
    process.exit(1);
  }
  await fetchContentCollections();

  const homepageHeroOg = await fetchHomepageHeroOg();
  if (homepageHeroOg?.image) {
    console.log(`[prerender-seo] Homepage OG from hero: ${homepageHeroOg.h1}`);
  } else {
    console.warn('[prerender-seo] Homepage hero OG unavailable — using curated defaults');
  }

  const { pages, fromSitemap, fromCatalog } = await collectPages(productsBySlug, homepageHeroOg, unpublishedSlugs);
  let written = 0;
  let productsWithPrice = 0;

  for (const page of pages) {
    if (page.path.startsWith('/produkt/') && Array.isArray(page.jsonLd)) {
      if (page.jsonLd.some((ld) => ld?.['@type'] === 'Product' && ld?.offers?.price != null)) {
        productsWithPrice += 1;
      }
    }
    const html = applyPageToTemplate(template, page);
    const outPath = outputPathFor(page.path);
    mkdirSync(path.dirname(outPath), { recursive: true });
    writeFileSync(outPath, html, 'utf8');
    written += 1;
  }

  // SPA fallback: obecný brand OG (ne aktuální homepage kampaň). Bez canonical a og:url:
  // dostane ho každá stránka bez vlastního prerenderu (/studenti, /pilotaz…) a canonical
  // na „/" by Googlu tvrdil, že jde o kopii homepage. Správný canonical doplní SEOHead.
  const fallbackHtml = applyPageToTemplate(template, {
    path: '/',
    noCanonical: true,
    title: `${SITE_NAME} – Učení, které inspiruje a baví.`,
    description:
      'Kompletní katalog interaktivních digitálních učebnic a pracovních sešitů Vividbooks pro české základní školy.',
    h1: SITE_NAME,
    h2: 'Digitální učebnice a pracovní sešity pro ZŠ',
    answer:
      'Vividbooks jsou učební materiály pro české základní školy: pracovní sešity a tiskoviny se smysluplně doplňují s online podporou.',
    image: DEFAULT_OG_IMAGE,
    imageAlt: `${SITE_NAME} — učení, které inspiruje a baví`,
  });
  writeFileSync(path.join(outDir, '404.html'), fallbackHtml, 'utf8');
  // Vercel: SPA rewrite míří sem, ne na index.html — homepage nese OG aktuální kampaně
  // (hero slide), a ten by jinak dostal každý odkaz bez vlastního prerenderu
  // (např. produkt založený po posledním buildu).
  writeFileSync(path.join(outDir, 'spa.html'), fallbackHtml, 'utf8');

  console.log(
    `[prerender-seo] Wrote ${written} pages (${SEO_PAGES.length} curated + ${fromSitemap} sitemap + ${fromCatalog} new from catalog; ${productsWithPrice} products with price) + 404.html + spa.html → ${outDir}`,
  );
}

main().catch((err) => {
  console.error('[prerender-seo] Fatal:', err);
  process.exit(1);
});
