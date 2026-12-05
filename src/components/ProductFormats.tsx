import React, { useEffect, useMemo, useState } from 'react';
import { SERIES_BY_GROUP, seriesOfBook, isTestCatalogVisible, digitalScreenContent } from './SeriesCards';
import { TabletMockup } from './DeviceMockups';
import { catalogGroupOf, catalogGroupMembers } from '../utils/catalogGroups';
import { PRINT_BOOK_COVER_DROP_SHADOW } from '../utils/printBookCoverShadow';
import { PisankaAnimation } from './SubjectAnimations';

/**
 * Detail produktu: „Toto učivo můžete pořídit také jako“ — stejný ročník v ostatních řadách předmětu
 * (pracovní sešit, Krok za krokem, Moje …) a digitální učebnice. Pod náhledy krátce rozdíl mezi nimi;
 * texty jsou popisky řad ze SeriesCards (nic se tu nevymýšlí).
 */

const gradeOf = (p: any): string | null => {
  const raw = p?.rocnik;
  if (raw != null && String(raw).trim() !== '') {
    const n = parseInt(String(raw), 10);
    if (!Number.isNaN(n)) return String(n);
  }
  const name = String(p?.name || '');
  // „pro 9. ročník“ i „2. díl (9. ročník)“ (chemie, Moje Chemie)
  const m = name.match(/(\d+)\.\s*(?:ro[čc]n|t[řr][íi]d)/i) || name.match(/pro\s+(\d+)\.\s*d[íi]l/i);
  return m ? m[1] : null;
};

/** Pořadí podob: pracovní sešit, Krok za krokem, „Moje …“ učebnice, ostatní, digitál. */
/** Zeměpis: učebnice a sešity v obou řadách, pořadí a názvy podle Vítka (5. 12. 2026). */
const GEO_FORMATS: Record<string, [number, string]> = {
  'muj-zemepis-regionalni': [2, 'Regionální učebnice'],
  'muj-zemepis-obecny': [3, 'Obecná učebnice'],
  'zemepis-regionalni': [4, 'Regionální pracovní sešit'],
  'zemepis-obecny': [5, 'Obecný pracovní sešit'],
};

const ORDER = (key: string) =>
  GEO_FORMATS[key] ? GEO_FORMATS[key][0] :
  key === 'pro-vsechny' || key === 'sesity' ? 0 : key === 'krok' ? 1 : /^(moje|muj|můj)/.test(key) ? 2 : key === 'digital' ? 9 : 5;

const formatLabel = (s: { key: string; title: string; label: string }): string => {
  if (GEO_FORMATS[s.key]) return GEO_FORMATS[s.key][1];
  if (s.key === 'pro-vsechny' || s.key === 'sesity') return 'Pracovní sešit';
  // Krok za krokem: matematika pracovní sešit, ostatní předměty pracovní učebnice (podle štítku řady).
  if (s.key === 'krok') return /učebnice/i.test(s.label) ? 'Pracovní učebnice Krok za krokem' : 'Pracovní sešit Krok za krokem';
  if (/^(moje|muj|můj)/.test(s.key)) return s.title;
  if (s.key === 'digital') return 'Digitální učebnice';
  return s.title;
};

/** Barva obálky sešitu (průměr horní poloviny obálky, kde bývá podkladová barva) → podklad bloku. */
function useCoverColor(src: string | undefined): string | null {
  const [color, setColor] = useState<string | null>(null);
  useEffect(() => {
    setColor(null);
    if (!src) return;
    let alive = true;
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const w = 40, h = 56;
        const c = document.createElement('canvas');
        c.width = w; c.height = h;
        const ctx = c.getContext('2d');
        if (!ctx) return;
        ctx.drawImage(img, 0, 0, w, h);
        // Okraje horní třetiny (vlevo a vpravo od nápisu) — tam je čistá barva obálky.
        const d = ctx.getImageData(0, 0, w, Math.round(h / 3)).data;
        let r = 0, g = 0, b = 0, n = 0;
        for (let y = 0; y < Math.round(h / 3); y++) {
          for (const x of [1, 2, 3, w - 4, w - 3, w - 2]) {
            const i = (y * w + x) * 4;
            if (d[i + 3] < 200) continue;
            r += d[i]; g += d[i + 1]; b += d[i + 2]; n++;
          }
        }
        if (alive && n) setColor(`rgb(${Math.round(r / n)}, ${Math.round(g / n)}, ${Math.round(b / n)})`);
      } catch {
        /* obrázek bez CORS — zůstane výchozí šedá */
      }
    };
    img.src = src;
    return () => { alive = false; };
  }, [src]);
  return color;
}

