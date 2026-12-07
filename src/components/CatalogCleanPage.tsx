import React, { useEffect, useMemo, useState } from 'react';
import { ArrowUpRight, Award, ChevronLeft, ChevronRight, Check, ShoppingCart, X } from 'lucide-react';
import { useNavigate } from 'react-router';
import { useProducts } from '../contexts/ProductsContext';
import { useCart } from '../contexts/CartContext';
import { ImageWithFallback } from './figma/ImageWithFallback';
import { SEOHead } from './SEOHead';
import { PRINT_BOOK_COVER_DROP_SHADOW } from '../utils/printBookCoverShadow';
import { getProductFlipbookUrl } from '../utils/flipbookPreview';
import { FlipbookPreviewPane } from './FlipbookPreviewPane';
import { MathInteractiveIncluded, FreeDigitalIncluded } from './MathInteractiveIncluded';
import { subjectAnimationFor } from './SubjectAnimations';
import { rvpProductKind } from './WorkbookSvpRvp';
import { pilotSeriesTitleFor } from './PilotProgramPage';
import imgPilotLetadlo from '../assets/pilot-letadlo.svg';
import { LaioutPaperCanvas, PAPER_VARIANTS, type PaperVariant } from './LaioutPaperCanvas';
import { startSchoolOrder } from '../utils/startSchoolOrder';
import { productDetailPath } from '../utils/slugify';
import logoPaths from '../imports/svg-fupfguvmdt';

const FF = "'Fenomen Sans', sans-serif";
const SERIF = "'Cooper Light', serif";
const VIVIDBOOKS_LOGO_VIEWBOX = '0 0 1786.62 869.93';

function VividbooksLogo({ width = 110, color = '#001161' }: { width?: number; color?: string }) {
  return (
    <svg viewBox={VIVIDBOOKS_LOGO_VIEWBOX} fill="none" style={{ width: `${width}px`, height: 'auto', display: 'block' }} aria-label="Vividbooks">
      <path d={logoPaths.p299c6b00} fill={color} />
      <path d={logoPaths.p3cc4870} fill={color} />
      <path d={logoPaths.p98d9300} fill={color} />
      <path d={logoPaths.pf524b00} fill={color} />
      <path d={logoPaths.p26e2d80} fill={color} />
      <path d={logoPaths.p15998cf0} fill={color} />
      <path d={logoPaths.p1bd3b900} fill={color} />
      <path d={logoPaths.p19a24c00} fill={color} />
      <path d={logoPaths.p34d64300} fill={color} />
      <path d={logoPaths.p396dedf0} fill={color} />
    </svg>
  );
}

type CatalogMode = 'subject' | 'grade';

type CatalogNavItem = {
  id: string;
  label: string;
  subject: string;
  gradeBand: '1' | '2';
};

const SUBJECT_ITEMS: CatalogNavItem[] = [
  { id: 'matematika-1', label: 'Matematika', subject: 'Matematika 1. stupeň', gradeBand: '1' },
  { id: 'cesky-jazyk', label: 'Český jazyk', subject: 'Český jazyk', gradeBand: '1' },
  { id: 'prvouka', label: 'Prvouka', subject: 'Prvouka', gradeBand: '1' },
  { id: 'zakovske-knizky', label: 'Žákovské knížky', subject: 'Žákovské knížky', gradeBand: '1' },
  { id: 'matematika-2', label: 'Matematika', subject: 'Matematika 2. stupeň', gradeBand: '2' },
  { id: 'fyzika', label: 'Fyzika', subject: 'Fyzika', gradeBand: '2' },
  { id: 'prirodopis', label: 'Přírodopis', subject: 'Přírodopis', gradeBand: '2' },
  { id: 'chemie', label: 'Chemie', subject: 'Chemie', gradeBand: '2' },
];

const GRADE_ITEMS = [
  { id: 'grade-1', label: '1. ročník', grade: 1 },
  { id: 'grade-2', label: '2. ročník', grade: 2 },
  { id: 'grade-6', label: '6. ročník', grade: 6 },
  { id: 'grade-7', label: '7. ročník', grade: 7 },
  { id: 'grade-8', label: '8. ročník', grade: 8 },
  { id: 'grade-9', label: '9. ročník', grade: 9 },
];

const SUBJECT_ORDER = ['Matematika 1. stupeň', 'Český jazyk', 'Prvouka', 'Žákovské knížky', 'Matematika 2. stupeň', 'Fyzika', 'Přírodopis', 'Chemie'];

/** Katalog 2027/2028: celá nabídka včetně novinek, které jsou v e-shopu zatím skryté. */
const SUBJECT_ITEMS_2027: CatalogNavItem[] = [
  { id: 'matematika-1', label: 'Matematika', subject: 'Matematika 1. stupeň', gradeBand: '1' },
  { id: 'cesky-jazyk', label: 'Český jazyk', subject: 'Český jazyk', gradeBand: '1' },
  { id: 'clovek-a-jeho-svet', label: 'Člověk a jeho svět', subject: 'Člověk a jeho svět', gradeBand: '1' },
  { id: 'informatika', label: 'Informatika', subject: 'Informatika', gradeBand: '1' },
  { id: 'zakovske-knizky', label: 'Žákovské knížky', subject: 'Žákovské knížky', gradeBand: '1' },
  { id: 'matematika-2', label: 'Matematika', subject: 'Matematika 2. stupeň', gradeBand: '2' },
  { id: 'fyzika', label: 'Fyzika', subject: 'Fyzika', gradeBand: '2' },
  { id: 'chemie', label: 'Chemie', subject: 'Chemie', gradeBand: '2' },
  { id: 'prirodopis', label: 'Přírodopis', subject: 'Přírodopis', gradeBand: '2' },
  { id: 'dejepis', label: 'Dějepis', subject: 'Dějepis', gradeBand: '2' },
  { id: 'zemepis', label: 'Zeměpis', subject: 'Zeměpis', gradeBand: '2' },
];

const GRADE_ITEMS_2027 = [1, 2, 3, 4, 6, 7, 8, 9].map((grade) => ({ id: `grade-${grade}`, label: `${grade}. ročník`, grade }));

/** Tituly, které web zatím záměrně neukazuje (leváci mají vlastní přepínač na stránce písanky). */
const HIDDEN_FROM_2027 = /pro lev[aá]ky|prvn[ií] [cč]ten[ií]|[cč]teme o informatice|^[cč]esk[yý] jazyk – pracovn[ií] u[cč]ebnice pro 4\./i;

type CatalogEdition = {
  year: '2026' | '2027';
  path: string;
  subtitle: string;
  subjectItems: CatalogNavItem[];
  subjectOrder: string[];
  gradeItems: Array<{ id: string; label: string; grade: number }>;
};

const EDITION_2026: CatalogEdition = {
  year: '2026',
  path: '/katalog',
  subtitle: 'Pracovních sešitů a učebnic pro školní rok 2026/2027',
  subjectItems: SUBJECT_ITEMS,
  subjectOrder: SUBJECT_ORDER,
  gradeItems: GRADE_ITEMS,
};

const EDITION_2027: CatalogEdition = {
  year: '2027',
  // /katalog i /katalog-2027-2028 ukazují stejnou edici; kanonická adresa je /katalog.
  path: '/katalog',
  subtitle: 'Pracovních sešitů a učebnic pro školní rok 2027/2028',
  subjectItems: SUBJECT_ITEMS_2027,
  subjectOrder: SUBJECT_ITEMS_2027.map((item) => item.subject),
  gradeItems: GRADE_ITEMS_2027,
};

const CatalogEditionContext = React.createContext<CatalogEdition>(EDITION_2026);
const useEdition = () => React.useContext(CatalogEditionContext);

/** Novinka = titul, který je v e-shopu zatím skrytý nebo nevydaný. */
function isNewTitle(product: any): boolean {
  return product?.hideFromCatalog === true || product?.unpublished === true || /p[rř]ipravujeme/i.test(productNote(product));
}

function stripDiacritics(value: string): string {
  return value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
}

function normalizeText(value: unknown): string {
  return stripDiacritics(String(value || '').trim());
}

function productText(product: any): string {
  return [
    product?.name,
    product?.title,
    product?.category,
    product?.description,
    product?.metadata?.subject,
    product?.metadata?.category,
  ].filter(Boolean).join(' ');
}

/** V katalogu 2027/2028 jsou prvouka, vlastivěda a přírodověda jedna oblast Člověk a jeho svět. */
function subjectForEdition(product: any, edition: CatalogEdition): string {
  const subject = subjectForProduct(product);
  if (edition.year === '2027' && (subject === 'Prvouka' || subject === 'Vlastivěda a přírodověda')) return 'Člověk a jeho svět';
  return subject;
}

function subjectForProduct(product: any): string {
  const category = String(product?.category || '').trim();
  if (category === 'Vlastivěda' || category === 'Přírodověda') return 'Vlastivěda a přírodověda';
  if (['Dějepis', 'Zeměpis', 'Informatika'].includes(category)) return category;
  if (SUBJECT_ORDER.includes(category)) return category;

  const text = normalizeText(productText(product));
  const normalizedCategory = normalizeText(category);

  if (normalizedCategory.includes('zakovske knizky') || text.includes('zakovska knizka')) return 'Žákovské knížky';
  if (text.includes('cesky jazyk') || text.includes('cestina') || normalizedCategory.includes('cesky jazyk')) return 'Český jazyk';
  if (text.includes('prvouka') || normalizedCategory.includes('prvouka')) return 'Prvouka';
  if (text.includes('fyzika') || normalizedCategory.includes('fyzika')) return 'Fyzika';
  if (text.includes('prirodopis') || normalizedCategory.includes('prirodopis')) return 'Přírodopis';
  if (text.includes('chemie') || normalizedCategory.includes('chemie')) return 'Chemie';
  if (text.includes('matematika') || normalizedCategory.includes('matematika')) {
    if (
      text.includes('2. stup')
      || normalizedCategory.includes('2. stup')
      || category.includes('2. stupeň')
      || /\b[6-9]\.\s*rocnik/.test(text)
    ) return 'Matematika 2. stupeň';
    return 'Matematika 1. stupeň';
  }
  return category || 'Ostatní';
}

function czechGradeForProduct(product: any): number | null {
  const name = normalizeText(product?.name || '');

  // Písanky: 1.–3. díl je rozdělení v rámci 1. ročníku, ne samostatný ročník.
  if (name.includes('pisanka')) return 1;

  const proGrade = name.match(/pro\s+([1-5])\.\s*rocnik/);
  if (proGrade) return Number(proGrade[1]);

  if (name.includes('predskolak') || name.includes('carymary') || name.includes('caranka')) {
    return 1;
  }

  return 1;
}

function gradeForProduct(product: any): number | null {
  const category = String(product?.category || '').trim();
  const normalizedCategory = normalizeText(category);

  if (category === 'Český jazyk' || normalizedCategory.includes('cesky jazyk')) {
    return czechGradeForProduct(product);
  }

  const rocnik = String(product?.rocnik || '').trim();
  const rocnikMatch = rocnik.match(/([1-9])/);
  if (rocnikMatch) return Number(rocnikMatch[1]);

  const text = normalizeText(productText(product));

  if (normalizedCategory.includes('zakovske knizky') || text.includes('zakovska knizka')) {
    const gradeMatch = text.match(/([1-5])\.\s*rocnik/);
    return gradeMatch ? Number(gradeMatch[1]) : 1;
  }

  const explicit = text.match(/([1-9])\.\s*rocnik/);
  if (explicit) return Number(explicit[1]);

  const afterSubject = text.match(/(?:matematika|fyzika|chemie|prirodopis|prvouka|jazyk)\s+([1-9])\b/);
  if (afterSubject) return Number(afterSubject[1]);

  if (category === 'Chemie') {
    const name = normalizeText(product?.name);
    if (name.includes('1. dil')) return 8;
    if (name.includes('2. dil')) return 9;
  }

  if (category) {
    const gradeMatch = String(product?.name || '').match(/(\d+)/);
    if (gradeMatch) return Number(gradeMatch[1]);
  }

  return null;
}

function partForProduct(product: any): number {
  const text = normalizeText(product?.name);
  const match = text.match(/([1-9])\.\s*dil/);
  return match ? Number(match[1]) : 0;
}

function productSort(a: any, b: any): number {
  const ga = gradeForProduct(a) ?? 99;
  const gb = gradeForProduct(b) ?? 99;
  if (ga !== gb) return ga - gb;
  const pa = partForProduct(a);
  const pb = partForProduct(b);
  if (pa !== pb) return pa - pb;
  return String(a.name || '').localeCompare(String(b.name || ''), 'cs');
}