const isDarkColor = (rgb: string): boolean => {
  const m = rgb.match(/\d+/g);
  if (!m) return false;
  const [r, g, b] = m.map(Number);
  return 0.299 * r + 0.587 * g + 0.114 * b < 150;
};

type Entry = { key: string; label: string; text: string; about?: string; product: any; digital: boolean };

/** Díl sešitu z názvu („– 2. díl“, „/ 1.díl“); bez dílu 0. */
const partOf = (p: any) => Number(String(p?.name || '').match(/(\d)\.\s*díl/i)?.[1]) || 0;

export function ProductFormats({
  product,
  products,
  onSelect,
}: {
  product: any;
  products: any[];
  onSelect: (p: any) => void;
}) {
  const entries = useMemo<Entry[]>(() => {
    const group = catalogGroupOf(product?.category || '');
    const series = SERIES_BY_GROUP[group];
    if (!series) return [];
    const members = catalogGroupMembers(group);
    const grade = gradeOf(product);
    const pool = products.filter((p) => members.includes(String(p.category || '').trim()) && isTestCatalogVisible(p));
    const out: Entry[] = [];
    for (const s of series) {
      if (!s.typ || s.notFormat) continue;
      const candidates = pool.filter((p) => seriesOfBook(group, p)?.key === s.key);
      const pick = s.digital
        ? candidates[0]
        : candidates.find((p) => String(p.id) === String(product.id)) ??
          // stejný ročník a stejný díl (6. ročník 2. díl ↔ 6. ročník 2. díl), jinak aspoň stejný ročník
          (grade ? candidates.find((p) => gradeOf(p) === grade && partOf(p) === partOf(product)) ?? candidates.find((p) => gradeOf(p) === grade) : undefined);
      if (!pick) continue;
      out.push({ key: s.key, label: formatLabel(s), text: s.description || s.about || '', about: s.about && s.about !== s.description ? s.about : undefined, product: pick, digital: !!s.digital });
    }
    return out.sort((a, b) => ORDER(a.key) - ORDER(b.key));
  }, [product, products]);

  const coverColor = useCoverColor(product?.type === 'online' ? undefined : product?.image);
  const dark = coverColor ? isDarkColor(coverColor) : false;

  if (entries.length < 2) return null;

  return (
    <section className="max-w-[1240px] mx-auto px-3 sm:px-4 lg:pl-3 lg:pr-6 mt-6 lg:mt-12">
      {/* Jako dlaždice řad na homepage: nadpis nahoře, pod ním svislé dlaždice s obálkou na středu (Vítek 29. 11. 2026). */}
      <div
        className="rounded-[32px] bg-[#f8f9fc] p-5 sm:p-8 transition-[background-color] duration-300"
        style={coverColor ? { backgroundColor: coverColor } : undefined}
      >
        <div className="mb-6 max-w-[720px]">
          <h2 className={`font-['Cooper_Light',serif] text-[26px] md:text-[32px] leading-tight mb-2 ${dark ? 'text-white' : 'text-[#001161]'}`}>
            {'Toto učivo můžete pořídit také jako'}
          </h2>
          <p className={`font-['Fenomen_Sans',sans-serif] text-[15px] leading-relaxed ${dark ? 'text-white/85' : 'text-[#001161]/65'}`}>
            {'Každý učitel je jiný a každá třída má jiné potřeby. Proto stejné učivo vydáváme v\u00a0několika podobách – ať učíte spíš klasicky, nebo necháváte žáky bádat a\u00a0objevovat.'}
          </p>
        </div>
        <div className={`grid gap-3 sm:gap-4 sm:grid-cols-2 ${entries.length >= 5 ? 'lg:grid-cols-3 xl:grid-cols-5' : entries.length === 4 ? 'lg:grid-cols-4' : entries.length === 3 ? 'lg:grid-cols-3' : 'lg:grid-cols-2'}`}>
          {entries.map((e) => {
            const current = String(e.product.id) === String(product.id);
            const meta = current
              ? 'Právě prohlížíte'
              : e.digital
                ? 'Digitální přístup'
                : String(e.product.price || '').replace(/,-\s*$/, '\u00a0Kč');
            return (
              <button
                key={e.key}
                type="button"
                onClick={() => !current && onSelect(e.product)}
                aria-current={current ? 'page' : undefined}
                className={`group flex flex-col rounded-[20px] bg-white p-4 text-left transition-all ${
                  current
                    ? `ring-2 ${dark ? 'ring-white' : 'ring-[#001161]'} cursor-default`
                    : 'cursor-pointer hover:-translate-y-0.5'
                }`}
              >
                <span
                  className={`self-start rounded-[8px] px-2.5 py-1 font-['Fenomen_Sans',sans-serif] text-[12px] font-bold ${
                    current ? 'bg-[#001161] text-white' : 'bg-[#f1f3f8] text-[#001161]/70'
                  }`}
                >
                  {meta}
                </span>
                {/* Obálka na středu plochy pevné výšky — všechny dlaždice stejně vysoko */}
                <div className="my-4 flex h-[170px] items-center justify-center">
                  {e.digital && digitalScreenContent(catalogGroupOf(product?.category || '')) ? (
                    // Stejný náhled jako karta digitální učebnice na homepage: tablet s animací / smyčkou předmětu
                    <TabletMockup className="w-[88%] max-w-[230px] transition-transform duration-300 group-hover:-translate-y-1">
                      {digitalScreenContent(catalogGroupOf(product?.category || ''))}
                    </TabletMockup>
                  ) : /p[ií]sank/i.test(`${e.key} ${e.label}`) && !e.digital ? (
                    <PisankaAnimation className="h-[150px] w-[130px]" />
                  ) : e.product.image ? (
                    <img
                      src={e.product.image}
                      alt=""
                      loading="lazy"
                      className={`object-contain transition-transform duration-500 ${
                        current ? '' : 'group-hover:-rotate-[6deg] group-hover:scale-[1.06]'
                      } ${e.digital ? 'max-h-[140px] max-w-[85%]' : 'max-h-[165px] w-auto'}`}
                      style={e.digital ? undefined : { filter: PRINT_BOOK_COVER_DROP_SHADOW }}
                    />
                  ) : null}
                </div>
                <span className="font-['Fenomen_Sans',sans-serif] text-[17px] font-bold leading-snug text-[#001161]">
                  {e.label}
                </span>
                <span className="mt-1 font-['Fenomen_Sans',sans-serif] text-[14px] leading-snug text-[#001161]/60">
                  {e.text}
                </span>
                {/* Čím se podoba liší — rovnou rozbalené (Vítek 29. 11. 2026) */}
                {e.about && (
                  <span className="mt-3 border-t border-[#001161]/8 pt-3 font-['Fenomen_Sans',sans-serif] text-[13.5px] leading-relaxed text-[#001161]/75">
                    {e.about}
                  </span>
                )}
                {!current && (
                  <span className="mt-auto pt-3 font-['Fenomen_Sans',sans-serif] text-[14px] font-bold text-[#5b4fd8] group-hover:underline">
                    {'Zobrazit \u2192'}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
}