/** Katalog 2027/2028: řazení po typech řad (Krok za krokem, Pro všechny, Moje…), uvnitř typu ročník a díl. */
const SERIES_RANKS: Array<[RegExp, number, string]> = [
  [/cesky jazyk.*1\. rocnik|slabikar/, 0, 'Český jazyk 1. ročník – Pracovní sešity'],
  [/prvni cteni|poctenicek/, 1, 'Počteníček'],
  [/cteni pro prvnacky/, 1, 'Čtení pro prvňáčky'],
  [/carymary/, 2, 'Čárymáry a Čáranky'],
  [/caranka pro vazane/, 3, 'Čárymáry a Čáranky'],
  [/caranka pro nevazane/, 4, 'Čárymáry a Čáranky'],
  [/pisanka pro vazane/, 5, 'Písanky pro vázané a nevázané písmo'],
  [/pisanka pro nevazane/, 6, 'Písanky pro vázané a nevázané písmo'],
  [/pisanka velkych/, 7, 'Písanka velkých písmen'],
  [/cteni o/, 8, 'Čtení o vlastivědě a přírodovědě'],
  [/atlas/, 90, 'Školní atlasy'],
  [/muj zemepis regionalni|moj[ei] zemepis regionalni/, 31, 'Můj Zeměpis regionální – Učebnice / portfolio'],
  [/zemepis regionalni/, 30, 'Zeměpis regionální – Pracovní sešit'],
  [/muj zemepis obecny|moj[ei] zemepis obecny/, 33, 'Můj Zeměpis obecný – Učebnice / portfolio'],
  [/zemepis obecny/, 32, 'Zeměpis obecný – Pracovní učebnice'],
  [/krok za krokem/, 10, '*'],
  [/pro vsechny/, 20, 'Pracovní sešit pro všechny'],
  [/\bmoj[ei]\b|\bmuj\b/, 40, ''],
  [/badatel/, 50, 'Badatelský deník'],
  [/pocetnicek/, 60, 'Početníček – sbírka příkladů'],
  [/prirodoveda/, 2, 'Vlastivěda a přírodověda – Pracovní učebnice'],
  [/vlastiveda/, 1, 'Vlastivěda a přírodověda – Pracovní učebnice'],
  [/prvouka/, 0, 'Prvouka – Pracovní sešity'],
];

function seriesMatch(product: any): [number, string] {
  const title = displayTitle(product);
  const text = normalizeText(title);
  for (const [re, rank, label] of SERIES_RANKS) {
    if (!re.test(text)) continue;
    if (label === '*') {
      const m = title.match(/pracovn[ií] (se[sš]it|u[cč]ebnice) krok za krokem/i);
      return [rank, m ? m[0].charAt(0).toUpperCase() + m[0].slice(1).toLowerCase() : 'Krok za krokem'];
    }
    if (!label) return [rank, title.replace(/\s+pro\s+\d\..*$/, '').replace(/\s+[–-]\s+\d\.\s*díl.*$/, '').trim()];
    return [rank, label];
  }
  return [0, 'Pracovní sešity'];
}

function seriesRank(product: any): number {
  return seriesMatch(product)[0];
}

/** Rozdělí produkty předmětu (už seřazené) na řady s nadpisem. */
function splitSeries(products: any[]): Array<{ label: string; products: any[] }> {
  const out: Array<{ label: string; products: any[] }> = [];
  for (const product of products) {
    const label = seriesMatch(product)[1];
    const last = out[out.length - 1];
    if (last && last.label === label) last.products.push(product);
    else out.push({ label, products: [product] });
  }
  return out;
}

function productSort2027(a: any, b: any): number {
  const ra = seriesRank(a);
  const rb = seriesRank(b);
  if (ra !== rb) return ra - rb;
  const ga = gradeForProduct(a) ?? 99;
  const gb = gradeForProduct(b) ?? 99;
  if (ga !== gb) return ga - gb;
  const pa = partForProduct(a);
  const pb = partForProduct(b);
  if (pa !== pb) return pa - pb;
  return displayTitle(a).localeCompare(displayTitle(b), 'cs');
}

function displaySubject(subject: string): string {
  return subject;
}

function displayTitle(product: any): string {
  return String(product?.name || product?.title || 'Produkt').replace(/\s+/g, ' ').trim();
}

function displayPrice(product: any): string {
  const raw = String(product?.price || '').trim();
  // Zástupné hodnoty typu „[CENA]“ nejsou cena — neukazovat.
  if (!raw || !/\d/.test(raw)) return '';
  if (/kč/i.test(raw)) return raw;
  return `${raw.replace(/,\s*[–-]\s*$/, '').replace(/\s*Kc$/i, '')} Kč,-`;
}

function productNote(product: any): string {
  return String(product?.note || product?.poznamka || product?.metadata?.poznamka || product?.metadata?.note || '').trim();
}

function isAvailabilityNote(note: string): boolean {
  return /dost|dub|kv[eě]t|[cč]erv|srp|z[aá][rř]|[rř][íi]j|list|pros|led|[uú]n|b[rř]ez/i.test(note);
}

function subjectSectionId(subject: string): string {
  return `catalog-subject-${stripDiacritics(subject).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}`;
}

function gradeSectionId(grade: number): string {
  return `catalog-grade-${grade}`;
}

function scrollToSection(id: string) {
  const el = document.getElementById(id);
  if (!el) return;
  el.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function productDescription(product: any): string {
  const raw = String(product?.description || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
  if (raw) return raw;
  // Plánované tituly bez vlastního popisu nedostanou obecný text o pracovní učebnici (u čtení, písanek či atlasů je nesmyslný).
  if (isNewTitle(product)) return '';
  return 'Pracovní učebnice vede žáky k pochopení látky jako smysluplné, užitečné a hodnotné činnosti. Podporuje samostatné uvažování, práci s chybou a propojení se světem kolem nich.';
}

function productMeta(product: any): Array<{ label: string; value: string }> {
  const rows = [
    { label: 'Autoři', value: product?.autori },
    { label: 'Počet stran', value: product?.pocetStranek },
    { label: 'Formát', value: product?.format },
    { label: 'ISBN', value: product?.isbn || product?.metadata?.isbn },
    { label: 'Cena', value: displayPrice(product) },
    { label: 'Doložka MŠMT', value: product?.dolozka ? 'Ano' : '' },
  ];
  return rows
    .map((row) => ({ label: row.label, value: String(row.value || '').trim() }))
    .filter((row) => row.value);
}

function isCatalogProduct(product: any, edition: CatalogEdition = EDITION_2026): boolean {
  if (product?.handedness === 'left') return false;
  if (edition.year === '2027') {
    if (HIDDEN_FROM_2027.test(String(product?.name || ''))) return false;
  } else if (product?.hideFromCatalog) return false;
  if (product?.type === 'workbook') return true;
  const category = normalizeText(product?.category);
  return product?.type === 'merch' && category.includes('zakovske knizky');
}

function groupProducts(products: any[], edition: CatalogEdition) {
  const map = new Map<string, any[]>();
  for (const product of products.filter((p) => isCatalogProduct(p, edition)).sort(edition.year === '2027' ? productSort2027 : productSort)) {
    const subject = subjectForEdition(product, edition);
    if (!map.has(subject)) map.set(subject, []);
    map.get(subject)!.push(product);
  }
  return edition.subjectOrder
    .filter((subject) => (map.get(subject)?.length || 0) > 0)
    .map((subject) => ({ subject, products: map.get(subject)! }));
}

function productsForGrade(products: any[], grade: number, edition: CatalogEdition): any[] {
  const order = edition.subjectOrder;
  return products
    .filter((p) => isCatalogProduct(p, edition))
    .filter((product) => gradeForProduct(product) === grade)
    .sort((a, b) => {
      const sa = order.indexOf(subjectForEdition(a, edition));
      const sb = order.indexOf(subjectForEdition(b, edition));
      if (sa !== sb) return (sa === -1 ? 99 : sa) - (sb === -1 ? 99 : sb);
      return edition.year === '2027' ? productSort2027(a, b) : productSort(a, b);
    });
}

function CatalogHero() {
  const edition = useEdition();
  const is2027 = edition.year === '2027';
  const variant = useMemo<PaperVariant>(() => {
    const v = typeof window === 'undefined' ? null : new URLSearchParams(window.location.search).get('hlavicka');
    return v && v in PAPER_VARIANTS ? (v as PaperVariant) : 'obalky';
  }, []);
  return (
    <section
      className={`relative isolate overflow-hidden rounded-[34px] px-5 py-10 text-center md:px-10 md:py-12 ${
        is2027 ? 'text-white' : 'bg-[#ffae8a] text-[#001161] shadow-[0_18px_48px_rgba(255,174,138,0.22)]'
      }`}
      style={is2027 ? { backgroundColor: PAPER_VARIANTS[variant].bg } : undefined}
    >
      {is2027 ? <LaioutPaperCanvas variant={variant} /> : null}
      <div className="relative z-10" style={is2027 ? { textShadow: '0 2px 16px rgba(0,0,0,0.35)' } : undefined}>
      <div className="mb-4 flex justify-center">
        <VividbooksLogo width={96} color={is2027 ? '#ffffff' : '#001161'} />
      </div>
      <h1 className="text-[58px] font-normal leading-[0.92] md:text-[82px]" style={{ fontFamily: SERIF }}>
        {'Katalog'}
      </h1>
      <p className={`mt-3 text-[15px] font-normal md:text-[17px] ${is2027 ? 'text-white/85' : 'text-[#001161]/75'}`} style={{ fontFamily: FF }}>
        {edition.subtitle}
      </p>
      <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
        <Badge inverse={is2027}>{'Doložky MŠMT'}</Badge>
        <Badge inverse={is2027}>{'Podle RVP'}</Badge>
      </div>
      <p className="mt-7 text-[22px] font-normal md:text-[24px]" style={{ fontFamily: FF }}>
        {'Děkujeme že s námi učíte!'}
      </p>
      </div>
    </section>
  );
}

function Badge({ children, inverse = false }: { children: React.ReactNode; inverse?: boolean }) {
  return (
    <span
      className={`inline-flex items-center gap-2 rounded-lg border px-3 py-2 text-[13px] font-normal ${inverse ? 'border-white text-white' : 'border-[#001161] text-[#001161]'}`}
      style={{ fontFamily: FF }}
    >
      <span className={`flex size-4 items-center justify-center rounded-full ${inverse ? 'bg-white text-[#06051A]' : 'bg-[#001161] text-white'}`}>
        <Check className="size-3" strokeWidth={3} />
      </span>
      {children}
    </span>
  );
}

function BookTile({
  product,
  promotionBadges,
  onClick,
}: {
  product: any;
  promotionBadges: string[];
  onClick: () => void;
}) {
  const note = productNote(product);
  const availNote = note && isAvailabilityNote(note) ? note : null;
  const edition = useEdition();
  // Štítek „Připravujeme“ na obálce nechceme — nevydaný titul dostane jen Novinku.
  const coverNote = note && !isAvailabilityNote(note) && !/p[rř]ipravujeme/i.test(note) ? note : (edition.year === '2027' && isNewTitle(product) ? 'Novinka' : null);

  return (
    <button
      type="button"
      onClick={onClick}
      className="group flex min-w-[138px] flex-col items-center text-center outline-none"
    >
      <div className="relative flex h-[210px] w-full items-end justify-center md:h-[235px]">
        {promotionBadges.length > 0 ? (
          <div className="pointer-events-none absolute left-0 top-[34%] z-10 flex max-w-[calc(100%-0.5rem)] flex-col items-start gap-1">
            {promotionBadges.map((label, index) => (
              <span
                key={`${label}-${index}`}
                className="max-w-full truncate rounded-[8px] bg-[#ff2e43] px-2 py-0.5 text-[9px] font-normal uppercase tracking-wide text-white shadow-md ring-1 ring-white/50"
                style={{ fontFamily: FF }}
                title={label}
              >
                {label}
              </span>
            ))}
          </div>
        ) : null}
        {coverNote ? (
          <span
            className={`pointer-events-none absolute right-0 top-2 z-10 max-w-[92%] truncate rounded-[8px] font-normal uppercase tracking-wide text-white shadow-md ${
              coverNote === 'Novinka' ? 'bg-[#ff2e43] px-3 py-1 text-[12px]' : 'bg-[#001161] px-2 py-0.5 text-[9px]'
            }`}
            style={{ fontFamily: FF }}
            title={coverNote}
          >
            {coverNote}
          </span>
        ) : null}
        {product.image ? (
          <ImageWithFallback
            src={product.image}
            alt={displayTitle(product)}
            className="h-[92%] w-auto max-w-full object-contain object-bottom transition-transform duration-300 group-hover:-translate-y-2 group-hover:-rotate-3 group-hover:scale-[1.04]"
            style={{ filter: PRINT_BOOK_COVER_DROP_SHADOW }}
          />
        ) : (
          <span className="h-[82%] w-[118px] rounded-xl bg-[#f2f0da] shadow-md" />
        )}
      </div>
      <span className="mt-3 line-clamp-2 text-[13px] font-normal leading-tight text-[#001161]" style={{ fontFamily: FF }}>
        {displayTitle(product)}
      </span>
      <div className="mt-1 flex flex-wrap items-center justify-center gap-1.5">
        {displayPrice(product) ? (
          <span className="text-[12px] font-normal text-[#001161]/55" style={{ fontFamily: FF }}>
            {displayPrice(product)}
          </span>
        ) : null}
        {availNote ? (
          <span
            className="inline-flex items-center rounded-xl border border-[#FF9900]/25 bg-[#FFF3E0] px-2 py-[2px] text-[9px] font-normal uppercase tracking-wide text-[#E06800]"
            style={{ fontFamily: FF }}
          >
            {availNote}
          </span>
        ) : null}
      </div>
    </button>
  );
}

function CatalogSidebar({
  mode,
  setMode,
  selectedSubject,
  onSelectSubject,
  selectedGrade,
  onSelectGrade,
  onSchoolOrder,
  schoolOrderCount,
}: {
  mode: CatalogMode;
  setMode: (mode: CatalogMode) => void;
  selectedSubject: string;
  onSelectSubject: (subject: string) => void;
  selectedGrade: number;
  onSelectGrade: (grade: number) => void;
  onSchoolOrder: () => void;
  schoolOrderCount: number;
}) {
  const edition = useEdition();
  return (
    <aside className="sticky top-0 hidden h-dvh w-[268px] shrink-0 flex-col overflow-y-auto border-r border-[#001161]/8 bg-white px-5 py-8 lg:flex">
      <p className="mb-3 text-[10px] font-normal uppercase tracking-[0.18em] text-[#001161]/35" style={{ fontFamily: FF }}>
        {'Řazení'}
      </p>
      <div className="space-y-2">
        <SidebarButton active={mode === 'subject'} onClick={() => setMode('subject')}>
          {'Podle předmětů'}
        </SidebarButton>
        <SidebarButton active={mode === 'grade'} onClick={() => setMode('grade')}>
          {'Podle ročníků'}
        </SidebarButton>
      </div>

      {mode === 'subject' ? (
        <div className="mt-8 space-y-6">
          <SubjectSection
            title="1. stupeň"
            items={edition.subjectItems.filter((item) => item.gradeBand === '1')}
            selectedSubject={selectedSubject}
            onSelectSubject={onSelectSubject}
          />
          <SubjectSection
            title="2. stupeň"
            items={edition.subjectItems.filter((item) => item.gradeBand === '2')}
            selectedSubject={selectedSubject}
            onSelectSubject={onSelectSubject}
          />
        </div>
      ) : (
        <div className="mt-8">
          <p className="mb-4 text-[10px] font-normal uppercase tracking-[0.18em] text-[#001161]/35" style={{ fontFamily: FF }}>
            {'Ročníky'}
          </p>
          <div className="space-y-0.5">
            {edition.gradeItems.map((item) => (
              <FilterButton key={item.id} active={selectedGrade === item.grade} onClick={() => onSelectGrade(item.grade)}>
                {item.label}
              </FilterButton>
            ))}
          </div>
        </div>
      )}

      <div className="mt-auto pt-8">
        <button
          type="button"
          onClick={onSchoolOrder}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#3d3d3d] px-4 py-3 text-[14px] font-normal text-white transition-colors hover:bg-[#555]"
          style={{ fontFamily: FF }}
        >
          <ShoppingCart className="size-4 shrink-0" />
          <span>{'Objednat pro školu'}</span>
          {schoolOrderCount > 0 ? (
            <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-white text-[11px] font-normal text-[#001161]">
              {schoolOrderCount}
            </span>
          ) : null}
        </button>
      </div>
    </aside>
  );
}

function SidebarButton({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`w-full rounded-xl px-4 py-2.5 text-left text-[16px] font-normal transition-colors ${
        active ? 'bg-[#001161] text-white' : 'text-[#001161] hover:bg-[#f3f4fb]'
      }`}
      style={{ fontFamily: FF }}
    >
      {children}
    </button>
  );
}

function FilterButton({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`w-full rounded-xl px-4 py-[7px] text-left text-[16px] font-normal leading-snug transition-colors ${
        active ? 'bg-[#c8d7f7] text-[#001161]' : 'text-[#001161] hover:bg-[#f3f4fb]'
      }`}
      style={{ fontFamily: FF }}
    >
      {children}
    </button>
  );
}

function SubjectSection({
  title,
  items,
  selectedSubject,
  onSelectSubject,
}: {
  title: string;
  items: CatalogNavItem[];
  selectedSubject: string;
  onSelectSubject: (subject: string) => void;
}) {
  return (
    <div>
      <p className="mb-2 pl-4 text-[11px] font-normal uppercase tracking-[0.18em] text-[#001161]/40" style={{ fontFamily: FF }}>
        {title}
      </p>
      <div className="space-y-0.5">
        {items.map((item) => (
          <FilterButton
            key={item.id}
            active={selectedSubject === item.subject}
            onClick={() => onSelectSubject(item.subject)}
          >
            {item.label}
          </FilterButton>
        ))}
      </div>
    </div>
  );
}

function MobileFilters({
  mode,
  setMode,
  selectedSubject,
  onSelectSubject,
  selectedGrade,
  onSelectGrade,
}: {
  mode: CatalogMode;
  setMode: (mode: CatalogMode) => void;
  selectedSubject: string;
  onSelectSubject: (subject: string) => void;
  selectedGrade: number;
  onSelectGrade: (grade: number) => void;
}) {
  const edition = useEdition();
  const pillBase = 'rounded-[8px] px-3 py-2 text-[12px] font-normal leading-tight sm:px-4 sm:text-[13px]';

  return (
    <div className="mb-8 mt-8 lg:hidden">
      <div className="mb-8 flex flex-wrap gap-3">
        <button
          type="button"
          onClick={() => setMode('subject')}
          className={`${pillBase} ${mode === 'subject' ? 'bg-[#001161] text-white' : 'bg-[#eef2fb] text-[#001161]'}`}
          style={{ fontFamily: FF }}
        >
          {'Podle předmětů'}
        </button>
        <button
          type="button"
          onClick={() => setMode('grade')}
          className={`${pillBase} ${mode === 'grade' ? 'bg-[#001161] text-white' : 'bg-[#eef2fb] text-[#001161]'}`}
          style={{ fontFamily: FF }}
        >
          {'Podle ročníků'}
        </button>
      </div>

      {mode === 'subject' ? (
        <div className="space-y-6">
          {(['1', '2'] as const).map((band) => {
            const items = edition.subjectItems.filter((item) => item.gradeBand === band);
            if (items.length === 0) return null;
            return (
              <div key={band}>
                <p
                  className="mb-3 text-[10px] font-normal uppercase tracking-[0.16em] text-[#001161]/35"
                  style={{ fontFamily: FF }}
                >
                  {band === '1' ? '1. stupeň' : '2. stupeň'}
                </p>
                <div className="flex flex-wrap gap-2">
                  {items.map((item) => (
                    <button
                      type="button"
                      key={item.id}
                      onClick={() => onSelectSubject(item.subject)}
                      className={`${pillBase} ${
                        selectedSubject === item.subject
                          ? 'bg-[#c8d7f7] text-[#001161]'
                          : 'border border-[#001161]/8 bg-white text-[#001161]'
                      }`}
                      style={{ fontFamily: FF }}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="flex flex-wrap gap-2">
          {edition.gradeItems.map((item) => (
            <button
              type="button"
              key={item.id}
              onClick={() => onSelectGrade(item.grade)}
              className={`${pillBase} ${
                selectedGrade === item.grade
                  ? 'bg-[#c8d7f7] text-[#001161]'
                  : 'border border-[#001161]/8 bg-white text-[#001161]'
              }`}
              style={{ fontFamily: FF }}
            >
              {item.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function ProductModal({
  product,
  onClose,
  onPrev,
  onNext,
  onSchoolOrder,
  onOpenDetail,
}: {
  product: any;
  onClose: () => void;
  onPrev: () => void;
  onNext: () => void;
  onSchoolOrder: (product: any) => void;
  onOpenDetail?: (product: any) => void;
}) {
  const meta = productMeta(product);
  // Nevydané novinky se zatím nelistují (náhled by ukazoval rozpracovanou verzi).
  const unreleased = isNewTitle(product) || (() => {
    const note = productNote(product);
    return Boolean(note) && isAvailabilityNote(note);
  })();
  const flipbookUrl = unreleased ? null : getProductFlipbookUrl(product);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
      if (flipbookUrl) return;
      if (event.key === 'ArrowLeft') onPrev();
      if (event.key === 'ArrowRight') onNext();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [flipbookUrl, onClose, onNext, onPrev]);

  return (
    <div className="fixed inset-0 z-[120] bg-black/72 px-3 py-6 backdrop-blur-sm md:px-8" onClick={onClose}>
      <button
        type="button"
        onClick={(event) => {
          event.stopPropagation();
          onPrev();
        }}
        className="fixed left-3 top-1/2 z-[130] hidden size-12 -translate-y-1/2 items-center justify-center rounded-full bg-white text-[#001161] shadow-xl md:flex"
        aria-label="Předchozí produkt"
      >
        <ChevronLeft className="size-7" />
      </button>
      <button
        type="button"
        onClick={(event) => {
          event.stopPropagation();
          onNext();
        }}
        className="fixed right-3 top-1/2 z-[130] hidden size-12 -translate-y-1/2 items-center justify-center rounded-full bg-white text-[#001161] shadow-xl md:flex"
        aria-label="Další produkt"
      >
        <ChevronRight className="size-7" />
      </button>

      <div
        className="mx-auto grid h-[min(calc(100dvh-48px),840px)] w-full max-w-[1380px] overflow-hidden rounded-[34px] bg-white shadow-2xl md:grid-cols-[1.15fr_0.85fr]"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="min-h-0 bg-[#f3f3f0]">
          {flipbookUrl ? (
            <FlipbookPreviewPane
              flipbookUrl={flipbookUrl}
              title={displayTitle(product)}
            />
          ) : (
            <div className="flex h-full items-center justify-center px-8 py-10">
              {product.image ? (
                <ImageWithFallback
                  src={product.image}
                  alt={displayTitle(product)}
                  className="max-h-[72%] w-auto max-w-[58%] object-contain"
                  style={{ filter: 'drop-shadow(-6px 12px 24px rgba(0,17,97,0.2))' }}
                  priority
                />
              ) : (
                <div className="h-[420px] w-[290px] rounded-2xl bg-[#f2f0da] shadow-xl" />
              )}
            </div>
          )}
        </div>

        <article className="relative min-h-0 overflow-y-auto px-8 py-10 text-[#001161] md:px-14 md:py-14">
          <button
            type="button"
            onClick={onClose}
            className="absolute right-5 top-5 flex size-11 items-center justify-center rounded-full bg-[#f3f4fb] text-[#001161] transition-colors hover:bg-[#e6e9f7]"
            aria-label="Zavřít detail"
          >
            <X className="size-5" />
          </button>

          <p className="mb-3 text-[12px] font-normal uppercase tracking-[0.14em] text-[#001161]/36" style={{ fontFamily: FF }}>
            {displaySubject(subjectForProduct(product))}
          </p>
          <h2 className="max-w-[560px] border-b border-[#001161]/8 pb-8 text-[34px] font-normal leading-[1.04] md:text-[44px]" style={{ fontFamily: SERIF }}>
            {displayTitle(product)}
          </h2>

          {meta.length > 0 ? (
            <dl className="mt-9 grid grid-cols-2 gap-x-14 gap-y-8">
              {meta.map((row) => (
                <div key={row.label} className={row.label === 'Autoři' ? 'col-span-2' : ''}>
                  <dt className="mb-2 text-[10px] font-normal uppercase tracking-[0.18em] text-[#001161]/30" style={{ fontFamily: FF }}>
                    {row.label}
                  </dt>
                  <dd className="text-[15px] font-normal leading-snug text-[#001161]" style={{ fontFamily: FF }}>
                    {row.value}
                  </dd>
                </div>
              ))}
            </dl>
          ) : null}

          {productDescription(product) ? (
            <>
              <div className="my-9 border-t border-[#001161]/8" />
              <p className="text-[17px] leading-[1.65] text-[#001161]/78" style={{ fontFamily: FF }}>
                {productDescription(product)}
              </p>
            </>
          ) : null}
          <button
            type="button"
            onClick={() => onSchoolOrder(product)}
            className="mt-8 flex w-full items-center justify-center gap-2 rounded-[14px] bg-[#001161] px-4 py-3.5 text-[15px] font-normal text-white transition-colors hover:bg-[#000a3d]"
            style={{ fontFamily: FF }}
          >
            <ShoppingCart className="size-4 shrink-0" />
            {'Objednat pro školu'}
          </button>
          {onOpenDetail ? (
            <button
              type="button"
              onClick={() => onOpenDetail(product)}
              className="mt-3 flex w-full items-center justify-center gap-2 rounded-[14px] border border-[#001161]/15 bg-white px-4 py-3.5 text-[15px] font-normal text-[#001161] transition-colors hover:bg-[#f3f4fb]"
              style={{ fontFamily: FF }}
            >
              {'Otevřít v e-shopu'}
              <ArrowUpRight className="size-4 shrink-0" />
            </button>
          ) : null}
          <ProductPerks product={product} onOpenDetail={onOpenDetail} />
        </article>
      </div>
    </div>
  );
}

/** Ročníky, ke kterým aplikace má hotové ŠVP podle nové revize RVP (stejně jako stránka produktu). */
const RVP_GRADES: Record<string, number[]> = {
  Fyzika: [6, 7, 8, 9],
  Chemie: [8, 9],
  'Přírodopis': [6, 7, 8, 9],
  'Matematika 2. stupeň': [6, 7, 8, 9],
};

/**
 * „Bobánky“ ze stránky produktu v e-shopu: interaktivní / digitální přístup od 15 ks,
 * sešit podle nové revize RVP a Pilotujte s námi u nevydaných titulů.
 */
function ProductPerks({ product, onOpenDetail }: { product: any; onOpenDetail?: (product: any) => void }) {
  if (product?.type !== 'workbook') return null;
  const category = String(product.category || '').trim();
  const name = String(product.name || '');
  const isMath = /^Matematika/.test(category);
  const secondStage = category === 'Matematika 2. stupeň';
  const free15 =
    !isMath &&
    (/od\s*15\s*(ks|kus)/i.test(String(product.description || '')) || ['Fyzika', 'Chemie', 'Přírodopis'].includes(category));
  const grade = parseInt(String(product.rocnik || (name.match(/(\d)\.\s*ročn/i) || [])[1] || ''), 10);
  const rvp =
    (RVP_GRADES[category]?.includes(grade) ?? false) &&
    !(category === 'Chemie' && !/krok za krokem|moje chemie|badatelsk/i.test(name));
  const pilot = pilotSeriesTitleFor(product);
  const open = onOpenDetail ? () => onOpenDetail(product) : undefined;
  if (!isMath && !free15 && !rvp && !pilot) return null;

  const card = 'flex w-full items-center gap-4 rounded-[20px] px-4 py-4 text-left transition-colors';
  return (
    <div className="mt-8 space-y-3">
      {isMath ? (
        <MathInteractiveIncluded
          secondStage={secondStage}
          coverSrc={product.image || undefined}
          illustration={subjectAnimationFor(category, { secondStage })}
          onShowApp={open}
        />
      ) : free15 ? (
        <FreeDigitalIncluded
          coverSrc={product.image || undefined}
          illustration={subjectAnimationFor(category)}
          title={'Od 15\u00a0ks sešitů máte základní digitální přístup zdarma'}
          features={['Učební text', 'Pracovní listy', 'Metodiky', 'Miniaplikace']}
          onShowApp={open}
        />
      ) : null}
      {rvp ? (
        <button type="button" onClick={open} className={`${card} bg-[#FFE3E0] hover:bg-[#FFD6D2]`} style={{ fontFamily: FF }}>
          <span className="flex size-12 shrink-0 items-center justify-center rounded-full bg-white shadow-[0_4px_12px_-4px_rgba(255,59,48,0.45)]">
            <Award className="size-6 text-[#ff3b30]" aria-hidden />
          </span>
          <span className="flex-1 text-[15px] leading-snug text-[#001161]">
            <b>{`${rvpProductKind(name).badge} podle nové revize RVP\u00a0ZV`}</b>
            <span className="block text-[13px] text-[#001161]/65">{`Co to znamená a\u00a0hotové ŠVP pro ${grade}. ročník`}</span>
          </span>
          <ChevronRight className="size-4 shrink-0 text-[#001161]/40" aria-hidden />
        </button>
      ) : null}
      {pilot ? (
        <button type="button" onClick={open} className={`${card} bg-[#EFEAFF] hover:bg-[#E4DCFF]`} style={{ fontFamily: FF }}>
          <img src={imgPilotLetadlo} alt="" className="h-[60px] w-[64px] shrink-0" aria-hidden />
          <span className="flex-1 text-[15px] leading-snug text-[#001161]">
            <b>{'Pilotujte s\u00a0námi nové tituly!'}</b>
            <span className="block text-[13px] text-[#001161]/65">{'Získejte přístup zdarma, my chceme vaši zpětnou vazbu'}</span>
          </span>
          <ChevronRight className="size-4 shrink-0 text-[#001161]/40" aria-hidden />
        </button>
      ) : null}
    </div>
  );
}

function ProductGrid({
  products,
  getProductPromotionCardBadges,
  onOpenProduct,
}: {
  products: any[];
  getProductPromotionCardBadges: (product: any) => string[];
  onOpenProduct: (productId: string) => void;
}) {
  return (
    <div className="grid grid-cols-2 gap-x-6 gap-y-12 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
      {products.map((product) => (
        <BookTile
          key={product.id}
          product={product}
          promotionBadges={getProductPromotionCardBadges(product)}
          onClick={() => onOpenProduct(String(product.id))}
        />
      ))}
    </div>
  );
}

export function Catalog2027Page() {
  return <CatalogCleanPage edition={EDITION_2027} />;
}

export function CatalogCleanPage({ edition = EDITION_2026 }: { edition?: CatalogEdition }) {
  const navigate = useNavigate();
  const { products, isLoading, getProductPromotionCardBadges } = useProducts();
  const { addItem, items } = useCart();
  const [mode, setMode] = useState<CatalogMode>('subject');
  const [selectedSubject, setSelectedSubject] = useState('Matematika 1. stupeň');
  const [selectedGrade, setSelectedGrade] = useState(1);
  const [activeProductId, setActiveProductId] = useState<string | null>(null);

  const handleSchoolOrder = (product?: any) => {
    startSchoolOrder(navigate, { addItem, items }, product);
  };

  const groups = useMemo(() => groupProducts(products, edition), [products, edition]);
  const gradeSections = useMemo(
    () => edition.gradeItems
      .map((item) => ({ ...item, products: productsForGrade(products, item.grade, edition) }))
      .filter((section) => section.products.length > 0),
    [products, edition],
  );
  const visibleProducts = useMemo(
    () => (mode === 'subject'
      ? groups.flatMap((group) => group.products)
      : gradeSections.flatMap((section) => section.products)),
    [gradeSections, groups, mode],
  );

  // Při scrollování zvýrazní v menu předmět (ročník), na jehož sekci se právě díváme.
  useEffect(() => {
    let raf = 0;
    const update = () => {
      raf = 0;
      const ids = mode === 'subject'
        ? groups.map((group) => ({ id: subjectSectionId(group.subject), key: group.subject }))
        : gradeSections.map((section) => ({ id: gradeSectionId(section.grade), key: section.grade }));
      if (ids.length === 0) return;
      const line = window.innerHeight * 0.3;
      let current = ids[0].key;
      for (const item of ids) {
        const el = document.getElementById(item.id);
        if (el && el.getBoundingClientRect().top <= line) current = item.key;
      }
      const doc = document.documentElement;
      if (window.innerHeight + window.scrollY >= doc.scrollHeight - 4) current = ids[ids.length - 1].key;
      if (mode === 'subject') setSelectedSubject(current as string);
      else setSelectedGrade(current as number);
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(update);
    };
    window.addEventListener('scroll', onScroll, { passive: true, capture: true });
    update();
    return () => {
      window.removeEventListener('scroll', onScroll, { capture: true } as any);
      if (raf) cancelAnimationFrame(raf);
    };
  }, [mode, groups, gradeSections]);

  const navigateToSubject = (subject: string) => {
    setSelectedSubject(subject);
    scrollToSection(subjectSectionId(subject));
  };

  const navigateToGrade = (grade: number) => {
    setSelectedGrade(grade);
    scrollToSection(gradeSectionId(grade));
  };

  const activeIndex = activeProductId ? visibleProducts.findIndex((product) => String(product.id) === activeProductId) : -1;
  const activeProduct = activeIndex >= 0 ? visibleProducts[activeIndex] : null;
  const moveModal = (direction: -1 | 1) => {
    if (visibleProducts.length === 0) return;
    const nextIndex = activeIndex >= 0
      ? (activeIndex + direction + visibleProducts.length) % visibleProducts.length
      : 0;
    setActiveProductId(String(visibleProducts[nextIndex].id));
  };

  return (
    <CatalogEditionContext.Provider value={edition}>
      <SEOHead
        title={edition.year === '2027' ? 'Katalog 2027/2028' : 'Katalog'}
        path={edition.path}
        {...(edition.year === '2027'
          ? { image: 'https://www.vividbooks.com/og/katalog-2027-2028.jpg', imageWidth: 1200, imageHeight: 630 }
          : {})}
        description={`Katalog pracovních sešitů a učebnic Vividbooks: ${edition.subtitle.replace(/^Pracovních sešitů a učebnic /, '')}.`}
      />
      <main className="min-h-dvh bg-white text-[#001161]">
        <div className="flex">
          <CatalogSidebar
            mode={mode}
            setMode={setMode}
            selectedSubject={selectedSubject}
            onSelectSubject={navigateToSubject}
            selectedGrade={selectedGrade}
            onSelectGrade={navigateToGrade}
            onSchoolOrder={() => handleSchoolOrder()}
            schoolOrderCount={items.length}
          />
          <div className="min-w-0 flex-1 px-4 py-6 md:px-8 lg:px-9">
            <CatalogHero />
            {edition.year === '2027' ? (
              // Bobánek jako u nejbližšího webináře na homepage, jen červený.
              <div className="mt-5 mb-1 flex justify-center px-4">
                <a
                  href="/nove-rvp"
                  className="inline-flex items-center gap-3 rounded-2xl bg-[#ff2e43] px-5 py-3 text-white no-underline transition-transform hover:scale-[1.03]"
                  style={{ transform: 'rotate(-1.5deg)', fontFamily: FF }}
                >
                  <Award className="size-6 shrink-0" aria-hidden />
                  <span className="flex flex-col gap-0.5">
                    <span className="text-[10px] font-bold uppercase leading-none tracking-widest opacity-80">Nové RVP</span>
                    <span className="text-[15px] font-bold leading-snug md:text-[16px]">{'Naše tituly jsou podle nového RVP\u00a0ZV'}</span>
                  </span>
                  <ChevronRight className="ml-1 size-4 shrink-0 opacity-70" aria-hidden />
                </a>
              </div>
            ) : null}
            <MobileFilters
              mode={mode}
              setMode={setMode}
              selectedSubject={selectedSubject}
              onSelectSubject={navigateToSubject}
              selectedGrade={selectedGrade}
              onSelectGrade={navigateToGrade}
            />

            <section className="mx-auto max-w-[1120px] py-14 md:py-20">
              {isLoading ? (
                <div className="grid grid-cols-2 gap-x-6 gap-y-10 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
                  {Array.from({ length: 10 }).map((_, index) => (
                    <div key={index} className="h-[270px] rounded-3xl bg-[#f5f6fa] motion-safe:animate-pulse" />
                  ))}
                </div>
              ) : mode === 'subject' ? (
                groups.length > 0 ? (
                  <div className="space-y-20 md:space-y-24">
                    {groups.map((group) => (
                      <div
                        key={group.subject}
                        id={subjectSectionId(group.subject)}
                        className="scroll-mt-6"
                      >
                        <h2
                          className="mb-10 text-center text-[34px] font-normal leading-tight md:mb-12 md:text-[46px]"
                          style={{ fontFamily: SERIF }}
                        >
                          {displaySubject(group.subject)}
                        </h2>
                        {(() => {
                          const series = edition.year === '2027' ? splitSeries(group.products) : [];
                          if (series.length < 2) {
                            return (
                              <ProductGrid
                                products={group.products}
                                getProductPromotionCardBadges={getProductPromotionCardBadges}
                                onOpenProduct={setActiveProductId}
                              />
                            );
                          }
                          return (
                            <div className="space-y-14">
                              {series.map((part) => (
                                <div key={part.label}>
                                  <h3
                                    className="mb-8 border-b border-[#001161]/10 pb-3 text-[22px] font-normal leading-tight text-[#001161] md:text-[26px]"
                                    style={{ fontFamily: FF }}
                                  >
                                    {part.label}
                                  </h3>
                                  {part.label.startsWith('Písanky pro vázané') ? (
                                    // Levácké verze v katalogu nemají vlastní karty, jen tuhle zmínku.
                                    <p className="-mt-4 mb-8 inline-flex items-center gap-2 rounded-full bg-[#fff4e5] px-4 py-2 text-[15px] font-semibold text-[#001161]" style={{ fontFamily: FF }}>
                                      ✍️ {'Všechny díly vázané i\u00a0nevázané písanky máme i\u00a0ve\u00a0verzi pro leváky.'}
                                    </p>
                                  ) : null}
                                  <ProductGrid
                                    products={part.products}
                                    getProductPromotionCardBadges={getProductPromotionCardBadges}
                                    onOpenProduct={setActiveProductId}
                                  />
                                </div>
                              ))}
                            </div>
                          );
                        })()}
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="rounded-[28px] bg-[#f7f8fc] px-6 py-14 text-center">
                    <p className="text-[17px] font-normal text-[#001161]/70" style={{ fontFamily: FF }}>
                      {'V katalogu zatím nejsou žádné produkty.'}
                    </p>
                  </div>
                )
              ) : gradeSections.length > 0 ? (
                <div className="space-y-20 md:space-y-24">
                  {gradeSections.map((section) => (
                    <div
                      key={section.id}
                      id={gradeSectionId(section.grade)}
                      className="scroll-mt-6"
                    >
                      <h2
                        className="mb-10 text-center text-[34px] font-normal leading-tight md:mb-12 md:text-[46px]"
                        style={{ fontFamily: SERIF }}
                      >
                        {section.label}
                      </h2>
                      <ProductGrid
                        products={section.products}
                        getProductPromotionCardBadges={getProductPromotionCardBadges}
                        onOpenProduct={setActiveProductId}
                      />
                    </div>
                  ))}
                </div>
              ) : (
                <div className="rounded-[28px] bg-[#f7f8fc] px-6 py-14 text-center">
                  <p className="text-[17px] font-normal text-[#001161]/70" style={{ fontFamily: FF }}>
                    {'V katalogu zatím nejsou žádné produkty.'}
                  </p>
                </div>
              )}
            </section>
          </div>
        </div>
      </main>

      {activeProduct ? (
        <ProductModal
          product={activeProduct}
          onClose={() => setActiveProductId(null)}
          onPrev={() => moveModal(-1)}
          onNext={() => moveModal(1)}
          onSchoolOrder={handleSchoolOrder}
          onOpenDetail={edition.year === '2027' ? (product) => navigate(productDetailPath(product, products)) : undefined}
        />
      ) : null}
    </CatalogEditionContext.Provider>
  );
}
