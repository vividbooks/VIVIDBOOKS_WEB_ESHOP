import { TabletMockup } from './DeviceMockups';
import { NEW_HOMEPAGE_AT_ROOT } from '../config/testHomepage';
import { isBestseller, BESTSELLER_NOTE } from '../data/bestsellers';
import { ZEMEPIS_DIGITAL_TABS } from '../data/zemepisDigitalTabs';
import { HERO_LOOP_RATE } from '../config/heroLoop';
import { WorkbookMethodology } from './WorkbookMethodology';
import { digitalScreenContent } from './SeriesCards';
import React, { useState, useEffect, useRef, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'motion/react';
import { ChevronLeft, ChevronRight, BookOpen, ShoppingCart, Download, ExternalLink, Star, Award, FileText, Calendar, Layers, Hash, User2, BookMarked, CheckCircle2, Maximize2, School, CreditCard, List, Sparkles, Play, ChevronDown, Truck } from 'lucide-react';
import { Link, useNavigate } from 'react-router';
import { WorkbookSvpRvp, rvpProductKind } from './WorkbookSvpRvp';
import { sampleSlugFromUrl } from '../data/rvpSamplePages';
import imgPilotLetadlo from '../assets/pilot-letadlo.svg';
import { PilotSignupForm, pilotSeriesTitleFor } from './PilotProgramPage';
import { ImageWithFallback } from './figma/ImageWithFallback';
import { ProductBookCover } from './ProductBookCover';
import { ProductAuthors } from './ProductAuthors';
import { subjectAnimationFor } from './SubjectAnimations';
import { ProductTeacherReferences } from './ProductTeacherReferences';
import { pickTeacherReferences } from '../data/teacherReferences';
import { UnifiedBookCard } from './UnifiedBookCard';
import { ProductFormats } from './ProductFormats';
import { DigitalLicensePresentation, digitalOverviewTabs, digitalTabText, isBasicAccessTab } from './DigitalLicensePresentation';
import { isTestCatalogVisible } from './SeriesCards';
import { ProductInlineVideo } from './ProductInlineVideo';
import { SUBJECT_CONFIGS } from './subjectConfigs';
import { SubjectAuthorCards } from './SubjectAuthorCards';
import { authorsForProduct, coauthorsFor } from '../data/subjectAuthors';
import { SEOHead, productJsonLd, breadcrumbJsonLd } from './SEOHead';
import { buildOgImageAlt, resolveShareImageUrl } from '../utils/ogImage';
import { marketingUrl } from '../config/marketingSite';
import { useCart } from '../contexts/CartContext';
import { projectId, publicAnonKey } from '../utils/supabase/info';
import { fetchProductStockItem, type ProductStockItem } from '../utils/productStock';
import { resolveProductStockSku } from '../utils/stockSku';
import { productDetailPath, subjectToSlug } from '../utils/slugify';
import { DigitalAccessComparison, COMPARISON_SUBJECTS } from './DigitalAccessComparison';
import { FyzikaAccessJourney } from './FyzikaAccessJourney';
import { MathInteractiveIncluded, FreeDigitalIncluded } from './MathInteractiveIncluded';
import { SubjectAppShowcase } from './SubjectAppShowcase';
import { SubjectMiniApps } from './SubjectMiniApps';
import { SubjectTabsSection } from './SubjectTabsSection';
import { webinarMatchesSubject } from './SubjectWebinarsSlider';
import { useWebinars } from '../contexts/WebinarsContext';
import { getMatematika2TabOverrides } from '../data/matematika2SubjectTabOverrides';
import { ProductComplianceBadge, subjectShowsMsmtDolozkaBadge } from './ProductComplianceBadge';
import { getMerchVariantUnitPriceInHaler, parsePriceTextToKc } from '../utils/productPrice';
import { getProductImage, getProductUnitPriceInHaler, getProductVariantId, isPrintProduct, isUnavailableForCart } from './cartUpsellUtils';
import {
  bundleIsNxPlusOneSubject,
  productMatchesBundleSubjectLabels,
  productBundleDetailPath,
  promotionCardBundlesForProduct,
  NX_PLUS_ONE_REDEEM_NOTE,
  type ProductBundleRecord,
} from '../utils/bundlePricing';
import { ProductBundlePromoTile } from './ProductBundlePromoTile';
import type { MerchVariantOption } from '../types/merchVariants';
import { isMerchWallArtBoardsProduct } from '../utils/merchProducts';
import { mergeSchoolOrderDraft } from '../utils/schoolOrderDraft';
import { PRINT_BOOK_COVER_DROP_SHADOW } from '../utils/printBookCoverShadow';
import { publicAssetUrl } from '../utils/publicAssetUrl';
import { dataLayerItemFromProduct, pushViewContent } from '../utils/dataLayerEcommerce';
import { setCurrentProduct } from '../utils/webAnalytics';
import {
  applyAllDigitalBundleStripe,
  findAllDigitalBundleProduct,
  getDigitalSubjectShortLabel,
} from '../utils/digitalSubscription';
import {
  findPisankaHandednessPair,
  getPisankaHandedness,
} from '../utils/pisankaHandedness';
import { useAppWorkbookForProduct } from '../lib/appLibraryCatalog';

const SERVER = `https://${projectId}.supabase.co/functions/v1/make-server-93a20b6f`;
const CHECKOUT_BOBAN_SCHOOL_IMG = publicAssetUrl('checkout/customer-school.png');
const CHECKOUT_BOBAN_PARENT_IMG = publicAssetUrl('checkout/customer-individual.png');
const AUTH_H = { 'Authorization': `Bearer ${publicAnonKey}`, 'Content-Type': 'application/json' };

/* maps category → tab subject name */
/** Texty prezentace digitálních produktů 1. stupně (obsah ověřený v aplikaci, viz scripts/web-audit/NABIDKA.md). */
const FIRST_STAGE_COPY: Array<{ match: RegExp; title: string; lead: string; heroImage?: string; ctaNote?: string }> = [
  {
    match: /matematika.*1\.\s*stupe/i,
    title: 'Interaktivní matematika k pracovním sešitům',
    lead: 'Každá stránka sešitu na tabuli, řešení u každé úlohy, minihry a Početník. Pro 1. a 2. ročník — zdarma pro školy, které objednají sešity.',
  },
  {
    match: /prvouka|člověk a jeho svět/i,
    title: 'Interaktivní prvouka k pracovním učebnicím',
    lead: 'Řešení všech úloh na tabuli, metodika ke každé hodině, venkovní lekce, přílohy k tisku a minihry. Zdarma pro školy, které objednají pracovní učebnice.',
  },
  {
    match: /český jazyk/i,
    title: 'Písanka online k písankám Vividbooks',
    // Aplikace sama i video Písanky: „Pro všechny je Písanka online zdarma“ (ověřeno 28. 11. 2026).
    lead: 'Aplikace pro nácvik psaní na tabuli, tablet i počítač: animace správných tahů, obtahování za body, hry s písmeny, rytmické rozcvičky a generátor pracovních listů. Pro všechny zdarma.',
    heroImage: '/videa/pisanka-online-asset.png',
    ctaNote: 'Písanka online je pro všechny zdarma — stačí ji otevřít.',
  },
];

const getTabSubjectName = (category: string): string => {
  const s = (category || '').toLowerCase();
  if (s.includes('matematika') && (s.includes('1') || s.includes('prvn'))) return 'Matematika-1';
  if (s.includes('matematika') && (s.includes('2') || s.includes('druh'))) return 'Matematika-2';
  if (s.includes('matematika')) return 'Matematika-1';
  return (category || '').replace(/\s+\d+\.\s*stupe.*$/i, '').trim();
};


/** Digitální licence u vybraných předmětů — náhledy argumentů ze stejných tabů jako „Co vše obsahuje“ na stránce předmětu. */
function isDigitalAccessSubjectCategory(category: string | undefined): boolean {
  const raw = (category || '').toLowerCase().normalize('NFD').replace(/\p{M}/gu, '');
  if (!raw) return false;
  if (raw.includes('matematika')) return true;
  if (raw.includes('fyzika')) return true;
  if (raw.includes('chemie')) return true;
  if (raw.includes('prirodopis')) return true;
  return false;
}

/** Shodná logika jako u přepínačů řad na SubjectPage — jen Matematika 2. stupeň. */
function isMatematika2StupenCategory(category: string | undefined): boolean {
  const c = (category || '').toLowerCase();
  if (!c.includes('matematik')) return false;
  return c.includes('2') || c.includes('druh');
}

/**
 * Digitální licence u předmětů 2. stupně (shodně s řazením v katalogu).
 * Matematika jen2. stupeň; Fyzika / Chemie / Přírodopis bez 1. stupně v kategorii.
 */
function isDigitalLicenseSecondStageOnline(product: any): boolean {
  if (product?.type !== 'online') return false;
  const cat = (product.category || '').trim();
  if (!cat) return false;
  const lower = cat.toLowerCase();
  if (lower.includes('matematika')) {
    if (lower.includes('1.') && lower.includes('stup')) return false;
    return (lower.includes('2.') && lower.includes('stup')) || lower.includes('druh');
  }
  const base = cat.replace(/\s+\d+\.\s*stupe\u0148.*$/i, '').trim();
  return base === 'Fyzika' || base === 'Chemie' || base === 'P\u0159\u00edrodopis';
}

/** Stejné ID jako SubjectPage — video „Rozdíl: Pro všechny vs. Krok za krokem“. */
const MATH_SERIES_DIFF_YOUTUBE_ID = '3QfBy-xJ4Os';

type ProductVideoPreviewParsed =
  | { mode: 'youtube'; embedUrl: string }
  | { mode: 'vimeo'; embedUrl: string }
  | { mode: 'file'; src: string }
  | { mode: 'iframe'; src: string };

/** YouTube / Vimeo / přímý soubor / obecný URL pro iframe v modalu „Ukázka videa“. */
function parseProductVideoPreviewUrl(raw: string): ProductVideoPreviewParsed | null {
  const u = String(raw || '').trim();
  if (!u) return null;
  let m = u.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/)([a-zA-Z0-9_-]{11})/);
  if (m) return { mode: 'youtube', embedUrl: `https://www.youtube.com/embed/${m[1]}?rel=0&modestbranding=1&autoplay=1` };
  m = u.match(/youtube\.com\/embed\/([a-zA-Z0-9_-]+)/i);
  if (m) return { mode: 'youtube', embedUrl: `https://www.youtube.com/embed/${m[1]}?rel=0&modestbranding=1&autoplay=1` };
  m = u.match(/vimeo\.com\/(?:video\/)?(\d+)/i);
  if (m) return { mode: 'vimeo', embedUrl: `https://player.vimeo.com/video/${m[1]}?autoplay=1` };
  if (/\.(mp4|webm|ogg)(\?|#|$)/i.test(u)) return { mode: 'file', src: u };
  return { mode: 'iframe', src: u };
}

const MATH2_COVER_PREVIEW_H = 100;
const MATH2_COVER_PREVIEW_W = 70;

function isMathWorkbookKrokName(name: string | undefined): boolean {
  return /krok\s+za\s+krokem/i.test(name || '');
}

function isMathWorkbookProVsechnyName(name: string | undefined): boolean {
  return /pro\s*v[šs]echny/i.test((name || '').toLowerCase());
}

type Math2WorkbookLine = 'krok' | 'pro-vsechny';

function detectMath2WorkbookLine(name: string | undefined): Math2WorkbookLine | null {
  if (isMathWorkbookKrokName(name)) return 'krok';
  if (isMathWorkbookProVsechnyName(name)) return 'pro-vsechny';
  return null;
}

type RelatedRadaKey = 'krok' | 'pro-vsechny' | 'ucebnice' | 'other';

/** Řady jako v aplikaci (filtr „Řada: Pro všechny · Krok za krokem · Učebnice“). */
const RELATED_RADA_LABELS: Record<RelatedRadaKey, string> = {
  'pro-vsechny': 'Pro v\u0161echny',
  krok: 'Krok za krokem',
  ucebnice: 'U\u010debnice',
  other: 'Ostatn\u00ed',
};

/** Ročník z pole produktu nebo z názvu (např. „pro 6. ročník“, „Matematika 1. ročník“). */
function relatedExtractRocnik(p: { name?: string; rocnik?: string | number }): string | null {
  const raw = p?.rocnik;
  if (raw != null && String(raw).trim() !== '') {
    const n = parseInt(String(raw), 10);
    if (!Number.isNaN(n)) return String(n);
  }
  const name = p?.name || '';
  let m = name.match(/pro\s+(\d+)\.\s*ro/i);
  if (m) return m[1];
  m = name.match(/(\d+)\.\s*ro\u010dn[ií]k/i);
  if (m) return m[1];
  m = name.match(/(\d+)\.\s*ro\u010d\./i);
  if (m) return m[1];
  m = name.match(/matematika\s+(\d+)\.\s*ro/i);
  if (m) return m[1];
  m = name.match(/(?:^|[\s–\-])(\d+)\.\s*ro\u010d\.?(?:\s|$|[–\-])/i);
  if (m) return m[1];
  return null;
}

function relatedExtractRadaKey(p: { name?: string; category?: string; type?: string }): RelatedRadaKey {
  if (isMathWorkbookKrokName(p.name)) return 'krok';
  if (isMathWorkbookProVsechnyName(p.name)) return 'pro-vsechny';
  // Učebnice / portfolio řady „Moje …“ / „Můj …“
  if (/^(moje|můj|muj)\s/i.test(String(p.name || '').trim())) return 'ucebnice';
  // Dosavadní pracovní sešity fyziky a chemie = v aplikaci řada „Pro všechny“.
  if (p.type !== 'online' && /fyzik|chemi/i.test(String(p.category || '')) && /pracovní sešit/i.test(String(p.name || ''))) return 'pro-vsechny';
  return 'other';
}

function parseRocnikDilFromProduct(p: any): { rocnik: number | null; dil: number | null } {
  let rocnik: number | null = p?.rocnik != null && p.rocnik !== '' ? Number(p.rocnik) : null;
  if (rocnik != null && Number.isNaN(rocnik)) rocnik = null;
  const name = String(p?.name || '');
  const dilM = name.match(/(\d+)\.\s*d[ií]l/i);
  const dil = dilM ? parseInt(dilM[1], 10) : null;
  if (rocnik == null) {
    const rm = name.match(/(\d+)\.\s*ro[cč]n[ií]k/i);
    if (rm) rocnik = parseInt(rm[1], 10);
  }
  return { rocnik, dil };
}

/** Druhá řada stejného titulu (ročník + díl) — Mat 2. stupeň, jen tištěné sešity. */
function findMatematika2StupenCounterpartWorkbook(current: any, allProducts: any[]): any | null {
  if (!current || !isMatematika2StupenCategory(current.category)) return null;
  if (current.type === 'online' || current.type === 'license') return null;
  const line = detectMath2WorkbookLine(current.name);
  if (!line) return null;
  const want: Math2WorkbookLine = line === 'krok' ? 'pro-vsechny' : 'krok';
  const { rocnik, dil } = parseRocnikDilFromProduct(current);

  const candidates = allProducts.filter((p: any) => {
    if (p.id === current.id) return false;
    if (!isMatematika2StupenCategory(p.category)) return false;
    if (p.type === 'online' || p.type === 'license') return false;
    const pline = detectMath2WorkbookLine(p.name);
    if (pline !== want) return false;
    const pd = parseRocnikDilFromProduct(p);
    if (rocnik != null && pd.rocnik != null && rocnik !== pd.rocnik) return false;
    if (dil != null && pd.dil != null && dil !== pd.dil) return false;
    return true;
  });

  return candidates.find((p: any) => p.image) || candidates[0] || null;
}

function Math2ComparisonCoverThumb({
  book,
  onClick,
  rotatedDeg,
  className = '',
  zIndex = 1,
}: {
  book: any;
  onClick: () => void;
  rotatedDeg?: number;
  className?: string;
  zIndex?: number;
}) {
  const src = book?.image;
  const wrapStyle: React.CSSProperties = rotatedDeg
    ? {
        transform: `rotate(${rotatedDeg}deg)`,
        transformOrigin: 'bottom left',
        zIndex,
      }
    : { zIndex };

  return (
    <div className={`shrink-0 ${className}`} style={wrapStyle}>
      <button
        type="button"
        onClick={onClick}
        title={book?.name || 'Zobrazit produkt'}
        className="block rounded-none overflow-hidden bg-white shadow-md border border-[#001161]/12 hover:border-[#4B48CC]/35 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#4B48CC]/50 focus-visible:ring-offset-2 focus-visible:ring-offset-[#eef1f7] transition-colors cursor-pointer p-0"
        style={{ width: MATH2_COVER_PREVIEW_W, height: MATH2_COVER_PREVIEW_H }}
      >
        {src ? (
          <ImageWithFallback
            src={src}
            alt={book?.name || ''}
            className="w-full h-full object-cover"
            draggable={false}
          />
        ) : (
          <div
            className="w-full h-full flex items-center justify-center text-[9px] font-bold text-[#001161]/30 text-center px-1 font-['Fenomen_Sans',sans-serif] leading-tight"
            style={{ background: 'linear-gradient(145deg, #f0f2f8, #e4e8f2)' }}
          >
            Sešit
          </div>
        )}
      </button>
    </div>
  );
}

/* ── Mini tab cards for ProductDetailPage ── */
function SubjectTabsGrid({ category }: { category: string }) {
  const [tabs, setTabs] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const scrollRef = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();

  const subjectSlug = subjectToSlug(category);
  const subjectPath = `/predmet/${subjectSlug}`;

  const scroll = (dir: 'left' | 'right') => {
    if (!scrollRef.current) return;
    scrollRef.current.scrollBy({ left: dir === 'left' ? -440 : 440, behavior: 'smooth' });
  };

  useEffect(() => {
    const subjectName = getTabSubjectName(category);
    setLoading(true);
    fetch(`${SERVER}/public/tabs?subject=${encodeURIComponent(subjectName)}`, { headers: AUTH_H })
      .then(r => r.json())
      .then(d => setTabs(d.items || []))
      .catch(() => setTabs([]))
      .finally(() => setLoading(false));
  }, [category]);

  if (loading) return (
    <div className="flex gap-1.5 py-8 justify-center">
      {[0,1,2].map(i => (
        <div key={i} className="w-2 h-2 rounded-full bg-[#001161]/20 animate-pulse" style={{ animationDelay: `${i*0.15}s` }} />
      ))}
    </div>
  );

  if (tabs.length === 0) return null;

  return (
    <div>
      {/* Šipky */}
      <div className="flex items-center justify-center mb-4">
        <div className="flex items-center gap-2">
          <button
            onClick={() => scroll('left')}
            className="w-9 h-9 rounded-full flex items-center justify-center transition-all hover:scale-105 active:scale-95 cursor-pointer shadow-sm"
            style={{ background: '#001161', color: '#fff' }}
            aria-label="Scroll left"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button
            onClick={() => scroll('right')}
            className="w-9 h-9 rounded-full flex items-center justify-center transition-all hover:scale-105 active:scale-95 cursor-pointer shadow-sm"
            style={{ background: '#001161', color: '#fff' }}
            aria-label="Scroll right"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Scroll kontejner — stejný styl jako VividbooksFeatures */}
      <div
        ref={scrollRef}
        className="flex gap-4 overflow-x-auto pb-3"
        style={{ scrollbarWidth: 'none', msOverflowStyle: 'none' }}
      >
        {tabs.map((tab, i) => {
          const bgColor = tab.bgColor || '#f1f3f8';
          return (
            <motion.div
              key={tab.id}
              initial={{ opacity: 0, y: 10 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.05 }}
              transition={{ delay: i * 0.04, duration: 0.22, ease: 'easeOut' }}
              className="rounded-[20px] md:rounded-[24px] flex flex-col overflow-hidden shrink-0"
              style={{ background: bgColor, width: 185, height: 275 }}
            >
              {/* Visual — top 72% */}
              <div
                className="flex items-center justify-center overflow-hidden"
                style={{ height: '72%', padding: '8px 8px 4px' }}
              >
                {tab.contentImage ? (
                  <img
                    src={tab.contentImage}
                    alt={tab.tabText}
                    style={{ width: '100%', height: '100%', objectFit: 'contain', display: 'block' }}
                  />
                ) : (
                  <BookOpen className="w-10 h-10 text-[#001161]/20" />
                )}
              </div>

              {/* Text — bottom 28% */}
              <div
                className="px-4 pb-3 pt-1 flex flex-col gap-1 text-[#001161] items-center justify-end"
                style={{ height: '28%' }}
              >
                <p
                  className="text-[14px] leading-tight text-center"
                  style={{ fontFamily: "'Fenomen Sans', sans-serif", fontWeight: 700 }}
                >
                  {tab.contentHeadline || tab.tabText}
                </p>
              </div>
            </motion.div>
          );
        })}
        <div className="w-4 shrink-0" />
      </div>

      {/* Více o předmětu — pod dlaždicemi */}
      <div className="flex justify-center mt-3">
        <button
          onClick={() => navigate(subjectPath)}
          className="inline-flex items-center gap-1 text-[13px] font-bold text-[#001161] hover:opacity-60 transition-opacity cursor-pointer"
          style={{ fontFamily: "'Fenomen Sans', sans-serif" }}
        >
          Více o předmětu
          <ChevronRight className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
}

/** Náhledy prodejních argumentů (taby předmětu) — stejný vizuální jazyk jako galerie u plakátů, pod hlavním obrázkem digitální licence. */
function DigitalAccessSellingArgumentStrip({
  tabs,
  selectedIndex,
  onSelect,
}: {
  tabs: any[];
  selectedIndex: number;
  onSelect: (index: number) => void;
}) {
  if (!tabs.length) return null;
  return (
    <div
      className="relative z-20 w-full shrink-0 pt-2"
      aria-label="Co obsahuje digitální přístup"
    >
      <div className="flex w-full max-w-full flex-wrap justify-center gap-x-3 gap-y-3 sm:gap-x-4 max-sm:justify-start max-sm:overflow-x-auto max-sm:flex-nowrap max-sm:pb-0.5">
        {tabs.map((tab, i) => {
          const selected = selectedIndex === i;
          const img = typeof tab.contentImage === 'string' ? tab.contentImage.trim() : '';
          const label = String(tab.tabText || tab.contentHeadline || '').trim() || 'Argument';
          const thumbBg =
            typeof tab.bgColor === 'string' && tab.bgColor.trim() ? tab.bgColor.trim() : '#ffffff';
          return (
            <button
              key={tab.id || `tab-${i}`}
              type="button"
              onClick={() => onSelect(i)}
              aria-label={label}
              aria-current={selected ? 'true' : undefined}
              style={{ backgroundColor: thumbBg }}
              className={`shrink-0 overflow-hidden rounded-xl border-2 p-0 transition-all hover:brightness-[1.02] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#001161] ${
                selected
                  ? 'border-[#001161] ring-2 ring-[#001161]/30'
                  : 'border-[#001161]/30 hover:border-[#001161]/55'
              }`}
            >
              <div className="relative flex h-16 w-16 items-center justify-center p-1.5 sm:h-[4.5rem] sm:w-[4.5rem] sm:p-2">
                {img ? (
                  <img
                    src={img}
                    alt=""
                    className="max-h-full max-w-full object-contain"
                    loading="lazy"
                    decoding="async"
                  />
                ) : (
                  <BookOpen className="h-6 w-6 text-[#001161]/30 sm:h-7 sm:w-7" />
                )}
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}

/* ─── Czech locative helper ────────────────────────────── */
const subjectLocative: Record<string, string> = {
  'Matematika':     'v\u00a0Matematice',
  'Fyzika':         've\u00a0Fyzice',
  'Chemie':         'v\u00a0Chemii',
  'Přírodopis':     'v\u00a0Přírodopise',
  'Biologie':       'v\u00a0Biologii',
  'Zeměpis':        'v\u00a0Zeměpisu',
  'Dějepis':        'v\u00a0Dějepisu',
  'Prvouka':        'v\u00a0Prvouci',
  'Český jazyk':    'v\u00a0Českém jazyce',
  'Anglický jazyk': 'v\u00a0Anglickém jazyce',
};
const getLocative = (name: string) => subjectLocative[name] || `v\u00a0${name}`;

/* ─── helpers ─────────────────────────────────────────── */
const formatTypography = (text: string) => {
  if (!text) return '';
  return text
    .replace(/(\b[vszkuoia])\s+/gi, '$1\u00A0')
    .replace(/(\d+\.?)\s+/g, '$1\u00A0');
};

const formatPrice = (product: any): string => {
  const raw = product.price?.toString() ?? '';
  if (!raw) return '';
  if (product.type === 'license' && ['Fyzika', 'Chemie', 'P\u0159\u00edrodopis'].includes(product.category))
    return 'Cena podle po\u010dtu \u017e\u00e1k\u016f';
  // Odstraníme trailing ",-" nebo ",–" (i s mezerou) ať je kdekoliv
  const p = raw.replace(/,[\u2013\-]\s*$/, '').replace(/,\s*$/, '').trim();
  if (p.includes('Cena') || isNaN(parseInt(p))) return p;
  if (p.includes('K\u010d')) return p;
  return `${p.replace(/[,\s\.].*$/, '').trim()}\u00a0K\u010d`;
};

const getNote = (p: any): string =>
  p.note || p.poznamka || p.metadata?.poznamka || p.metadata?.pozn\u00e1mka || p.metadata?.note || '';

const getDescription = (p: any): string => {
  if (p.description) return p.description;
  const descMap: Record<string, string> = {
    'Matematika': 'Pracovn\u00ed se\u0161it pln\u00fd p\u0159\u00edklad\u016f, kter\u00e9 vedou \u017e\u00e1ky k systematick\u00e9mu pochopen\u00ed matematiky krok za krokem.',
    'Anglick\u00fd jazyk': 'Modern\u00ed pracovn\u00ed se\u0161it pro v\u00fduku angli\u010dtiny, kter\u00fd kombinuje gramatiku, slovn\u00ed z\u00e1sobu a komunika\u010dn\u00ed dovednosti.',
    'Fyzika': 'Se\u0161it propojuje teorii s praxemi pokusy a \u00falohami z b\u011b\u017en\u00e9ho \u017eivota.',
    'Chemie': 'Pracovn\u00ed se\u0161it pokr\u00fdv\u00e1 cel\u00e9 spektrum gymn\u00e1zi\u00e1ln\u00ed i z\u00e1kladn\u00ed chemie s d\u016erazem na pochopen\u00ed.',
    'P\u0159\u00edrodopis': 'Komplexn\u00ed pr\u016fvodce p\u0159\u00edrodop\u00edsem s kresleny\u0304mi ilustracemi a interaktivn\u00edmi \u00falohami.',
  };
  const cat = p.category || '';
  return descMap[cat] || '';
};

/** Rozdělí popis na první větu a zbytek (pod „Více“). */
function splitDescriptionForMoreFold(text: string): { first: string; rest: string | null } {
  const trimmed = text.trim();
  if (!trimmed) return { first: '', rest: null };
  /** Sbaleno ukazujeme jen první větu; zbytek (i další odstavce) je pod „Více“. */
  const m = trimmed.match(/^[\s\S]*?[.!?\u2026](?=\s+[A-ZÁČĎÉĚÍŇÓŘŠŤÚŮÝŽ0-9„"])/);
  if (!m) return { first: trimmed, rest: null };
  const firstPart = m[0].trim();
  const restPart = trimmed.slice(m[0].length).trim();
  if (!restPart) return { first: trimmed, rest: null };
  return { first: firstPart, rest: restPart };
}

function CollapsibleProductDescription({ text, productId }: { text: string; productId: string }) {
  const [expanded, setExpanded] = useState(false);
  const { first, rest } = useMemo(() => splitDescriptionForMoreFold(text), [text]);

  useEffect(() => {
    setExpanded(false);
  }, [productId]);

  if (!rest) {
    return (
      <p className="font-['Fenomen_Sans',sans-serif] text-[15px] text-[#001161]/70 leading-[1.65] mb-8 whitespace-pre-wrap">
        {text}
      </p>
    );
  }

  return (
    <div className="mb-8">
      <p className="font-['Fenomen_Sans',sans-serif] text-[15px] text-[#001161]/70 leading-[1.65] whitespace-pre-wrap">
        {expanded ? text.trim() : first}{' '}
        <button
          type="button"
          onClick={() => setExpanded((e) => !e)}
          aria-expanded={expanded}
          className="inline font-['Fenomen_Sans',sans-serif] text-[14px] font-semibold text-[#6b58ff] hover:text-[#001161] underline-offset-4 hover:underline cursor-pointer bg-transparent border-0 p-0 whitespace-nowrap"
        >
          {expanded ? 'M\u00e9n\u011b' : 'V\u00edce'}
        </button>
      </p>
    </div>
  );
}

const CATEGORY_COLORS: Record<string, { bg: string; accent: string }> = {
  'Matematika': { bg: '#eef2fb', accent: '#6b58ff' },
  'Anglick\u00fd jazyk': { bg: '#fdf0e6', accent: '#FF6B1A' },
  'Fyzika': { bg: '#eafaf1', accent: '#27ae60' },
  'Chemie': { bg: '#fef9e7', accent: '#f39c12' },
  'P\u0159\u00edrodopis': { bg: '#e8f8f5', accent: '#1abc9c' },
  'default': { bg: '#f1f3f8', accent: '#001161' },
};

/* ─── spec row ───────────────────────────────────────── */
function SpecRow({ icon, label, value, highlight }: { icon: React.ReactNode; label: string; value: string | number; highlight?: boolean }) {
  return (
    <div className="flex items-center gap-3 py-3 border-b border-[#001161]/6 last:border-none">
      <div className={`flex-shrink-0 ${highlight ? 'text-[#27ae60]' : 'text-[#001161]/30'}`}>{icon}</div>
      <span className="font-['Fenomen_Sans',sans-serif] text-[12px] text-[#001161]/40 uppercase tracking-[0.12em] w-[120px] flex-shrink-0 font-bold">{label}</span>
      <span className={`font-['Fenomen_Sans',sans-serif] text-[14px] font-semibold leading-snug ${highlight ? 'text-[#27ae60]' : 'text-[#001161]'}`}>{value}</span>
    </div>
  );
}

function stockBadgeClass(code?: ProductStockItem['stockStatus']['code']) {
  switch (code) {
    case 'in_stock':
      return 'border-emerald-200 bg-emerald-50 text-emerald-700';
    case 'low':
      return 'border-amber-200 bg-amber-50 text-amber-700';
    case 'waiting':
    case 'unknown':
      return 'border-rose-200 bg-rose-50 text-rose-700';
    default:
      return 'border-[#001161]/10 bg-[#f5f7fb] text-[#001161]/60';
  }
}

/* ─── obsah parser ────────────────────────────────────────── */
function parseObsah(text: string): { number: string; title: string; note?: string }[] {
  return text
    .split('\n')
    .map(l => l.trim())
    .filter(Boolean)
    .map((line, idx) => {
      // "Kapitola 3: Zlomky  nějaký dovětek"
      const chapMatch = line.match(/^(?:kapitola|lekce|část|unit|chapter|téma|cvičení)\s*(\d+[\.\d]*)\s*[:\-–]\s*(.+)/i);
      if (chapMatch) {
        const [,, rest] = chapMatch;
        const [title, ...noteParts] = rest.split(/\s*[—\-–]\s*/);
        return { number: chapMatch[1], title: title.trim(), note: noteParts.join(' — ').trim() || undefined };
      }
      // "3. Zlomky" or "3) Zlomky"
      const numMatch = line.match(/^(\d+[\.\d]*)[\.\)]\s+(.+)/);
      if (numMatch) {
        const [,, rest] = numMatch;
        const [title, ...noteParts] = rest.split(/\s*[—\-–]\s*/);
        return { number: numMatch[1], title: title.trim(), note: noteParts.join(' — ').trim() || undefined };
      }
      // plain line → use index
      const [title, ...noteParts] = line.split(/\s*[—\-–]\s*/);
      return { number: String(idx + 1), title: title.trim(), note: noteParts.join(' — ').trim() || undefined };
    });
}

/* ── main component ──────────────────────────────────── */
export type SchoolOrderMerchContext = {
  /** SKU varianty — stejná identita řádku jako v běžném košíku. */
  shoptetSku?: string;
  unitPriceHaler: number;
  productDisplayName: string;
  /** Popisek varianty (např. velikost) pro řádek košíku. */
  variantLabel?: string;
};

interface ProductDetailPageProps {
  product: any;
  products: any[];
  onBack: () => void;
  /** Volitelný kontext při objednávce pro školu (merch s variantami). */
  onOrder?: (ctx?: SchoolOrderMerchContext, orderProduct?: any) => void;
  isDistributorMode?: boolean;
  onProductSelect?: (product: any) => void;
}

/** Nevydané tituly s hotovou ukázkou, které se už smí prolistovat (id produktu v katalogu). */
const FLIPBOOK_BEFORE_RELEASE = new Set(['sb-1793632655090', 'sb-1793632657724', 'sb-1793632674272', 'sb-1793632658818', 'sb-1793632660068', 'sb-1793717611125']);

export function ProductDetailPage({
  product,
  products,
  onBack,
  onOrder,
  isDistributorMode = false,
  onProductSelect,
}: ProductDetailPageProps) {
  const [flipbookOpen, setFlipbookOpen] = useState(false);
  /** Myš nad obálkou sešitu → zvýraznit tlačítko „Prolistovat ukázku“ pod ní. */
  const [bookCoverHover, setBookCoverHover] = useState(false);
  const flipbookSectionRef = useRef<HTMLDivElement | null>(null);
  /**
   * Varianta stránky sešitu se záložkami (Vítek 29. 11. 2026): na localhostu výchozí pro všechny sešity,
   * v produkci zatím jen s ?varianta=taby; ?varianta=klasicka vrátí stránku pod sebou.
   */
  const tabbedParam = (() => {
    if (typeof window === 'undefined') return false;
    const v = new URLSearchParams(window.location.search).get('varianta');
    if (v === 'klasicka') return false;
    return v === 'taby' || NEW_HOMEPAGE_AT_ROOT;
  })();
  const [productTab, setProductTab] = useState('ukazka');
  /** Fyzika, chemie, přírodopis: v záložce digitální učebnice přepínač základní / rozšířený přístup (Vítek 29. 11. 2026). */
  const [accessLevel, setAccessLevel] = useState<'zakladni' | 'rozsireny'>('rozsireny');
  /** Na telefonu místo záložek rozbalovací seznam (záložky se do šířky nevejdou). */
  const [tabsAsAccordion, setTabsAsAccordion] = useState(() => typeof window !== 'undefined' && window.matchMedia('(max-width: 639px)').matches);
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const mq = window.matchMedia('(max-width: 639px)');
    const on = () => setTabsAsAccordion(mq.matches);
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, []);
  /** Rozbalené sekce na telefonu (víc najednou). */
  const [openSections, setOpenSections] = useState<Set<string>>(() => new Set());
  /** Hlavní tlačítka nákupu — když odjedou z obrazovky, na telefonu se ukáže přichycená lišta. */
  const mainCtaRef = useRef<HTMLDivElement | null>(null);
  const [mainCtaOutOfView, setMainCtaOutOfView] = useState(false);
  const [videoPreviewOpen, setVideoPreviewOpen] = useState(false);
  /** Lightbox ukázky: stránka pod ním se nesmí posouvat (ani když se v iframe něco scrolluje do pohledu). */
  useEffect(() => {
    if (!flipbookOpen) return;
    const html = document.documentElement;
    const prevHtml = html.style.overflow;
    const prevBody = document.body.style.overflow;
    html.style.overflow = 'hidden';
    document.body.style.overflow = 'hidden';
    return () => {
      html.style.overflow = prevHtml;
      document.body.style.overflow = prevBody;
    };
  }, [flipbookOpen]);

  useEffect(() => {
    // Lišta jen když jsou tlačítka nad horním okrajem (už odscrollovaná), ne před nimi.
    // Ref čteme až při scrollu — tlačítka se můžou vykreslit později než tento efekt.
    const update = () => {
      const el = mainCtaRef.current;
      setMainCtaOutOfView(Boolean(el) && el!.getBoundingClientRect().bottom < 0);
    };
    update();
    window.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update);
    return () => {
      window.removeEventListener('scroll', update);
      window.removeEventListener('resize', update);
    };
  }, [product.id]);
  /** Jednovýběrové bobánky (jako přepínač); znovu kliknutí na aktivní = zrušit. */
  const [relatedRocnikFilter, setRelatedRocnikFilter] = useState<string | null>(null);
  const [relatedRadaFilter, setRelatedRadaFilter] = useState<RelatedRadaKey | null>(null);
  const [billingCycle, setBillingCycle] = useState<'monthly' | 'yearly'>('monthly');
  const [digitalSubscriptionBuyer, setDigitalSubscriptionBuyer] = useState<'school' | 'parent'>('school');
  const [digitalSubscriptionScope, setDigitalSubscriptionScope] = useState<'subject' | 'all'>('subject');
  const [internalBundleAdding, setInternalBundleAdding] = useState(false);
  const [internalBundleAdded, setInternalBundleAdded] = useState(false);
  const [isLandscape, setIsLandscape] = useState(false);
  const [stockItem, setStockItem] = useState<ProductStockItem | null>(null);
  const [stockLoading, setStockLoading] = useState(false);
  const [mathSeriesDiffVideoOpen, setMathSeriesDiffVideoOpen] = useState(false);
  const [publicProductBundles, setPublicProductBundles] = useState<ProductBundleRecord[]>([]);
  const [kvBundleAddingId, setKvBundleAddingId] = useState<string | null>(null);
  const navigate = useNavigate();
  const { addItem, openCart: openInternalCart } = useCart();
  const catalogWorkbook = useAppWorkbookForProduct(product.id);
  const { webinars: allWebinars } = useWebinars();

  /**
   * Nevydané tituly (Vítek 29. 11. 2026): bez listovačky, ale se specifikací a autory.
   * Autory a formát bereme jen z vydaného dílu téže řady (jiný ročník / díl), nic se nevymýšlí;
   * měsíc vydání z poznámky „Dostupné v …“.
   */
  const isUnreleased = product.unpublished === true;
  /** Nevydané tituly, které už jdou prolistovat (Vítek 3. 12. 2026): Fyzika 6 krok za krokem, Moje Fyzika 6–9, Moje Matematika 6.1. */
  const flipbookBeforeRelease = FLIPBOOK_BEFORE_RELEASE.has(String(product.id || ''));
  const hasFlipbook = !!(product.flipbookLink || product.previewLink) && (!isUnreleased || flipbookBeforeRelease);
  /** Ignorovat prázdné řetězce a omylem uložený placeholder z administrace (`…` v URL). */
  const appLinkTrimmed = String(product.appLink || '').trim();
  const hasCustomAppLink =
    appLinkTrimmed.length > 0 && !/^https?:\/\/app\.vividbooks\.cz\/\.{3}\s*$/i.test(appLinkTrimmed);
  const catalogAppUrl = String(catalogWorkbook?.url || '').trim();
  const hasResolvedAppLink = hasCustomAppLink || Boolean(catalogAppUrl);
  const appLinkHref = (hasCustomAppLink ? appLinkTrimmed : catalogAppUrl) || 'https://app.vividbooks.cz';
  /** Digitální Fyzika: místo YouTube „Vividbooks v kostce“ vlastní video ze skutečné aplikace (public/fyzika-videa/uvod.mp4). */
  const isFyzikaDigital =
    (product.type === 'online' || product.type === 'license') && /^Fyzika\b/.test(String(product.category || '').trim());
  /** Úvod digitálních učebnic: smyčka ze skutečné aplikace v tabletu (public/<předmět>-videa/uvod-smycka.mp4), stejně pro všechny čtyři předměty. */
  const heroLoopDir = (() => {
    if (product.type !== 'online' && product.type !== 'license') return null;
    const c = String(product.category || '').trim();
    if (/^Fyzika\b/.test(c)) return 'fyzika-videa';
    if (/^Chemie\b/.test(c)) return 'chemie-videa';
    if (/^Přírodopis\b/.test(c)) return 'prirodopis-videa';
    if (/^Matematika 2\./.test(c)) return 'matematika-videa';
    if (/^Matematika 1\./.test(c)) return 'matematika-1-videa';
    if (/^Prvouka\b/.test(c)) return 'prvouka-videa';
    if (/^Zeměpis$/.test(c)) return 'zemepis-videa';
    if (/^Dějepis$/.test(c)) return 'dejepis-videa';
    return null;
  })();
  const previewVideoRaw = isFyzikaDigital
    ? publicAssetUrl('fyzika-videa/uvod.mp4')
    : String(product.previewVideoLink || '').trim();
  const videoPreviewParsed = useMemo(
    () => parseProductVideoPreviewUrl(previewVideoRaw),
    [previewVideoRaw]
  );
  const hasVideoPreview = !!videoPreviewParsed;
  /** Panel akcí u obrázku: flipbook / video / odkaz do aplikace (ruční appLink nebo most z katalogu). */
  const showImagePanelActions = hasFlipbook || hasResolvedAppLink || hasVideoPreview;
  const imagePanelActionCount =
    (hasFlipbook ? 1 : 0) + (hasVideoPreview ? 1 : 0) + (hasResolvedAppLink ? 1 : 0);
  const imagePanelActionLayout = imagePanelActionCount > 1 ? 'flex-1' : 'w-full';
  const imagePanelActionBtnClass = `flex cursor-pointer items-center justify-center gap-2 rounded-[12px] border border-[#001161]/12 bg-white px-3 py-2.5 font-['Fenomen_Sans',sans-serif] text-[12px] font-semibold text-[#001161]/75 shadow-sm transition-all hover:bg-white hover:text-[#001161] active:scale-[0.98] ${imagePanelActionLayout}`;
  const flipbookUrl = product.flipbookLink || product.previewLink;
  const isHeyzine = flipbookUrl?.includes('heyzine');
  /** Ukázka z aplikace (/ukazka/…): jen první 3 dvojstrany. */
  const flipbookFrameUrl = (() => {
    if (!flipbookUrl || !/\/ukazka\//.test(flipbookUrl)) return flipbookUrl;
    try {
      const u = new URL(flipbookUrl);
      u.searchParams.set('dvojstrany', '3');
      // Vložená dlaždice: bez hlavičky a s průhledným pozadím, ať má stejný podklad jako karty nad ní.
      u.searchParams.set('embed', '1');
      return u.toString();
    } catch {
      return flipbookUrl;
    }
  })();
  /** „Prolistovat“: sjet na ukázku vloženou dole na stránce; lightbox jen tam, kde vložená není (Heyzine). */
  /** Otevře záložku (na telefonu rozbalí sekci) a sjede na ni. */
  const showProductTab = (id: string) => {
    setProductTab(id);
    setOpenSections((prev) => new Set(prev).add(id));
    requestAnimationFrame(() => document.getElementById('zalozky-produktu')?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
  };
  const openFlipbook = () => {
    if (tabbedLayout && flipbookSectionRef.current) {
      setProductTab('ukazka');
      setOpenSections((prev) => new Set(prev).add('ukazka'));
      requestAnimationFrame(() => document.getElementById('zalozky-produktu')?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
      return;
    }
    const section = flipbookSectionRef.current;
    if (section) {
      section.scrollIntoView({ behavior: 'smooth', block: 'start' });
      return;
    }
    setFlipbookOpen(true);
  };
  const catColors = CATEGORY_COLORS[product.category] || CATEGORY_COLORS['default'];
  const categoryBaseForMsmt = (product.category || '').replace(/\s+\d+\.\s*stupe.*$/i, '').trim();
  const showMsmtComplianceBadge =
    !!product.dolozka && subjectShowsMsmtDolozkaBadge(categoryBaseForMsmt);
  /** Náhled v levé „dlaždici“: tiskoviny −30 %, digitální licence +10 % (vůči původním max-height) */
  const isDigitalHero = product.type === 'online' || product.type === 'license';
  /** Tisková dlaždice v hero (workbook + merch); jiné jméno než importovaná `isPrintProduct` z cartUpsellUtils. */
  const isPhysicalProduct = product.type === 'workbook' || product.type === 'merch';
  /**
   * Merch plakáty / na objednávku: čtvercový výřez, fotka přes celou plochu (object-cover).
   * `availabilityDisplay` zachytí i produkty bez přesného textu kategorie v datech.
   */
  const isPosterMerchHero = useMemo(
    () =>
      product.type === 'merch' &&
      (isMerchWallArtBoardsProduct(product) || product.availabilityDisplay === 'on_order'),
    [product.type, product.category, product.merchCategory, product.availabilityDisplay],
  );
  /** Vedle ceny: štítek „Na objednávku“, bez dotazu na sklad. */
  const showsOnOrderByAvailability = isPosterMerchHero;
  const isWorkbookHero = isPhysicalProduct && !isPosterMerchHero;
  /** Záložky jen u tištěných sešitů (stránky digitálních učebnic mají vlastní prezentaci). */
  const tabbedLayout = tabbedParam && isWorkbookHero;

  const merchVariants: MerchVariantOption[] = Array.isArray(product.merchVariants)
    ? product.merchVariants
    : [];
  const [merchPickId, setMerchPickId] = useState<string | null>(null);

  useEffect(() => {
    if (merchVariants.length) setMerchPickId(merchVariants[0].id);
    else setMerchPickId(null);
  }, [product.id]);

  const selectedMerchVariant = useMemo(() => {
    if (!merchVariants.length) return null;
    return merchVariants.find((v) => v.id === merchPickId) || merchVariants[0];
  }, [merchVariants, merchPickId]);

  const productHeroImages = useMemo(() => {
    const seen = new Set<string>();
    const deduped: string[] = [];
    const push = (u: string) => {
      if (!u || seen.has(u)) return;
      seen.add(u);
      deduped.push(u);
    };
    if (typeof product.image === 'string' && product.image.trim()) push(product.image.trim());
    if (Array.isArray(product.images)) {
      for (const u of product.images) {
        if (typeof u === 'string' && u.trim()) push(u.trim());
      }
    }
    const meta = product.metadata;
    if (meta && typeof meta === 'object' && !Array.isArray(meta)) {
      const fromMeta = (meta as { images?: unknown }).images;
      if (Array.isArray(fromMeta)) {
        for (const u of fromMeta) {
          if (typeof u === 'string' && u.trim()) push(u.trim());
        }
      }
    }
    return deduped;
  }, [product.id, product.image, product.images, product.metadata]);

  const showHeroImageGallery = productHeroImages.length > 1;
  const [heroImageIndex, setHeroImageIndex] = useState(0);
  const [subjectTabsForHero, setSubjectTabsForHero] = useState<any[]>([]);
  const [digitalArgPickIdx, setDigitalArgPickIdx] = useState(-1);

  const showDigitalSubjectArgumentStrip =
    isDigitalHero && isDigitalAccessSubjectCategory(product.category);
  const isFirstStageOnline = product.type === 'online' && FIRST_STAGE_COPY.some((c) => c.match.test(String(product.category || '')));

  useEffect(() => {
    setHeroImageIndex(0);
    setDigitalArgPickIdx(-1);
  }, [product.id]);

  useEffect(() => {
    // Sešity: záložka „Co najdete v digitální učebnici“ zrcadlí přehled digitální licence (Vítek 29. 11. 2026).
    if (!showDigitalSubjectArgumentStrip && !isFirstStageOnline && product.type !== 'workbook') {
      setSubjectTabsForHero([]);
      return;
    }
    const subjectName = getTabSubjectName(product.category);
    let cancelled = false;
    fetch(`${SERVER}/public/tabs?subject=${encodeURIComponent(subjectName)}`, { headers: AUTH_H })
      .then((r) => r.json())
      .then((d) => {
        if (!cancelled) setSubjectTabsForHero(Array.isArray(d.items) ? d.items : []);
      })
      .catch(() => {
        if (!cancelled) setSubjectTabsForHero([]);
      });
    return () => {
      cancelled = true;
    };
  }, [showDigitalSubjectArgumentStrip, product.category, product.type]);

  /** Funkce a texty přesně jako v přehledu digitální licence (zkrácené, bez tiskovin, u matiky 2. st. i slovní úlohy a soutěže). */
  const overviewTabsForWorkbook = useMemo(() => {
    if (product.type !== 'workbook') return [];
    const base = subjectTabsForHero.length > 0
      ? subjectTabsForHero.map(digitalTabText)
      : (/^Zeměpis$/.test(String(product.category || '').trim()) ? ZEMEPIS_DIGITAL_TABS : []);
    return digitalOverviewTabs(base, isMatematika2StupenCategory(product.category), String(product.category || ''));
  }, [subjectTabsForHero, product.type, product.category]);

  const safeHeroImageIndex = showHeroImageGallery
    ? Math.max(0, Math.min(heroImageIndex, productHeroImages.length - 1))
    : 0;
  const baseHeroDisplaySrc = showHeroImageGallery
    ? productHeroImages[safeHeroImageIndex]
    : (product.image?.trim() || productHeroImages[0] || '');

  const heroDisplaySrc = useMemo(() => {
    if (
      showDigitalSubjectArgumentStrip
      && digitalArgPickIdx >= 0
      && subjectTabsForHero[digitalArgPickIdx]
    ) {
      const u = String(subjectTabsForHero[digitalArgPickIdx].contentImage || '').trim();
      if (u) return u;
    }
    return baseHeroDisplaySrc;
  }, [
    showDigitalSubjectArgumentStrip,
    digitalArgPickIdx,
    subjectTabsForHero,
    baseHeroDisplaySrc,
  ]);

  /** Pozadí levé karty — u vybraného prodejního argumentu barva z tabu (jako ve slideru na předmětu). */
  const heroPanelBackground = useMemo(() => {
    if (
      showDigitalSubjectArgumentStrip
      && digitalArgPickIdx >= 0
      && subjectTabsForHero[digitalArgPickIdx]
    ) {
      const raw = subjectTabsForHero[digitalArgPickIdx].bgColor;
      if (typeof raw === 'string' && raw.trim()) return raw.trim();
    }
    return catColors.bg;
  }, [showDigitalSubjectArgumentStrip, digitalArgPickIdx, subjectTabsForHero, catColors.bg]);

  const activeDigitalArgTab =
    showDigitalSubjectArgumentStrip
    && digitalArgPickIdx >= 0
    && subjectTabsForHero[digitalArgPickIdx]
      ? subjectTabsForHero[digitalArgPickIdx]
      : null;
  const activeDigitalArgTitle = activeDigitalArgTab
    ? String(activeDigitalArgTab.contentHeadline || activeDigitalArgTab.tabText || '').trim()
    : '';

  const note = getNote(product);
  const desc = getDescription(product);
  /**
   * Nadpis na detailu bez předmětu na začátku — ten je hned nad ním ve štítku
   * („Fyzika – pracovní sešit pro 6. ročník“ → „Pracovní sešit pro 6. ročník“). V přehledech zůstává celý název.
   */
  const detailTitle = (() => {
    const name = String(product.name || '').trim();
    const subject = String(product.category || '').replace(/\s+\d+\.\s*stupe.*$/i, '').trim();
    if (!subject) return name;
    // Štítek říká „Člověk a jeho svět“ — předmět (Vlastivěda / Přírodověda) zůstává v názvu.
    if (/^(Vlastivěda|Přírodověda)$/i.test(subject)) return name;
    const escaped = subject.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const m = name.match(new RegExp(`^${escaped}\\s*[–—-]\\s*(.+)$`, 'i'));
    if (!m) return name;
    return m[1].charAt(0).toLocaleUpperCase('cs') + m[1].slice(1);
  })();
  /**
   * Tématický plán a vzorové ŠVP k ročníku sešitu — otevřou se v aplikaci v časově omezené
   * ukázce (/vyzkouset, 3 minuty denně, bez tisku a stahování). Jen předměty/ročníky,
   * které má aplikace vydané (SVP_RELEASED_GRADES v aplikaci).
   */
  const svpPreviewLinks = (() => {
    const SVP_LIBRARY: Record<string, { path: string; grades: number[]; rvpId: string }> = {
      Fyzika: { path: '/knihovna/stupen-2/fyzika', grades: [6, 7, 8, 9], rvpId: 'fyzika' },
      Chemie: { path: '/knihovna/stupen-2/chemie', grades: [8, 9], rvpId: 'chemie' },
      'P\u0159\u00edrodopis': { path: '/knihovna/stupen-2/prirodopis', grades: [6, 7, 8, 9], rvpId: 'prirodopis' },
      'Matematika 2. stupe\u0148': { path: '/knihovna/stupen-2/matematika', grades: [6, 7, 8, 9], rvpId: 'matematika-2' },
    };
    const cfg = SVP_LIBRARY[String(product.category || '').trim()];
    const grade = parseInt(
      String(product.rocnik || (String(product.name || '').match(/(\d)\.\s*ro\u010dn/i) || [])[1] || ''),
      10,
    );
    if (!cfg || !product.type || product.type !== 'workbook' || !cfg.grades.includes(grade)) return null;
    // Registrace zkušebního přístupu; po ní vede „Otevřít aplikaci“ rovnou na plán / ŠVP ročníku.
    const afterTrial = (tab: string) =>
      `/vyzkousejte?to=${encodeURIComponent(`${cfg.path}/moje-svp?tab=${tab}&grade=${grade}`)}`;
    return { plan: afterTrial('tematicky'), svp: afterTrial('svp'), grade, rvpId: cfg.rvpId };
  })();
  /** Pilotáž: řada, do které nevydaný titul patří (jinak null) — předvyplní se v přihlášce. */
  const pilotSeries = product.type === 'workbook' ? pilotSeriesTitleFor(product) : null;
  /**
   * Záložka a štítek „Nové RVP“. U chemie jen u nových titulů (Krok za krokem, Moje Chemie, Badatelský deník) —
   * starý pracovní sešit chemie podle nové revize není (Vítek 30. 11. 2026).
   */
  const rvpTab =
    svpPreviewLinks &&
    !(svpPreviewLinks.rvpId === 'chemie' && !/krok za krokem|moje chemie|badatelsk/i.test(String(product.name || '')))
      ? svpPreviewLinks
      : null;
  /** Reference učitelů k sešitu (podle předmětu, přednost mají citace k ročníku). */
  const teacherReferences =
    product.type === 'workbook'
      ? pickTeacherReferences(
          product.category,
          parseInt(String(product.rocnik || (String(product.name || '').match(/(\d)\.\s*ro\u010dn/i) || [])[1] || ''), 10) || null,
        )
      : null;
  /** Sešity, u kterých popis slibuje online přístup zdarma při nákupu od 15 kusů. */
  const showFreeDigitalFrom15Badge =
    isWorkbookHero &&
    (/od\s*15\s*(ks|kus)/i.test(`${product.description || ''} ${desc || ''}`) ||
      // Předměty se základním digitálním přístupem od 15 ks (FyzikaAccessJourney) — i plánované sešity bez popisu.
      ['Fyzika', 'Chemie', 'P\u0159\u00edrodopis'].includes(String(product.category || '').trim()));
  const price = formatPrice(product);
  const priceLabel =
    product.type === 'merch' && selectedMerchVariant ? selectedMerchVariant.price : price;

  const isSecondStageDigitalCta = useMemo(
    () => isDigitalLicenseSecondStageOnline(product),
    [product.type, product.category],
  );
  const allDigitalBundleProduct = useMemo(
    () => findAllDigitalBundleProduct(products),
    [products],
  );
  const showAllDigitalScopeToggle = isSecondStageDigitalCta;
  const activeDigitalSubscriptionProduct = useMemo(() => {
    if (digitalSubscriptionScope === 'all' && allDigitalBundleProduct) {
      return allDigitalBundleProduct;
    }
    return applyAllDigitalBundleStripe(product);
  }, [digitalSubscriptionScope, allDigitalBundleProduct, product]);
  const canDigitalParentSubscribe = !!(
    activeDigitalSubscriptionProduct.stripeMonthlyUrl || activeDigitalSubscriptionProduct.stripeYearlyUrl
  );
  const canDigitalSchoolOrder = typeof onOrder === 'function';
  const digitalSubjectLabel = useMemo(() => getDigitalSubjectShortLabel(product), [product.category]);

  useEffect(() => {
    setDigitalSubscriptionScope('subject');
  }, [product.id]);

  useEffect(() => {
    if (!isSecondStageDigitalCta) return;
    if (canDigitalParentSubscribe && !canDigitalSchoolOrder) setDigitalSubscriptionBuyer('parent');
    else if (!canDigitalParentSubscribe && canDigitalSchoolOrder) setDigitalSubscriptionBuyer('school');
    // Licence se prodávají hlavně školám – výchozí je škola, rodič je druhá volba.
    else setDigitalSubscriptionBuyer('school');
  }, [isSecondStageDigitalCta, product.id, canDigitalParentSubscribe, canDigitalSchoolOrder]);

  /** Identifikátor řádku košíku: SKU produktu, u merchu SKU vybrané varianty. */
  const effectiveCartVariantId = useMemo(() => {
    if (product.type === 'merch' && selectedMerchVariant) {
      const sku = resolveProductStockSku(product, selectedMerchVariant);
      if (sku) return sku;
      return selectedMerchVariant.id?.trim() || '';
    }
    return getProductVariantId(product) || '';
  }, [product, selectedMerchVariant]);

  useEffect(() => {
    const itemId = String(product.item_id || product.itemId || product.id || '');
    const unitPrice =
      product.type === 'merch' && selectedMerchVariant
        ? getMerchVariantUnitPriceInHaler(selectedMerchVariant)
        : getProductUnitPriceInHaler(product);
    const itemName =
      product.type === 'merch' && selectedMerchVariant
        ? `${product.name || 'Produkt'} – ${selectedMerchVariant.label}`
        : product.name || 'Produkt';
    setCurrentProduct(product.id ? String(product.id) : null);
    pushViewContent(dataLayerItemFromProduct(product, {
      itemId,
      itemName,
      itemGroup: product.category || product.merchCategory || product.type || 'product',
      priceHaler: unitPrice,
      quantity: 1,
      variantName: product.type === 'merch' && selectedMerchVariant ? selectedMerchVariant.label : undefined,
    }));
  }, [product.id, product.name, product.category, product.type, product.merchCategory, effectiveCartVariantId, selectedMerchVariant]);

  useEffect(() => {
    let cancelled = false;

    if (
      product.type === 'online' ||
      product.type === 'license' ||
      !product.id ||
      isPosterMerchHero
    ) {
      setStockItem(null);
      setStockLoading(false);
      return;
    }

    setStockLoading(true);
    const shoptetSku = product.type === 'merch'
      ? resolveProductStockSku(product, selectedMerchVariant)
      : undefined;
    fetchProductStockItem(product.id, shoptetSku)
      .then((data) => {
        if (!cancelled) {
          setStockItem(data.item);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setStockItem(null);
        }
      })
      .finally(() => {
        if (!cancelled) {
          setStockLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [
    product.id,
    product.type,
    product.availabilityDisplay,
    isPosterMerchHero,
    selectedMerchVariant?.shoptetId,
    product.shoptetId,
    product.basecomSku,
  ]);

  useEffect(() => {
    if (!mathSeriesDiffVideoOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMathSeriesDiffVideoOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [mathSeriesDiffVideoOpen]);

  useEffect(() => {
    let cancelled = false;
    fetch(`${SERVER}/product-bundles`, { headers: AUTH_H })
      .then((r) => (r.ok ? r.json() : { bundles: [] }))
      .then((j) => {
        if (!cancelled) setPublicProductBundles(Array.isArray(j.bundles) ? j.bundles : []);
      })
      .catch(() => {
        if (!cancelled) setPublicProductBundles([]);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const bundlesContainingThisProduct = useMemo(() => {
    const pid = String(product.id);
    return publicProductBundles.filter((b) => {
      if ((b.productIds || []).some((id) => String(id) === pid)) return true;
      if (bundleIsNxPlusOneSubject(b) && productMatchesBundleSubjectLabels(product, b.bundleSubjectLabels)) {
        return true;
      }
      return false;
    });
  }, [publicProductBundles, product]);

  /** Standardní balíčky se dál nabízí boxem „Přidat do objednávky"; akce N+M už jen informativně. */
  const standardBundlesForProduct = useMemo(
    () => bundlesContainingThisProduct.filter((b) => !bundleIsNxPlusOneSubject(b) && !String(b.id).startsWith('pilotaz-')),
    [bundlesContainingThisProduct],
  );


  /** Akce N+M (10+1) se neobjednává přes web — u produktu ukážeme jen poznámku, jak ji uplatnit. */
  const hasNxPlusOneBundleForProduct = useMemo(
    () => bundlesContainingThisProduct.some((b) => bundleIsNxPlusOneSubject(b)),
    [bundlesContainingThisProduct],
  );

  const promotionCardBundlesForPdp = useMemo(
    () => promotionCardBundlesForProduct(product, publicProductBundles),
    [product, publicProductBundles],
  );

  const handleAddKvBundleToSchoolOrder = (bundle: ProductBundleRecord) => {
    if (kvBundleAddingId) return;
    if (bundleIsNxPlusOneSubject(bundle)) {
      navigate(productBundleDetailPath(bundle));
      return;
    }
    setKvBundleAddingId(bundle.id);
    try {
      const subjects = new Set<string>();
      for (const rawId of bundle.productIds || []) {
        const p = products.find((x) => String(x.id) === String(rawId));
        const cat = p?.category;
        if (cat && String(cat).trim()) subjects.add(String(cat).trim());
      }
      if (subjects.size === 0 && product.category) {
        subjects.add(String(product.category).trim());
      }
      mergeSchoolOrderDraft({
        selTypes: ['workbook'],
        ...(subjects.size > 0 ? { selSubjects: Array.from(subjects) } : {}),
      });
      navigate('/objednat?step=2', { state: { addSchoolBundle: { id: bundle.id } } });
    } finally {
      setKvBundleAddingId(null);
    }
  };

  const isMath = (product.category || '').toLowerCase().includes('matematik')
    || (product.name || '').toLowerCase().includes('matematik')
    || (product.name || '').toLowerCase().includes('krok za krokem');
  // Jen kategorie Matematika – „krok za krokem“ mají i chemie, fyzika a dějepis, a těm box
  // s interaktivní matematikou (zdarma od 15 ks, Početník…) ani ukázka matematické aplikace nepatří.
  const isMathCategory = (product.category || '').toLowerCase().includes('matematik');

  // ── Detekce série (X. díl) ──────────────────────────────────────────────
  const dilMatch = (product.name || '').match(/[–\-\/]\s*(\d+)\.\s*d[ií]l\s*$/i);
  const dilNumber = dilMatch ? parseInt(dilMatch[1]) : null;
  const seriesBase = dilNumber !== null
    ? (product.name || '').replace(/\s*[–\-\/]\s*\d+\.\s*d[ií]l\s*$/i, '').trim()
    : null;
  const siblingDils = seriesBase
    ? products
        .filter(p =>
          p.id !== product.id &&
          !p.hideFromCatalog &&
          getProductVariantId(p) &&
          !isUnavailableForCart(p) &&
          (p.name || '').replace(/\s*[–\-\/]\s*\d+\.\s*d[ií]l\s*$/i, '').trim() === seriesBase
        )
        .sort((a: any, b: any) => {
          const aNum = (a.name || '').match(/(\d+)\.\s*d[ií]l/i);
          const bNum = (b.name || '').match(/(\d+)\.\s*d[ií]l/i);
          return (parseInt(aNum?.[1] || '0')) - (parseInt(bNum?.[1] || '0'));
        })
    : [];

  const pisankaHandedness = getPisankaHandedness(product);
  const pisankaPair = findPisankaHandednessPair(product, products);
  const showPisankaHandednessSwitch = Boolean(pisankaHandedness && pisankaPair);

  const handleAddToNewCart = () => {
    const vid = effectiveCartVariantId;
    if (!vid) return;
    const unitPrice =
      product.type === 'merch' && selectedMerchVariant
        ? getMerchVariantUnitPriceInHaler(selectedMerchVariant)
        : getProductUnitPriceInHaler(product);
    const lineName =
      product.type === 'merch' && selectedMerchVariant
        ? `${product.name || 'Produkt'} – ${selectedMerchVariant.label}`
        : product.name || 'Produkt';
    addItem({
      productId: String(product.id),
      productName: lineName,
      variantId: vid,
      variantName: product.type === 'merch' && selectedMerchVariant ? selectedMerchVariant.label : undefined,
      quantity: 1,
      unitPrice,
      imageUrl: product.image || undefined,
      itemGroup: product.category || product.merchCategory || product.type || undefined,
      ...(isPosterMerchHero ? { posterMerch: true as const } : {}),
    });
    openInternalCart();
  };

  const handleAddBundleToNewCart = () => {
    if (internalBundleAdding) return;

    setInternalBundleAdding(true);
    try {
      const bundleVid = effectiveCartVariantId;
      const bundleUnitPrice =
        product.type === 'merch' && selectedMerchVariant
          ? getMerchVariantUnitPriceInHaler(selectedMerchVariant)
          : getProductUnitPriceInHaler(product);
      const bundleLineName =
        product.type === 'merch' && selectedMerchVariant
          ? `${product.name || 'Produkt'} – ${selectedMerchVariant.label}`
          : product.name || 'Produkt';
      addItem({
        productId: String(product.id),
        productName: bundleLineName,
        variantId: bundleVid || undefined,
        variantName: product.type === 'merch' && selectedMerchVariant ? selectedMerchVariant.label : undefined,
        quantity: 1,
        unitPrice: bundleUnitPrice,
        imageUrl: product.image || undefined,
        itemGroup: product.category || product.merchCategory || product.type || undefined,
      });

      for (const sibling of siblingDils) {
        addItem({
          productId: String(sibling.id),
          productName: sibling.name || 'Produkt',
          variantId: getProductVariantId(sibling),
          quantity: 1,
          unitPrice: getProductUnitPriceInHaler(sibling),
          imageUrl: sibling.image || sibling.imageUrl || sibling.coverImage || undefined,
          itemGroup: sibling.category || sibling.merchCategory || sibling.type || undefined,
        });
      }

      setInternalBundleAdded(true);
      openInternalCart();
      setTimeout(() => setInternalBundleAdded(false), 3000);
    } finally {
      setInternalBundleAdding(false);
    }
  };

  // For Matematika: show all Math products across both grades; otherwise same category
  const allRelated = useMemo(
    () =>
      isMath
        ? products.filter((p) => {
            if (p.id === product.id) return false;
            // I skryté (neveřejné) tituly řad — Krok za krokem, Moje … (jako testovací katalog).
            if (!isTestCatalogVisible(p)) return false;
            const cat = (p.category || '').toLowerCase();
            const name = (p.name || '').toLowerCase();
            // Jen matematika (podle kategorie / názvu) — „krok za krokem“ mají i fyzika, chemie a dějepis.
            const isMath = cat.includes('matematik') || (!cat && name.includes('matematik'));
            if (!isMath) return false;
            // Jen tituly stejného stupně (u 2. stupně žádné sešity prvňáků a naopak).
            const thisFirst = /1\.\s*stupe/i.test(String(product.category || ''));
            const pFirst = /1\.\s*stupe/i.test(String(p.category || ''));
            return thisFirst === pFirst;
          })
        : products
            .filter((p) => {
              if (p.id === product.id) return false;
              // I skryté (neveřejné) tituly řad — Krok za krokem, Moje … (jako testovací katalog).
            if (!isTestCatalogVisible(p)) return false;
              const pCat = (p.category || '').toLowerCase();
              const thisCat = (product.category || '').toLowerCase();
              const pBase = pCat.split(/[\s\-]/)[0];
              const thisBase = thisCat.split(/[\s\-]/)[0];
              return pCat === thisCat || (pBase.length > 3 && thisBase.length > 3 && pBase === thisBase);
            })
            .slice(0, 24),
    [products, product.id, product.category, isMath],
  );

  const relatedBaseList = useMemo(
    () => allRelated.slice().sort((a, b) => (Number(a.rocnik) || 99) - (Number(b.rocnik) || 99)),
    [allRelated],
  );

  const relatedRocnikOptions = useMemo(() => {
    const s = new Set<string>();
    for (const p of relatedBaseList) {
      const r = relatedExtractRocnik(p);
      if (r) s.add(r);
    }
    return Array.from(s).sort((a, b) => Number(a) - Number(b));
  }, [relatedBaseList]);

  /** U matematiky vždy dvě řady v bobánkách; jinde jen podle dat. */
  const relatedRadaOptions = useMemo((): RelatedRadaKey[] => {
    const s = new Set<RelatedRadaKey>();
    for (const p of relatedBaseList) {
      s.add(relatedExtractRadaKey(p));
    }
    if (isMath) { s.add('krok'); s.add('pro-vsechny'); }
    // Jako v aplikaci jen skutečné řady; digitální učebnice a ostatní tituly bez bobánku (vidět bez filtru).
    const order: RelatedRadaKey[] = ['pro-vsechny', 'krok', 'ucebnice'];
    return order.filter((k) => s.has(k));
  }, [isMath, relatedBaseList]);

  const showRelatedFilterPills =
    isMath || relatedRocnikOptions.length > 1 || relatedRadaOptions.length > 1;

  const relatedFinal = useMemo(() => {
    let list = relatedBaseList;
    if (relatedRocnikFilter != null) {
      list = list.filter((p) => relatedExtractRocnik(p) === relatedRocnikFilter);
    }
    if (relatedRadaFilter != null) {
      list = list.filter((p) => relatedExtractRadaKey(p) === relatedRadaFilter);
    }
    return list;
  }, [relatedBaseList, relatedRocnikFilter, relatedRadaFilter]);

  useEffect(() => {
    setRelatedRocnikFilter(null);
    setRelatedRadaFilter(null);
  }, [product.id]);

  const mat2BannerCounterpart = useMemo(
    () => findMatematika2StupenCounterpartWorkbook(product, products),
    [product.id, product.name, product.rocnik, product.category, product.type, products],
  );

  const showMat2BannerWorkbookCovers =
    isMatematika2StupenCategory(product.category) &&
    product.type !== 'online' &&
    product.type !== 'license' &&
    detectMath2WorkbookLine(product.name) != null;

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [product.id]);

  /** Digitální licence 2. stupně = prezentační stránka: nahoře co v ní je, nákup až dole (#koupit). */
  /** Dějepis a zeměpis zatím bez předplatného ve starém systému — prezentace ano, nákupní CTA 2. stupně ne. */
  /** Stránka digitální učebnice předmětu (box „zdarma od 15 ks“ u sešitů na ni odkazuje). */
  const digitalProductHref = (() => {
    const cat = String(product.category || '').trim();
    const d = products.find((x: any) => x.type === 'online' && !x.unpublished && !x.hideFromCatalog && String(x.category || '').trim() === cat);
    return d ? productDetailPath(d, products) : undefined;
  })();
  const isHistoryGeoDigital = product.type === 'online' && /^(Dějepis|Zeměpis)$/.test(String(product.category || '').trim());
  const isDigitalPresentation = product.type === 'online' && (isSecondStageDigitalCta || isHistoryGeoDigital);
  /** Digitální produkty 1. stupně: stejná prezentace jako digitální učebnice 2. stupně, jen bez ceníku (aplikace je zdarma k sešitům). */
  const firstStageCopy = isFirstStageOnline ? FIRST_STAGE_COPY.find((c) => c.match.test(String(product.category || ''))) : undefined;
  const isAnyPresentation = isDigitalPresentation || !!firstStageCopy;
  /** Témata, která už jsou nahoře jako funkce (karty z adminu) — namluvená videa pod nimi se nezopakují. */
  const coveredVideoFiles = useMemo(() => {
    const text = subjectTabsForHero.map((t: any) => `${t.tabText || ''} ${t.contentHeadline || ''}`).join(' | ').toLowerCase();
    const out: string[] = [];
    if (/3d model/.test(text)) out.push('3d-modely');
    if (/řešení|řešením/.test(text)) out.push('reseni-nastenka');
    if (/procvičování/.test(text)) out.push('pocetnik');
    // matematika 2. st. má funkci „Přijímací zkoušky“ vždy (MATH_EXTRA_TABS v DigitalLicensePresentation)
    if (/přijímac/.test(text) || isMatematika2StupenCategory(product.category)) out.push('prijimaci-zkousky');
    // slovní úlohy a soutěže jsou u matematiky 2. st. funkcemi v přehledu (MATH_EXTRA_TABS)
    if (isMatematika2StupenCategory(product.category)) out.push('slovni-ulohy', 'souteze');
    if (/rýsován/.test(text)) out.push('rysovani2', 'rysovani');
    // 1. stupeň: písanka je u funkce Obtahování, minihry prvouky jsou funkcí v přehledu (Vítek 29. 11. 2026)
    if (/obtahov|písank/.test(text)) out.push('pisanka');
    if (/prvouk/i.test(String(product.category || ''))) out.push('prvouka');
    if (/názvoslov/.test(text)) out.push('nazvoslovnik');
    if (/periodick/.test(text)) out.push('periodicka-tabulka');
    // chemie: aplikace jsou funkcemi v přehledu (withScienceExtras) — pod přehledem se neopakují
    if (/chemi/i.test(String(product.category || ''))) out.push('periodicka-tabulka', 'nazvoslovnik', 'chemicke-pokusy');
    return out;
  }, [subjectTabsForHero, product.category]);
  const scrollToBuy = () => document.getElementById('koupit')?.scrollIntoView({ behavior: 'smooth', block: 'start' });

  /* ── Related products ── */
  const relatedSectionEl = (
    <>
        {allRelated.length > 0 && (
          <div className="mt-6 lg:mt-12 pb-16">
            {/* Section header */}
            <div className="max-w-[1240px] mx-auto px-3 sm:px-4 lg:pl-3 lg:pr-6 mb-3 flex items-baseline justify-between gap-4 flex-wrap">
              <h2 className="font-['Cooper_Light',serif] text-[#001161] text-[26px] md:text-[30px] leading-tight">
                Další tituly z{'\u00a0'}předmětu
              </h2>
              <span className="font-['Fenomen_Sans',sans-serif] text-[13px] text-[#001161]/40 shrink-0">
                {relatedFinal.length}{'\u00a0'}{relatedFinal.length === 1 ? 'titul' : relatedFinal.length >= 2 && relatedFinal.length <= 4 ? 'tituly' : 'titul\u016f'}
              </span>
            </div>

            {showRelatedFilterPills && (
              <div className="max-w-[1240px] mx-auto px-3 sm:px-4 lg:pl-3 lg:pr-6 mb-4 flex flex-col gap-2">
                {(isMath || relatedRocnikOptions.length > 1) && (
                  <div className="flex flex-wrap items-baseline gap-x-[14px] gap-y-2.5">
                    <span className="font-['Fenomen_Sans',sans-serif] text-[12px] font-bold uppercase tracking-[0.14em] text-[#001161]/40 shrink-0 pt-0.5">
                      {'Ro\u010dn\u00edky'}
                    </span>
                    <div className="flex flex-wrap gap-2.5">
                      {relatedRocnikOptions.map((r) => {
                        const on = relatedRocnikFilter === r;
                        return (
                          <button
                            key={r}
                            type="button"
                            onClick={() => {
                              if (relatedRocnikFilter === r) {
                                setRelatedRocnikFilter(null);
                              } else {
                                setRelatedRocnikFilter(r);
                                setRelatedRadaFilter(null);
                              }
                            }}
                            className={`px-[14px] py-[7px] rounded-[8px] font-['Fenomen_Sans',sans-serif] text-[15.6px] font-normal leading-tight transition-colors cursor-pointer border-0 ${
                              on
                                ? 'bg-[#001161] text-white'
                                : 'bg-[#eef2fb] text-[#001161]/75 hover:bg-[#e2e8f4] hover:text-[#001161]'
                            }`}
                          >
                            {r}
                            {'. ro\u010dn\u00edk'}
                          </button>
                        );
                      })}
                    </div>
                    {(relatedRocnikFilter != null || relatedRadaFilter != null) && (
                      <button
                        type="button"
                        onClick={() => {
                          setRelatedRocnikFilter(null);
                          setRelatedRadaFilter(null);
                        }}
                        className="font-['Fenomen_Sans',sans-serif] text-[14.4px] text-[#001161]/45 hover:text-[#001161] underline underline-offset-2 shrink-0 cursor-pointer bg-transparent border-0 p-0 self-center"
                      >
                        Zrušit filtry
                      </button>
                    )}
                  </div>
                )}
                {(isMath || relatedRadaOptions.length > 1) && (
                  <div className="flex flex-wrap items-baseline gap-x-[14px] gap-y-2.5">
                    <span className="font-['Fenomen_Sans',sans-serif] text-[12px] font-bold uppercase tracking-[0.14em] text-[#001161]/40 shrink-0 pt-0.5">
                      {'\u0158ada'}
                    </span>
                    <div className="flex flex-wrap gap-2.5">
                      {relatedRadaOptions.map((k) => {
                        const on = relatedRadaFilter === k;
                        return (
                          <button
                            key={k}
                            type="button"
                            onClick={() => {
                              if (relatedRadaFilter === k) {
                                setRelatedRadaFilter(null);
                              } else {
                                setRelatedRadaFilter(k);
                                setRelatedRocnikFilter(null);
                              }
                            }}
                            className={`px-[14px] py-[7px] rounded-[8px] font-['Fenomen_Sans',sans-serif] text-[15.6px] font-normal leading-tight transition-colors cursor-pointer border-0 ${
                              on
                                ? 'bg-[#001161] text-white'
                                : 'bg-[#eef2fb] text-[#001161]/75 hover:bg-[#e2e8f4] hover:text-[#001161]'
                            }`}
                          >
                            {RELATED_RADA_LABELS[k]}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Mřížka titulů (jako katalog) */}
            <div className="max-w-[1240px] mx-auto px-3 sm:px-4 lg:pl-3 lg:pr-6 ">
              {relatedFinal.length === 0 ? (
                <div className="w-full py-10 px-4 text-center">
                  <p className="font-['Fenomen_Sans',sans-serif] text-[14px] text-[#001161]/55">
                    Žádný titul neodpovídá zvoleným filtrům.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6 gap-x-3 sm:gap-x-4 gap-y-4 justify-items-stretch items-stretch">
                  {relatedFinal.map((p) => (
                    <UnifiedBookCard
                      key={p.id}
                      book={p}
                      onClick={() => onProductSelect?.(p)}
                      variant="catalog"
                      compactCover
                    />
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
    </>
  );

  /* ── Subscription block — only for digital licences ── */
  const digitalPurchaseBlock = (
    <>
      {product.type === 'online' && (product.stripeMonthlyUrl || product.stripeYearlyUrl || onOrder) && (
        <>
          {isSecondStageDigitalCta && (
            <div className="mb-4 grid grid-cols-1 md:grid-cols-2 gap-3">
              {([
                {
                  id: 'school' as const,
                  label: 'Nakupuji jako \u0161kola',
                  imageSrc: CHECKOUT_BOBAN_SCHOOL_IMG,
                  imageAlt: '\u0160kola',
                  disabled: !canDigitalSchoolOrder,
                },
                {
                  id: 'parent' as const,
                  label: 'Nakupuji jako rodi\u010d',
                  imageSrc: CHECKOUT_BOBAN_PARENT_IMG,
                  imageAlt: 'Rodi\u010d a d\u00edt\u011b',
                  disabled: !canDigitalParentSubscribe,
                },
              ]).map((option) => {
                const isActive = digitalSubscriptionBuyer === option.id;
                return (
                  <button
                    key={option.id}
                    type="button"
                    disabled={option.disabled}
                    onClick={() => {
                      if (!option.disabled) setDigitalSubscriptionBuyer(option.id);
                    }}
                    className={`relative rounded-[18px] border px-5 pt-4 pb-0 text-left transition-all overflow-hidden min-h-[108px] ${
                      option.disabled
                        ? 'opacity-45 cursor-not-allowed border-[#001161]/8 bg-[#f8f9fc]/80'
                        : isActive
                          ? 'border-[#001161] bg-[#f8f9fc] shadow-[0_12px_30px_rgba(0,17,97,0.08)] cursor-pointer'
                          : 'border-[#001161]/10 bg-white hover:border-[#001161]/20 cursor-pointer'
                    }`}
                  >
                    <div className="min-h-[88px] pr-[120px] pb-3 flex items-start">
                      <p className="font-['Fenomen_Sans',sans-serif] text-[14px] font-bold text-[#001161] leading-snug min-w-0 pr-2">
                        {option.label}
                      </p>
                    </div>
                    <div
                      className={`absolute right-4 bottom-0 shrink-0 transition-all duration-200 origin-bottom ${isActive && !option.disabled ? 'scale-110' : 'scale-90 opacity-85'}`}
                    >
                      <img
                        src={option.imageSrc}
                        alt={option.imageAlt}
                        className={`block object-contain object-bottom ${option.id === 'school' ? 'w-[96px] h-[96px]' : 'w-[100px] h-[100px]'}`}
                      />
                    </div>
                  </button>
                );
              })}
            </div>
          )}

          {isSecondStageDigitalCta && showAllDigitalScopeToggle && (
            <div className="mb-4">
              <p className="font-['Fenomen_Sans',sans-serif] text-[11px] uppercase tracking-[0.15em] text-[#001161]/40 mb-2">
                {'Rozsah předplatného'}
              </p>
              <div className="grid grid-cols-2 gap-2">
                {([
                  { id: 'subject' as const, label: digitalSubjectLabel },
                  { id: 'all' as const, label: 'Celé Vividbooks' },
                ]).map((option) => {
                  const isActive = digitalSubscriptionScope === option.id;
                  return (
                    <button
                      key={option.id}
                      type="button"
                      onClick={() => setDigitalSubscriptionScope(option.id)}
                      className={`px-3 py-3 rounded-[14px] border-2 text-left transition-all cursor-pointer min-h-[56px] flex items-center
                        ${isActive
                          ? 'border-[#635BFF] bg-[#635BFF]/5'
                          : 'border-[#001161]/10 bg-white hover:border-[#635BFF]/40'}`}
                    >
                      <span className={`font-['Fenomen_Sans',sans-serif] text-[13px] sm:text-[14px] font-semibold leading-snug
                        ${isActive ? 'text-[#635BFF]' : 'text-[#001161]/70'}`}>
                        {option.label}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {isSecondStageDigitalCta && (
            <div className="mb-6 pb-6 border-b border-[#001161]/8">
              <p className="font-['Fenomen_Sans',sans-serif] text-[11px] uppercase tracking-[0.15em] text-[#001161]/40 mb-1">
                {'Cena'}
              </p>
              <p
                className={`font-['Cooper_Light',serif] text-[#001161] leading-none ${
                  digitalSubscriptionBuyer === 'school'
                    ? 'text-[26px] sm:text-[32px]'
                    : 'text-[40px]'
                }`}
              >
                {digitalSubscriptionBuyer === 'school'
                  ? (() => {
                      // Školní licence nikdy „Zdarma“ — v katalogu má balíček „Celé Vividbooks“ cenu „Zdarma“
                      // (placeholder); bez skutečné částky ukázat cenu podle počtu žáků.
                      const shown = formatPrice(activeDigitalSubscriptionProduct);
                      return shown && /\d/.test(shown) ? shown : 'Cena podle po\u010dtu \u017e\u00e1k\u016f';
                    })()
                  : billingCycle === 'monthly'
                    ? (activeDigitalSubscriptionProduct.priceMonthly || formatPrice(activeDigitalSubscriptionProduct))
                    : (activeDigitalSubscriptionProduct.priceYearly || formatPrice(activeDigitalSubscriptionProduct))}
              </p>
            </div>
          )}

          <div className="mb-10">
          {isSecondStageDigitalCta ? (
            <>
              {digitalSubscriptionBuyer === 'parent' && canDigitalParentSubscribe && (
                <div className="py-1">
                  <div
                    className={`grid gap-2 sm:gap-2.5 mb-4 ${
                      activeDigitalSubscriptionProduct.stripeMonthlyUrl && activeDigitalSubscriptionProduct.stripeYearlyUrl ? 'grid-cols-2' : 'grid-cols-1'
                    }`}
                  >
                    {activeDigitalSubscriptionProduct.stripeMonthlyUrl && (
                      <button
                        type="button"
                        onClick={() => setBillingCycle('monthly')}
                        className={`flex items-center justify-between gap-1.5 min-w-0 px-2.5 sm:px-4 py-3 rounded-[14px] border-2 transition-all cursor-pointer
                          ${billingCycle === 'monthly'
                            ? 'border-[#635BFF] bg-[#635BFF]/5'
                            : 'border-[#001161]/10 bg-white hover:border-[#635BFF]/40'}`}
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <div className={`w-4 h-4 rounded-full border-2 flex items-center justify-center flex-shrink-0 transition-all
                            ${billingCycle === 'monthly' ? 'border-[#635BFF]' : 'border-[#001161]/25'}`}>
                            {billingCycle === 'monthly' && (
                              <div className="w-2 h-2 rounded-full bg-[#635BFF]" />
                            )}
                          </div>
                          <span className={`font-['Fenomen_Sans',sans-serif] text-[13px] sm:text-[14px] font-semibold transition-colors truncate
                            ${billingCycle === 'monthly' ? 'text-[#635BFF]' : 'text-[#001161]/70'}`}>
                            {'M\u011bs\u00ed\u010dn\u011b'}
                          </span>
                        </div>
                        {activeDigitalSubscriptionProduct.priceMonthly && (
                          <span className={`font-['Fenomen_Sans',sans-serif] text-[11px] sm:text-[13px] font-bold tabular-nums text-right shrink-0 max-w-[50%]
                            ${billingCycle === 'monthly' ? 'text-[#635BFF]' : 'text-[#001161]/50'}`}>
                            {activeDigitalSubscriptionProduct.priceMonthly}
                          </span>
                        )}
                      </button>
                    )}

                    {activeDigitalSubscriptionProduct.stripeYearlyUrl && (
                      <button
                        type="button"
                        onClick={() => setBillingCycle('yearly')}
                        className={`flex items-center justify-between gap-1.5 min-w-0 px-2.5 sm:px-4 py-3 rounded-[14px] border-2 transition-all cursor-pointer
                          ${billingCycle === 'yearly'
                            ? 'border-[#635BFF] bg-[#635BFF]/5'
                            : 'border-[#001161]/10 bg-white hover:border-[#635BFF]/40'}`}
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <div className={`w-4 h-4 rounded-full border-2 flex items-center justify-center flex-shrink-0 transition-all
                            ${billingCycle === 'yearly' ? 'border-[#635BFF]' : 'border-[#001161]/25'}`}>
                            {billingCycle === 'yearly' && (
                              <div className="w-2 h-2 rounded-full bg-[#635BFF]" />
                            )}
                          </div>
                          <span className={`font-['Fenomen_Sans',sans-serif] text-[13px] sm:text-[14px] font-semibold transition-colors truncate
                            ${billingCycle === 'yearly' ? 'text-[#635BFF]' : 'text-[#001161]/70'}`}>
                            {'Ro\u010dn\u011b'}
                          </span>
                        </div>
                        {activeDigitalSubscriptionProduct.priceYearly && (
                          <span className={`font-['Fenomen_Sans',sans-serif] text-[11px] sm:text-[13px] font-bold tabular-nums text-right shrink-0 max-w-[50%]
                            ${billingCycle === 'yearly' ? 'text-[#635BFF]' : 'text-[#001161]/50'}`}>
                            {activeDigitalSubscriptionProduct.priceYearly}
                          </span>
                        )}
                      </button>
                    )}
                  </div>

                  <a
                    href={billingCycle === 'monthly'
                      ? (activeDigitalSubscriptionProduct.stripeMonthlyUrl || activeDigitalSubscriptionProduct.stripeYearlyUrl)
                      : (activeDigitalSubscriptionProduct.stripeYearlyUrl || activeDigitalSubscriptionProduct.stripeMonthlyUrl)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full flex items-center justify-center gap-2 py-3.5 px-4 rounded-[16px] bg-[#635BFF] hover:bg-[#5248e8] text-white no-underline font-['Fenomen_Sans',sans-serif] text-[15px] font-bold transition-all hover:scale-[1.01] active:scale-[0.98] shadow-[0_6px_20px_rgba(99,91,255,0.32)]"
                  >
                    <CreditCard className="w-4 h-4 shrink-0" />
                    {'P\u0159edplatit jako rodi\u010d\u00a0/\u00a0\u017e\u00e1k pro\u00a01\u00a0za\u0159\u00edzen\u00ed'}
                  </a>
                </div>
              )}

              {digitalSubscriptionBuyer === 'school' && canDigitalSchoolOrder && onOrder && (
                <div className="py-1">
                  <button
                    type="button"
                    onClick={() => onOrder(undefined, activeDigitalSubscriptionProduct)}
                    className="w-full py-3.5 px-4 rounded-[16px] bg-[#3d3d3d] hover:bg-[#555] text-white font-['Fenomen_Sans',sans-serif] text-[15px] font-bold transition-all hover:scale-[1.01] active:scale-[0.98] cursor-pointer flex items-center justify-center gap-2"
                  >
                    <School className="w-4 h-4" />
                    {'P\u0159idat do objedn\u00e1vky pro \u0161kolu'}
                  </button>
                  <p className="font-['Fenomen_Sans',sans-serif] text-[11px] text-[#001161]/35 text-center mt-2.5">
                    {'Vypl\u0148te formul\u00e1\u0159 \u2014 nab\u00eddku zpracujeme na m\u00edru'}
                  </p>
                </div>
              )}
            </>
          ) : (
            <>
              {/* Rodič / Žák row */}
              {(product.stripeMonthlyUrl || product.stripeYearlyUrl) && (
                <div className="py-1 mb-6 pb-6 border-b border-[#001161]/8">
                  <div className="flex items-center gap-2 mb-4">
                    <User2 className="w-3.5 h-3.5 text-[#001161]/40" />
                    <p className="font-['Fenomen_Sans',sans-serif] text-[13px] font-semibold text-[#001161]/70">
                      {'P\u0159edplatit jako rodi\u010d\u00a0/\u00a0\u017e\u00e1k'}
                    </p>
                  </div>

                  <div
                    className={`grid gap-2 sm:gap-2.5 mb-4 ${
                      product.stripeMonthlyUrl && product.stripeYearlyUrl ? 'grid-cols-2' : 'grid-cols-1'
                    }`}
                  >
                    {product.stripeMonthlyUrl && (
                      <button
                        type="button"
                        onClick={() => setBillingCycle('monthly')}
                        className={`flex items-center justify-between gap-1.5 min-w-0 px-2.5 sm:px-4 py-3 rounded-[14px] border-2 transition-all cursor-pointer
                          ${billingCycle === 'monthly'
                            ? 'border-[#635BFF] bg-[#635BFF]/5'
                            : 'border-[#001161]/10 bg-white hover:border-[#635BFF]/40'}`}
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <div className={`w-4 h-4 rounded-full border-2 flex items-center justify-center flex-shrink-0 transition-all
                            ${billingCycle === 'monthly' ? 'border-[#635BFF]' : 'border-[#001161]/25'}`}>
                            {billingCycle === 'monthly' && (
                              <div className="w-2 h-2 rounded-full bg-[#635BFF]" />
                            )}
                          </div>
                          <span className={`font-['Fenomen_Sans',sans-serif] text-[13px] sm:text-[14px] font-semibold transition-colors truncate
                            ${billingCycle === 'monthly' ? 'text-[#635BFF]' : 'text-[#001161]/70'}`}>
                            {'M\u011bs\u00ed\u010dn\u011b'}
                          </span>
                        </div>
                        {product.priceMonthly && (
                          <span className={`font-['Fenomen_Sans',sans-serif] text-[11px] sm:text-[13px] font-bold tabular-nums text-right shrink-0 max-w-[50%]
                            ${billingCycle === 'monthly' ? 'text-[#635BFF]' : 'text-[#001161]/50'}`}>
                            {product.priceMonthly}
                          </span>
                        )}
                      </button>
                    )}

                    {product.stripeYearlyUrl && (
                      <button
                        type="button"
                        onClick={() => setBillingCycle('yearly')}
                        className={`flex items-center justify-between gap-1.5 min-w-0 px-2.5 sm:px-4 py-3 rounded-[14px] border-2 transition-all cursor-pointer
                          ${billingCycle === 'yearly'
                            ? 'border-[#635BFF] bg-[#635BFF]/5'
                            : 'border-[#001161]/10 bg-white hover:border-[#635BFF]/40'}`}
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <div className={`w-4 h-4 rounded-full border-2 flex items-center justify-center flex-shrink-0 transition-all
                            ${billingCycle === 'yearly' ? 'border-[#635BFF]' : 'border-[#001161]/25'}`}>
                            {billingCycle === 'yearly' && (
                              <div className="w-2 h-2 rounded-full bg-[#635BFF]" />
                            )}
                          </div>
                          <span className={`font-['Fenomen_Sans',sans-serif] text-[13px] sm:text-[14px] font-semibold transition-colors truncate
                            ${billingCycle === 'yearly' ? 'text-[#635BFF]' : 'text-[#001161]/70'}`}>
                            {'Ro\u010dn\u011b'}
                          </span>
                        </div>
                        {product.priceYearly && (
                          <span className={`font-['Fenomen_Sans',sans-serif] text-[11px] sm:text-[13px] font-bold tabular-nums text-right shrink-0 max-w-[50%]
                            ${billingCycle === 'yearly' ? 'text-[#635BFF]' : 'text-[#001161]/50'}`}>
                            {product.priceYearly}
                          </span>
                        )}
                      </button>
                    )}
                  </div>

                  <a
                    href={billingCycle === 'monthly'
                      ? (product.stripeMonthlyUrl || product.stripeYearlyUrl)
                      : (product.stripeYearlyUrl || product.stripeMonthlyUrl)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full flex items-center justify-center gap-2 py-3.5 px-4 rounded-[16px] bg-[#635BFF] hover:bg-[#5248e8] text-white no-underline font-['Fenomen_Sans',sans-serif] text-[15px] font-bold transition-all hover:scale-[1.01] active:scale-[0.98] shadow-[0_6px_20px_rgba(99,91,255,0.32)]"
                  >
                    <CreditCard className="w-4 h-4 shrink-0" />
                    {'P\u0159edplatit jako rodi\u010d\u00a0/\u00a0\u017e\u00e1k pro\u00a01\u00a0za\u0159\u00edzen\u00ed'}
                  </a>
                </div>
              )}

              {onOrder && (
                <div className="py-1">
                  <div className="flex items-center gap-2 mb-4">
                    <School className="w-3.5 h-3.5 text-[#001161]/40" />
                    <p className="font-['Fenomen_Sans',sans-serif] text-[13px] font-semibold text-[#001161]/70">
                      {'P\u0159edplatit jako \u0161kola'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={onOrder}
                    className="w-full py-3.5 px-4 rounded-[16px] bg-[#3d3d3d] hover:bg-[#555] text-white font-['Fenomen_Sans',sans-serif] text-[15px] font-bold transition-all hover:scale-[1.01] active:scale-[0.98] cursor-pointer flex items-center justify-center gap-2"
                  >
                    <School className="w-4 h-4" />
                    {'P\u0159idat do objedn\u00e1vky pro \u0161kolu'}
                  </button>
                  <p className="font-['Fenomen_Sans',sans-serif] text-[11px] text-[#001161]/35 text-center mt-2.5">
                    {'Vypl\u0148te formul\u00e1\u0159 \u2014 nab\u00eddku zpracujeme na m\u00edru'}
                  </p>
                </div>
              )}
            </>
          )}
          </div>
        </>
      )}
    </>
  );

  // ── Bloky stránky sešitu (klasická stránka je má pod sebou, varianta ?varianta=taby v záložkách) ──
  // Nevydaný titul: autoři a formát z vydaného dílu téže řady (název se liší jen ročníkem / dílem).
  const specP: any = (() => {
    if (!isUnreleased) return product;
    const key = (n: string) => String(n || '').toLowerCase().replace(/\d+\.\s*(ročník|díl|dil)/g, '#').replace(/\s+/g, ' ').trim();
    const k = key(product.name);
    const sib = products.find((x: any) => x.type === product.type && !x.unpublished && x.autori && key(x.name) === k);
    const vm = (getNote(product).match(/Dostupné v ([^.\n]+?\d{4})/i) || [])[1];
    const vychazi = vm ? `v ${vm}` : undefined;
    return { ...product, autori: product.autori || sib?.autori, format: product.format || sib?.format, vychazi };
  })();
  const specsBlock = (<>
            {/* Specs */}
            {!isDigitalPresentation && (specP.vazba || specP.pocetStranek || specP.format || specP.dolozka || specP.isbn || specP.rokVydani || specP.autori || specP.vychazi) && (
              <div className="rounded-[24px] bg-[#f8f9fc] p-5">
                <p className="font-['Fenomen_Sans',sans-serif] text-[11px] uppercase tracking-[0.15em] text-[#001161]/35 mb-1 font-bold">{'Specifikace'}</p>

                {/* Basic specs grid */}
                <div>
                  {specP.pocetStranek > 0 && (
                    <SpecRow icon={<FileText className="w-4 h-4" />} label={'Po\u010det stran'} value={specP.pocetStranek} />
                  )}
                  {specP.format && (
                    <SpecRow icon={<Maximize2 className="w-4 h-4" />} label={'Form\u00e1t'} value={specP.format} />
                  )}
                  {specP.vazba && (
                    <SpecRow icon={<BookMarked className="w-4 h-4" />} label={'Vazba'} value={specP.vazba} />
                  )}
                  {specP.vychazi && (
                    <SpecRow icon={<Calendar className="w-4 h-4" />} label={'Vychází'} value={specP.vychazi} />
                  )}
                  {specP.rokVydani && (
                    <SpecRow icon={<Calendar className="w-4 h-4" />} label={'Rok vyd\u00e1n\u00ed'} value={specP.rokVydani} />
                  )}
                  {specP.isbn && (
                    <SpecRow icon={<Hash className="w-4 h-4" />} label={'ISBN'} value={specP.isbn} />
                  )}
                </div>

                {/* Doložka — highlighted block */}
                {/* „ano“ v katalogu = doložka bez čísla jednacího → jen „Ano“ (dřív se blok neukázal vůbec) */}
                {specP.dolozka && (
                  <div className="mt-3 pt-3 border-t border-[#001161]/8">
                    <div className="flex items-start gap-3 bg-[#edfaf3] rounded-[14px] px-4 py-3">
                      <CheckCircle2 className="w-4 h-4 text-[#27ae60] mt-0.5 flex-shrink-0" />
                      <div>
                        <p className="font-['Fenomen_Sans',sans-serif] text-[10px] uppercase tracking-[0.14em] text-[#27ae60]/70 mb-0.5 font-bold">
                          {'Dolo\u017eka M\u0160MT'}
                        </p>
                        <p className="font-['Fenomen_Sans',sans-serif] text-[13px] text-[#001161]/75 leading-relaxed">
                          {/^\s*(ano|yes|true|1)\s*$/i.test(String(specP.dolozka)) ? 'Ano, sešit má schvalovací doložku MŠMT' : specP.dolozka}
                        </p>
                      </div>
                    </div>
                  </div>
                )}

                {/* Fallback badge if no doložka */}
                {!specP.dolozka && (
                  <div className="mt-3 pt-3 border-t border-[#001161]/8">
                    <div className="flex items-center gap-2 text-[#001161]/30">
                      <Award className="w-3.5 h-3.5" />
                      <span className="font-['Fenomen_Sans',sans-serif] text-[11px] italic">
                        {'Dolo\u017eka M\u0160MT \u2014 informace brzy'}
                      </span>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Matematika 2. stupeň — srovnání řad pod specifikací */}
            {isMatematika2StupenCategory(product.category) && (
              <div
                className="rounded-[20px] bg-[#eef1f7] border border-[#001161]/8 px-4 py-3.5 sm:px-5 sm:py-4 mt-4"
                role="note"
              >
                <div className="flex flex-col sm:flex-row sm:items-center gap-6 sm:gap-10 md:gap-12">
                  {showMat2BannerWorkbookCovers && (
                    <div
                      className="flex items-end shrink-0 mx-auto sm:mx-0"
                      style={{ minHeight: MATH2_COVER_PREVIEW_H }}
                    >
                      <Math2ComparisonCoverThumb
                        book={product}
                        onClick={() => navigate(productDetailPath(product, products))}
                        zIndex={3}
                      />
                      {mat2BannerCounterpart && (
                        <Math2ComparisonCoverThumb
                          book={mat2BannerCounterpart}
                          onClick={() =>
                            navigate(productDetailPath(mat2BannerCounterpart, products))
                          }
                          rotatedDeg={15}
                          className="-ml-7 sm:-ml-8"
                          zIndex={1}
                        />
                      )}
                    </div>
                  )}
                  <p className="font-['Fenomen_Sans',sans-serif] text-[13px] sm:text-[14px] text-[#001161] leading-relaxed m-0 flex-1 min-w-0 text-center sm:text-left">
                    Jaký je rozdíl mezi matikou <strong className="font-bold">Pro všechny</strong> a{' '}
                    <strong className="font-bold">Krok za krokem</strong>?{' '}
                    <button
                      type="button"
                      onClick={() => setMathSeriesDiffVideoOpen(true)}
                      className="text-[#4B48CC] font-semibold underline underline-offset-2 hover:opacity-80 cursor-pointer bg-transparent border-0 p-0 text-[13px] sm:text-[14px] font-['Fenomen_Sans',sans-serif]"
                    >
                      Pusťte si video
                    </button>
                    :
                  </p>
                </div>
              </div>
            )}

            {/* Balíček (KV) — jen tiskoviny v e-shopu */}
            {isPrintProduct(product) && !isDistributorMode && (standardBundlesForProduct.length > 0 || hasNxPlusOneBundleForProduct) && (
              <div className="space-y-4 mt-4">
                {standardBundlesForProduct.map((bundle) => (
                  <ProductBundlePromoTile
                    key={bundle.id}
                    bundle={bundle}
                    products={products}
                    anchorProduct={product}
                    onAddToSchoolOrder={handleAddKvBundleToSchoolOrder}
                    addingBundleId={kvBundleAddingId}
                  />
                ))}
                {hasNxPlusOneBundleForProduct && (
                  <div
                    className="rounded-[20px] bg-[#fff8e8] border border-[#f5d08c] px-3 py-2.5 sm:px-4 sm:py-3 shadow-[0_1px_0_rgba(180,130,40,0.06)]"
                    role="note"
                  >
                    <p className="font-['Fenomen_Sans',sans-serif] text-[13px] sm:text-[14px] text-[#001161] leading-snug m-0">
                      {NX_PLUS_ONE_REDEEM_NOTE}
                    </p>
                  </div>
                )}
              </div>
            )}

</>);
  const obsahBlock = (<>
            {/* Obsah sešitu — same style as Specifikace */}
            {product.obsah?.trim() && (() => {
              const items = parseObsah(product.obsah);
              return (
                <div className="rounded-[24px] bg-[#f8f9fc] p-5 mt-4">
                  <p className="font-['Fenomen_Sans',sans-serif] text-[11px] uppercase tracking-[0.15em] text-[#001161]/35 mb-1 font-bold">
                    {'Obsah se\u0161itu'}
                  </p>
                  <div>
                    {items.map((item, i) => (
                      <div key={i} className="flex items-start gap-3 py-3 border-b border-[#001161]/6">
                        <div
                          className="flex-shrink-0 w-5 h-5 rounded-[5px] flex items-center justify-center text-white text-[10px] font-bold mt-0.5"
                          style={{ background: '#FF9900', fontFamily: "'Fenomen Sans', sans-serif" }}
                        >
                          {item.number}
                        </div>
                        <div className="min-w-0 flex-1">
                          <span className="font-['Fenomen_Sans',sans-serif] text-[14px] font-semibold text-[#001161] leading-snug">
                            {item.title}
                          </span>
                          {item.note && (
                            <span className="font-['Fenomen_Sans',sans-serif] text-[12px] text-[#001161]/40 ml-2 leading-snug">
                              {item.note}
                            </span>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>

                </div>
              );
            })()}

</>);
  const metodikaBlock = (<>
            {/* Metodika — záznamy webinářů k řadě a tématům sešitu, u matematiky 2. st. videometodika (Vítek 28. 11. 2026). */}
            {isWorkbookHero && (
              <WorkbookMethodology
                subject={String(product.category || '')}
                chapters={product.obsah?.trim() ? parseObsah(product.obsah).map((i) => i.title) : []}
                seriesName={product.name}
                grade={(() => { const m = String(product.name || '').match(/(\d)\.\s*(ro[čc]n|t[řr][ií]d)/i); return m ? Number(m[1]) : null; })()}
                secondStage={/2\.?\s*stupe/i.test(String(product.category || '')) || /\b[6-9]\.\s*(ro[čc]n|t[řr][ií]d)/i.test(product.name || '')}
              />
            )}

  </>);
  const flipbookBlock = (<>
      {/* ── Flipbook section (always visible if no modal) ── */}
      {hasFlipbook && !isHeyzine && (
        <div id="ukazka" ref={flipbookSectionRef} className="max-w-[1240px] mx-auto px-3 sm:px-4 lg:pl-3 lg:pr-6 mt-6 lg:mt-12 scroll-mt-[88px]">
          <div className="rounded-[32px] overflow-hidden bg-[#f8f9fc]" style={{ height: '600px' }}>
            <iframe
              src={flipbookFrameUrl}
              className="w-full h-full border-none"
              // Stejné barevné schéma jako aplikace v iframe — jinak ho prohlížeč v tmavém režimu
              // podloží černou místo průhledného pozadí (?embed=1).
              style={{ colorScheme: 'light dark' }}
              title="Ukázka"
              allow="fullscreen; clipboard-read; clipboard-write"
            />
          </div>
        </div>
      )}

</>);
  const buyBelowOverview = (<>
          {/* Koupit pod přehledem (Vítek 29. 11. 2026: z listování pryč) — stejná podmínka jako hlavní tlačítko nahoře (ne u „Dostupné v …“). */}
          {product.type !== 'online' && !isDistributorMode && effectiveCartVariantId &&
            !/\b(leden|únor|b[rř]ezen|duben|kv[eě]ten|[cč]ervenec|[cč]erven|srpen|z[aá][rř][ií]|[rř][ií]jen|listopad|prosinec|dostupn)/i.test(getNote(product)) && (
            <div className="max-w-[1240px] mx-auto px-3 sm:px-4 lg:pl-3 lg:pr-6 mt-6 lg:mt-8 flex flex-col items-center gap-2 sm:flex-row sm:justify-center sm:gap-4">
              <span className="font-['Cooper_Light',serif] text-[24px] leading-none text-[#001161]">{priceLabel}</span>
              <button
                type="button"
                onClick={handleAddToNewCart}
                className="flex items-center justify-center gap-2 py-[14px] px-6 bg-[#5b4fd8] hover:bg-[#4c40c7] text-white rounded-[14px] font-['Fenomen_Sans',sans-serif] text-[14px] font-bold transition-all hover:scale-[1.02] active:scale-[0.98] cursor-pointer"
              >
                <ShoppingCart className="w-4 h-4 shrink-0" />
                {'Přidat do košíku'}
              </button>
            </div>
          )}
</>);
  const showcaseBlock = (<>
      {/* ── Co v aplikaci najdete, videa z hodiny a další aplikace (jako pilotáž) — pod listováním ── */}
      {isMathCategory && product.type === 'workbook' && !isDistributorMode && (
        <SubjectAppShowcase subject={isMatematika2StupenCategory(product.category) ? 'matematika-2' : 'matematika-1'} freeHighlight moreHref={digitalProductHref} />
      )}

</>);
  const ekosystemBlock = (<>
      {/* ── Nadpis + Tabs slider (pro Fyziku, Chemii, Přírodopis, Matematiku, Prvouku) ── */}
      {(() => {
        const baseSubject = (product.category || '').replace(/[\s\-]+\d+\.?\s*stupe.*$/i, '').trim();
        const isAllowedSubject = isMath || ['Fyzika', 'Chemie', 'Přírodopis', 'Prvouka'].includes(baseSubject);
        // Prezentační stránka digitální licence ukazuje tytéž karty jako velké bloky nahoře.
        if (!isAllowedSubject || isAnyPresentation) return null;
        return (
          <>
            <div className="px-6 md:px-12 pt-14 pb-6 bg-[#fafbfe]">
              <div className="max-w-[1200px] mx-auto flex flex-col gap-2">
                <h2
                  className="leading-tight max-w-[720px]"
                  style={{ fontFamily: "'Cooper Light', serif", fontSize: 'clamp(28px, 4vw, 38px)', color: '#001161' }}
                >
                  {'Učebnice jako ekosystém: '}
                  <span style={{ color: 'rgba(0,17,97,0.45)' }}>
                    {'Nabízíme komplexní digitální přístup pro celou školu, vše, co učitelé a žáci potřebují v jedné aplikaci.'}
                  </span>
                </h2>
              </div>
            </div>
            <SubjectTabsSection
              subject={getTabSubjectName(product.category)}
              displayName={baseSubject}
              light={true}
              tabOverrides={getMatematika2TabOverrides(getTabSubjectName(product.category))}
              staticTabs={overviewTabsForWorkbook.length > 0 ? overviewTabsForWorkbook : undefined}
            />
            {/* Miniaplikace k předmětu — hned pod záložkami (05 Tvorba vlastních materiálů) */}
            {/* Matematika má aplikace už v SubjectAppShowcase níž — tady by byly dvakrát. */}
            {!(isMathCategory && product.type === 'workbook') && <SubjectMiniApps category={product.category} skipVideoFiles={coveredVideoFiles} />}
            {(() => {
              const cat = (product.category || '').toLowerCase();
              const isMat2 = baseSubject === 'Matematika' && (cat.includes('2') || cat.includes('druh'));
              // Matematika 1. st. má „zdarma od 15 ks“ už v rámečku pod cenou (MathInteractiveIncluded).
              const isMat1OrPrvouka = baseSubject === 'Prvouka' || (baseSubject === 'Matematika' && !isMat2 && product.type !== 'workbook');

              if (isMat2) {
                const mat2OnlineProduct = products.find(
                  p => p.type === 'online' && (p.category || '').toLowerCase().includes('matematika') && (p.category || '').includes('2')
                );
                const handleMat2Digital = () => {
                  if (mat2OnlineProduct) {
                    navigate(productDetailPath(mat2OnlineProduct, products));
                  } else {
                    navigate('/predmet/matematika-2-stupen');
                  }
                };
                return (
                  <div className="px-6 md:px-12 py-6 bg-[#fafbfe]">
                    <div className="max-w-[1200px] mx-auto">
                      <div className="flex flex-col sm:flex-row gap-3">
                        <div className="flex items-center gap-3 bg-[#fff8ec] border border-[#f5a623]/30 rounded-2xl px-5 py-4 flex-1">
                          <span className="text-[22px]">🏫</span>
                          <div style={{ fontFamily: "'Fenomen Sans', sans-serif", color: '#001161' }}>
                            <p className="text-[13px] font-black uppercase tracking-wide opacity-50 mb-0.5">Pro školy</p>
                            <p className="text-[14px] md:text-[15px] leading-snug">
                              Digitální přístup pro celou třídu — <strong>zdarma od&nbsp;15&nbsp;ks</strong>.
                            </p>
                          </div>
                        </div>
                        <div className="flex items-start gap-3 bg-[#f0edff] border border-[#7C3AED]/20 rounded-2xl px-5 py-4 flex-1">
                          <span className="text-[22px] mt-0.5">👨‍👩‍👧</span>
                          <div className="flex flex-col gap-3" style={{ fontFamily: "'Fenomen Sans', sans-serif", color: '#001161' }}>
                            <div>
                              <p className="text-[13px] font-black uppercase tracking-wide opacity-50 mb-0.5">Pro rodiče</p>
                              <p className="text-[14px] md:text-[15px] leading-snug">
                                Předplaťte digitální přístup svému dítěti za&nbsp;<strong>290&nbsp;Kč&nbsp;/&nbsp;měsíc</strong>.
                              </p>
                            </div>
                            <button
                              onClick={handleMat2Digital}
                              className="self-start px-4 py-2 text-[13px] font-bold text-white bg-[#7C3AED] hover:bg-[#6D28D9] active:scale-[0.97] transition-all cursor-pointer"
                              style={{ fontFamily: "'Fenomen Sans', sans-serif", borderRadius: '14px' }}
                            >
                              Získat digitální přístup
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              }

              if (isMat1OrPrvouka) return (
                <div className="px-6 md:px-12 py-6 bg-[#fafbfe]">
                  <div className="max-w-[1200px] mx-auto">
                    <div className="flex items-center gap-3 bg-[#fff8ec] border border-[#f5a623]/30 rounded-2xl px-5 py-4 w-fit">
                      <span className="text-[22px]">🏫</span>
                      <p
                        className="text-[14px] md:text-[15px] leading-snug"
                        style={{ fontFamily: "'Fenomen Sans', sans-serif", color: '#001161' }}
                      >
                        Digitální přístup je určen pro <strong>školy</strong> — dostupný od objednávky <strong>15&nbsp;ks</strong>.
                      </p>
                    </div>
                  </div>
                </div>
              );

              return null;
            })()}
          </>
        );
      })()}

</>);
  const hasSpecs = !isDigitalPresentation && Boolean(specP.vazba || specP.pocetStranek || specP.format || specP.dolozka || specP.isbn || specP.rokVydani || specP.autori || specP.vychazi);
  /**
   * Záložka „Co najdete v digitální učebnici“ — jednotně pro všechny předměty (Vítek 29. 11. 2026):
   * nadpis „Učebnice jako ekosystém“ a karty předmětu jako u fyziky, pod nadpisem zelený štítek
   * „zdarma od 15 ks“ a odkaz na digitální učebnici jako u matematiky; pod kartami videa a aplikace.
   */
  const digitalTabNode = (() => {
    const baseSubject = (product.category || '').replace(/[\s\-]+\d+\.?\s*stupe.*$/i, '').trim();
    const mathWorkbook = isMathCategory && product.type === 'workbook';
    const freeFrom15 = mathWorkbook || showFreeDigitalFrom15Badge;
    // Základní přístup (zdarma k sešitům) = učební text a pracovní listy, ostatní je v rozšířeném (FyzikaAccessJourney).
    const accessToggle = product.type === 'workbook' && /^(Fyzika|Chemie|Přírodopis)$/.test(baseSubject);
    const basicOnly = accessToggle && accessLevel === 'zakladni';
    const shownTabs = basicOnly
      ? overviewTabsForWorkbook.filter(isBasicAccessTab)
      : overviewTabsForWorkbook;
    const levelBtn = (id: 'zakladni' | 'rozsireny', title: string, note: string) => {
      const on = accessLevel === id;
      return (
        <button
          type="button"
          onClick={() => setAccessLevel(id)}
          aria-pressed={on}
          className={`flex-1 cursor-pointer rounded-[10px] px-5 py-[18px] text-left text-[14px] leading-tight transition-colors sm:flex-none ${
            on ? (id === 'zakladni' ? 'bg-[#05ba84] text-white' : 'bg-[#001161] text-white') : 'text-[#001161]/70 hover:text-[#001161]'
          }`}
        >
          <span className="font-bold">{title}</span>
          <span className={`ml-1.5 font-normal ${on ? 'text-white/80' : 'text-[#001161]/45'}`}>{note}</span>
        </button>
      );
    };
    return (
      <div>
        <div className="px-4 pt-4 pb-6 md:px-12">
          <h2
            className="leading-tight max-w-[720px]"
            style={{ fontFamily: "'Cooper Light', serif", fontSize: 'clamp(28px, 4vw, 38px)', color: '#001161' }}
          >
            {'Učebnice jako ekosystém: '}
            <span style={{ color: 'rgba(0,17,97,0.45)' }}>
              {'Nabízíme komplexní digitální přístup pro celou školu, vše, co učitelé a žáci potřebují v jedné aplikaci.'}
            </span>
          </h2>
          {(freeFrom15 || accessToggle || digitalProductHref) && (
            <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-3" style={{ fontFamily: "'Fenomen Sans', sans-serif" }}>
              {accessToggle ? (
                // Kompaktní přepínač jako na stránce digitální učebnice (Vítek 29. 11. 2026)
                <div className="flex w-full rounded-[14px] bg-white p-1 ring-1 ring-[#001161]/8 sm:inline-flex sm:w-auto" role="group" aria-label="Typ přístupu">
                  {levelBtn('zakladni', 'Základní', 'zdarma od 15 ks sešitů')}
                  {levelBtn('rozsireny', 'Rozšířený', 'od 290 Kč měsíčně')}
                </div>
              ) : freeFrom15 && (
                <span className="inline-flex items-center rounded-[12px] bg-[#05ba84] px-4 py-2.5 text-[16px] font-bold text-white">
                  {'Zdarma ke třídní objednávce od 15 ks sešitů'}
                </span>
              )}
              {digitalProductHref && (
                <button
                  type="button"
                  onClick={() => navigate(digitalProductHref)}
                  className="inline-flex cursor-pointer items-center gap-1.5 text-[15px] font-bold text-[#5b4fd8] hover:underline"
                >
                  {'Více o interaktivní licenci'}
                  <ChevronRight className="h-4 w-4" />
                </button>
              )}
            </div>
          )}
        </div>
        <SubjectTabsSection
          subject={getTabSubjectName(product.category)}
          displayName={baseSubject}
          light={true}
          tabOverrides={getMatematika2TabOverrides(getTabSubjectName(product.category))}
          key={basicOnly ? 'zakladni' : 'rozsireny'}
          staticTabs={shownTabs.length > 0 ? shownTabs : undefined}
        />
        {mathWorkbook ? (
          <SubjectAppShowcase subject={isMatematika2StupenCategory(product.category) ? 'matematika-2' : 'matematika-1'} embedded skipVideoFiles={coveredVideoFiles} />
        ) : basicOnly ? null : (
          <SubjectMiniApps category={product.category} skipVideoFiles={coveredVideoFiles} />
        )}
      </div>
    );
  })();
  /** Pilotáž: co škola získá a rovnou přihláška — v záložce, nebo samostatně u předmětů bez záložek. */
  const pilotBlock = pilotSeries ? (
      <div className="grid items-start gap-6 font-['Fenomen_Sans',sans-serif] text-[#001161] lg:grid-cols-2 lg:gap-12">
        <div className="rounded-[24px] bg-[#EFEAFF] p-5 sm:p-8">
          <img src={imgPilotLetadlo} alt="" className="mb-4 h-[92px] w-[100px]" aria-hidden />
          <p className="mb-3 text-[12px] font-extrabold uppercase tracking-[0.12em] text-[#6E3BF0]">{'Pilotní školy'}</p>
          <h3 className="mb-3 font-['Cooper_Light',serif] text-[28px] leading-[1.15] md:text-[36px]">{'Pilotujte s\u00a0námi nové tituly'}</h3>
          <p className="mb-5 text-[16px] leading-relaxed text-[#001161]/75">
            {'Tento titul ještě nevyšel. Můžete ho vyzkoušet ve své třídě dřív než ostatní a\u00a0pomoct nám ho doladit.'}
          </p>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="rounded-[18px] bg-white p-4">
              <p className="font-['Cooper_Light',serif] text-[30px] leading-none">{'Zdarma'}</p>
              <p className="mt-2 text-[14px] leading-snug text-[#001161]/70">{'přístup do aplikace k\u00a0pilotovaným řadám'}</p>
            </div>
            <div className="rounded-[18px] bg-white p-4">
              <p className="font-['Cooper_Light',serif] text-[30px] leading-none">{'Zpětná vazba'}</p>
              <p className="mt-2 text-[14px] leading-snug text-[#001161]/70">{'budeme od vás chtít vědět, jak se vám s\u00a0titulem učí'}</p>
            </div>
          </div>
          <p className="mt-5 text-[14px] leading-relaxed text-[#001161]/65">
            {'Stačí pár údajů. Ozveme se, domluvíme podrobnosti a\u00a0zřídíme vám přístup. Dotazy: '}
            <a href="mailto:hello@vividbooks.com" className="font-bold text-[#6E3BF0] underline">{'hello@vividbooks.com'}</a>
          </p>
        </div>
        <PilotSignupForm presetSeries={pilotSeries} />
      </div>
  ) : null;
  const productTabs: { id: string; label: string; node: React.ReactNode }[] = [
    // Prolistovat ukázku první (Vítek 29. 11. 2026)
    ...(hasFlipbook && !isHeyzine ? [{ id: 'ukazka', label: 'Prolistovat ukázku', node: flipbookBlock }] : []),
    // Digitální učebnice na druhém místě (Vítek 29. 11. 2026)
    { id: 'digital', label: 'Co najdete v digitální učebnici', node: digitalTabNode },
    ...(hasSpecs ? [{ id: 'spec', label: 'Specifikace', node: specsBlock }] : []),
    ...(product.obsah?.trim() ? [{ id: 'obsah', label: 'Obsah sešitu', node: obsahBlock }] : []),
    ...(isWorkbookHero ? [{ id: 'metodika', label: 'Metodika', node: metodikaBlock }] : []),
    // Recenze = ohlasy učitelů (stejný blok jako na klasické stránce)
    ...(teacherReferences ? [{ id: 'recenze', label: `Recenze (${teacherReferences.items.length})`, node: <ProductTeacherReferences variant="list" lead={teacherReferences.lead} items={teacherReferences.items} bestseller={isBestseller(product) ? BESTSELLER_NOTE : undefined} /> }] : []),
    // Pilotáž — u nevydaných titulů z pilotovaných řad: co škola získá a rovnou přihláška (Vítek 30. 11. 2026)
    ...(pilotBlock ? [{ id: 'pilot', label: 'Pilotáž', node: pilotBlock }] : []),
    // Nové RVP — poslední, červená záložka: princip, stavba lekce, výstup z RVP a pod tím hotové ŠVP (Vítek 30. 11. 2026)
    ...(rvpTab ? [{ id: 'rvp', label: 'Nové RVP', node: <WorkbookSvpRvp subjectId={rvpTab.rvpId} grade={rvpTab.grade} productName={product.name} sampleSlug={sampleSlugFromUrl(flipbookUrl)} planHref={rvpTab.plan} svpHref={rvpTab.svp} /> }] : []),
  ];
  const activeProductTab = productTabs.find((t) => t.id === productTab) ?? productTabs[0];
  const TAB_INNER: Record<string, string> = {
    ukazka: 'pt-4 md:px-12 [&>div]:!mx-0 [&>div]:!mt-0 [&>div]:!max-w-none [&>div]:!px-0',
    spec: 'max-w-[808px] md:px-7 [&>*]:!mt-0 [&>*]:!pt-4 [&>*]:!px-4 md:[&>*]:!px-5',
    obsah: 'max-w-[808px] md:px-7 [&>*]:!mt-0 [&>*]:!pt-4 [&>*]:!px-4 md:[&>*]:!px-5',
    metodika: 'max-w-[808px] md:px-7 [&>*]:!mt-0 [&>*]:!pt-4 [&>*]:!px-4 md:[&>*]:!px-5',
    recenze: 'px-4 pt-4 md:px-12',
    rvp: 'px-4 pt-4 md:px-12',
    pilot: 'px-4 pt-4 md:px-12',
  };
  // Dějepis a zeměpis (Vítek 29. 11. 2026): digitální učebnice zatím schovaná — místo záložek pozvánka na webináře.
  const histGeoBase = String(product.category || '').replace(/\s+\d+\.\s*stupe.*$/i, '').trim();
  // Stejně i Člověk a jeho svět (vlastivěda, přírodověda) a informatika (Vítek 30. 11. 2026): jen pozvánka na webinář a pilotáž.
  const isHistGeoWorkbook = product.type === 'workbook' && /^(Dějepis|Zeměpis|Vlastivěda|Přírodověda|Informatika)$/.test(histGeoBase);
  // Nejbližší plánovaný webinář k předmětu — jedna velká pozvánka (Vítek 29. 11. 2026: „bez bloku webinářů, jen velkou pozvánku“).
  // Webinář k ročníku sešitu (Vítek 29. 11. 2026: u 8. ročníku má být představení pro 8.–9., ne 6.–7.).
  const histGeoWebinar = (() => {
    if (!isHistGeoWorkbook) return undefined;
    const grade = Number((String(product.name || '').match(/(\d)\.\s*ročník/) || [])[1]) || null;
    const gradesOf = (txt: string) => {
      const out = new Set<number>();
      for (const m of txt.matchAll(/(\d)\.\s*[-–]\s*(\d)\./g)) for (let g = +m[1]; g <= +m[2]; g++) out.add(g);
      for (const m of txt.matchAll(/(\d)\.\s*(ročník|třída|tříd)/g)) out.add(+m[1]);
      return out;
    };
    const list = allWebinars
      .filter((w) => !w.isPast && (webinarMatchesSubject(w, histGeoBase) || (/^(Vlastivěda|Přírodověda)$/.test(histGeoBase) && webinarMatchesSubject(w, 'Člověk a jeho svět'))))
      .sort((x, y) => new Date(x.year, x.monthNum - 1, x.day).getTime() - new Date(y.year, y.monthNum - 1, y.day).getTime());
    if (!grade) return list[0];
    const fit = (w: (typeof list)[number]) => gradesOf(`${w.title} ${w.subtitle || ''}`);
    return list.find((w) => fit(w).has(grade)) ?? list.find((w) => fit(w).size === 0) ?? undefined;
  })();
  const tabsSection = tabbedLayout && isHistGeoWorkbook ? (
    histGeoWebinar || pilotBlock ? (
      <div id="zalozky-produktu" className="scroll-mt-[88px]">
        {histGeoWebinar ? (
      <section className="max-w-[1240px] mx-auto px-3 sm:px-4 lg:pl-3 lg:pr-6 mt-6 lg:mt-12">
        <div className="grid items-center gap-6 rounded-[32px] bg-[#f8f9fc] p-4 sm:p-6 lg:grid-cols-2 lg:gap-12 lg:p-8">
          <button
            type="button"
            onClick={() => navigate(`/webinar/${histGeoWebinar.slug || histGeoWebinar.id}`)}
            className="block cursor-pointer overflow-hidden rounded-[24px]"
            style={{ background: histGeoWebinar.coverImageBgColor || '#CEDCFF' }}
            aria-label={histGeoWebinar.title}
          >
            {histGeoWebinar.coverImage ? <img src={histGeoWebinar.coverImage} alt="" className="block h-auto w-full" loading="lazy" /> : null}
          </button>
          <div className="text-[#001161]">
            <p className="font-['Fenomen_Sans',sans-serif] mb-3 text-[12px] font-bold uppercase tracking-[0.15em] text-[#E8942A]">
              {'Pozvánka na webinář · DVPP certifikát zdarma'}
            </p>
            <h2 className="mb-4 font-['Cooper_Light',serif] text-[30px] leading-tight md:text-[40px]">{histGeoWebinar.title}</h2>
            <p className="font-['Fenomen_Sans',sans-serif] mb-6 text-[17px] leading-relaxed text-[#001161]/70">
              {`${histGeoWebinar.day}. ${histGeoWebinar.monthNum}. ${histGeoWebinar.year} od ${histGeoWebinar.time}`}
              {histGeoWebinar.lecturer ? ` · ${histGeoWebinar.lecturer}` : ''}
            </p>
            <button
              type="button"
              onClick={() => navigate(`/webinar/${histGeoWebinar.slug || histGeoWebinar.id}`)}
              className="inline-flex cursor-pointer items-center gap-2 rounded-[14px] bg-[#FF8C00] px-6 py-3.5 font-['Fenomen_Sans',sans-serif] text-[16px] font-bold text-white transition-colors hover:bg-[#E67E00]"
            >
              {'Přihlásit se na webinář'}
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </section>
        ) : null}
        {pilotBlock ? (
          <section id="pilotaz" className="max-w-[1240px] mx-auto px-3 sm:px-4 lg:pl-3 lg:pr-6 mt-6 lg:mt-10 scroll-mt-[88px]">
            <div className="rounded-[32px] bg-[#f8f9fc] p-4 sm:p-6 lg:p-8">{pilotBlock}</div>
          </section>
        ) : null}
      </div>
    ) : null
  ) : tabbedLayout ? (
    <section id="zalozky-produktu" className="max-w-[1240px] mx-auto px-3 sm:px-4 lg:pl-3 lg:pr-6 mt-6 lg:mt-10 scroll-mt-[88px]">
      {/* Varianta stránky sešitu se záložkami (Vítek 29. 11. 2026) — stejné bloky, jen místo pod sebou v záložkách. */}
      {tabsAsAccordion ? (
        <div className="flex flex-col gap-2">
          {/* Telefon: sekce pod sebou, rozbalují se klepnutím (víc najednou). */}
          {productTabs.map((t) => {
            const on = openSections.has(t.id);
            return (
              <div key={t.id} className="overflow-hidden rounded-[16px] bg-[#f8f9fc]">
                <button
                  type="button"
                  aria-expanded={on}
                  onClick={() => setOpenSections((prev) => { const n = new Set(prev); if (n.has(t.id)) n.delete(t.id); else n.add(t.id); return n; })}
                  className={`flex w-full cursor-pointer items-center justify-between gap-3 px-4 py-4 text-left font-['Fenomen_Sans',sans-serif] text-[16px] font-bold ${t.id === 'rvp' ? 'text-[#ff3b30]' : 'text-[#001161]'}`}
                >
                  {t.label}
                  <ChevronDown className={`h-5 w-5 shrink-0 text-[#001161]/50 transition-transform ${on ? 'rotate-180' : ''}`} />
                </button>
                <div className={on ? 'px-3 pb-4' : 'hidden'}>{t.node}</div>
              </div>
            );
          })}
        </div>
      ) : (<>
      {/* Záložky jako kartotéka: aktivní ouško má barvu obsahu a splývá s ním, ostatní tmavší (Vítek 29. 11. 2026). */}
      <div className="-mx-3 flex items-end gap-[3px] overflow-x-auto px-3 sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0" role="tablist" style={{ scrollbarWidth: 'none' }}>
        {productTabs.map((t) => {
          const on = activeProductTab?.id === t.id;
          return (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={on}
              onClick={() => setProductTab(t.id)}
              className={`shrink-0 cursor-pointer rounded-t-[12px] px-5 font-['Fenomen_Sans',sans-serif] text-[15px] leading-tight transition-colors ${
                t.id === 'rvp'
                  ? on
                    ? 'bg-[#f8f9fc] pb-3.5 pt-4 font-bold text-[#ff3b30] shadow-[inset_0_3px_0_#ff3b30]'
                    : 'bg-[#ff3b30] py-3 font-bold text-white hover:bg-[#e6352b]'
                  : on
                  ? 'bg-[#f8f9fc] pb-3.5 pt-4 font-bold text-[#001161]'
                  : 'bg-[#e3e8f1] py-3 font-normal text-[#001161]/70 hover:bg-[#d8dfeb] hover:text-[#001161]'
              }`}
            >
              {t.label}
            </button>
          );
        })}
      </div>
      <div className="rounded-[24px] rounded-tl-none bg-[#f8f9fc] p-4 sm:p-6">
        {productTabs.map((t) => (
          <div key={t.id} role="tabpanel" className={activeProductTab?.id === t.id ? '' : 'hidden'}>
            {/* Stejná pozice obsahu ve všech záložkách (Vítek 29. 11. 2026): levá hrana jako nadpis digitální učebnice, žádné vnější okraje bloků. */}
            <div className={TAB_INNER[t.id] ?? ''}>{t.node}</div>
          </div>
        ))}
      </div>
      </>)}
    </section>
  ) : null;

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: 8 }}
      transition={{ duration: 0.22, ease: [0.25, 0.46, 0.45, 0.94] }}
      className="min-h-screen bg-white"
      style={{ willChange: 'opacity, transform' }}
    >
      <SEOHead
        title={product.name}
        path={productDetailPath(product, products)}
        noIndex={product.unpublished === true}
        description={desc || `${product.name} \u2014 ${product.category}. Interaktivn\u00ed u\u010debn\u00ed materi\u00e1l od Vividbooks.`}
        image={resolveShareImageUrl({ explicitImage: product.image, category: product.category })}
        imageAlt={buildOgImageAlt({ productName: product.name, categoryLabel: product.category })}
        type="product"
        jsonLd={[
          productJsonLd({
            name: product.name,
            description: desc,
            image: product.image,
            price: (() => {
              const fromText = parsePriceTextToKc(product.price);
              if (fromText !== null) return fromText; // včetně 0 u „Zdarma“
              if (
                typeof product.priceAmount === 'number'
                && Number.isFinite(product.priceAmount)
                && product.priceAmount > 0
              ) {
                return product.priceAmount;
              }
              return null;
            })(),
            category: product.category,
            url: marketingUrl(productDetailPath(product, products)),
          }),
          breadcrumbJsonLd([
            { name: 'Katalog', url: marketingUrl('/') },
            ...(product.type === 'merch'
              ? [
                  {
                    name: 'Další produkty',
                    url: marketingUrl('/dalsi-produkty'),
                  },
                ]
              : [
                  {
                    name: product.category,
                    url: marketingUrl(`/predmet/${(product.category || '').toLowerCase().replace(/\s+/g, '-')}`),
                  },
                ]),
            { name: product.name, url: marketingUrl(productDetailPath(product, products)) },
          ]),
        ]}
      />
      {/* ── Digitální produkty 1. stupně: stejná prezentace, karty předmětu z adminu, bez ceníku ── */}
      {firstStageCopy && (
        <DigitalLicensePresentation
          subjectLabel={String(product.category || '')}
          title={firstStageCopy.title}
          description={firstStageCopy.lead}
          heroImage={firstStageCopy.heroImage || product.image}
          heroBg={heroLoopDir === 'matematika-1-videa' || heroLoopDir === 'prvouka-videa' ? '#f1f3f8' : catColors.bg}
          heroNode={heroLoopDir ? (
            // Smyčka záběrů ze skutečné aplikace (sešit, list s řešením, minihra, procvičování, matematická tabule).
            <video
              key={heroLoopDir}
              src={publicAssetUrl(`${heroLoopDir}/uvod-smycka.mp4`)}
              poster={publicAssetUrl(`${heroLoopDir}/uvod-smycka.jpg`)}
              // zpomaleně (Vítek 28. 11. 2026: „klidně hodně zpomal“), dokud nebudou smyčky přerenderované pomaleji
              onLoadedMetadata={(e) => { e.currentTarget.playbackRate = HERO_LOOP_RATE; }}
              onPlay={(e) => { e.currentTarget.playbackRate = HERO_LOOP_RATE; }}
              className="-m-6 w-[calc(100%+3rem)] max-w-none sm:-m-10 sm:w-[calc(100%+5rem)]"
              autoPlay
              muted
              loop
              playsInline
              preload="metadata"
              aria-label={`Ukázka aplikace Vividbooks – ${String(product.category || '')}`}
            />
          ) : undefined}
          tabs={subjectTabsForHero}
          showDolozka={false}
          onTry={() => navigate('/vyzkousejte')}
          onBuy={() => document.getElementById('souvisejici-tituly')?.scrollIntoView({ behavior: 'smooth', block: 'start' })}
          highlight={/zdarma od 15/i.test(String(product.price || '')) ? 'Zdarma od 15 ks sešitů' : undefined}
          tryLabel={'Vyzkoušet zdarma'}
          buyLabel={'Objednat sešity'}
          ctaNote={firstStageCopy.ctaNote || 'Aplikace je zdarma pro školy, které objednají aspoň 15 sešitů. Vyzkoušet ji můžete hned.'}
          afterFeatures={
            /matematika/i.test(String(product.category || ''))
              ? <SubjectAppShowcase subject="matematika-1" embedded />
              : <SubjectMiniApps category={product.category} embedded skipVideoFiles={coveredVideoFiles} />
          }
        />
      )}
      {firstStageCopy && <div id="souvisejici-tituly" className="scroll-mt-[88px]">{relatedSectionEl}</div>}

      {/* ── Digitální licence 2. st.: produktová prezentační stránka ── */}
      {isDigitalPresentation && (
        <DigitalLicensePresentation
          subjectLabel={String(product.category || '')}
          accessToggle={/^(Fyzika|Chemie|Přírodopis)$/.test(String(product.category || '').replace(/\s+\d+\.\s*stupe.*$/i, '').trim())}
          // Nadpis s předmětem (dřív jen „Digitální učebnice rozšířený přístup“ — nebylo poznat čeho).
          title={(() => {
            const base = String(product.category || '').replace(/\s+\d+\.\s*stupe.*$/i, '').trim();
            const gen: Record<string, string> = { Fyzika: 'fyziky', Chemie: 'chemie', 'Přírodopis': 'přírodopisu', Matematika: 'matematiky', 'Dějepis': 'dějepisu', 'Zeměpis': 'zeměpisu' };
            return gen[base] ? `Digitální učebnice ${gen[base]}` : (product.name?.replace(/^[^–—-]+[–—-]\s*/, '') || product.name);
          })()}
          description={(() => {
            // Zeměpis zatím nemá v knihovně lekce s animacemi — popis z katalogu je sliboval (Vítek 28. 11. 2026: mluvit o funkcích).
            // Dějepis: lekce s animacemi ani mapy tažení (zatím jen pro adminy) učitelé nemají — popis jen o tom, co je.
            if (/^Dějepis$/.test(String(product.category || '').trim())) {
              return 'Celý dějepis 2. stupně v aplikaci: učebnice a listy s řešením na tabuli, prameny a časová osa.';
            }
            if (/^Zeměpis$/.test(String(product.category || '').trim())) {
              return 'Celý zeměpis 2. stupně v aplikaci: listy s řešením na tabuli, učební text a Vivid Atlas s mapami a daty ze světa až do Česka.';
            }
            // Do hero jen úvod: první dvě věty popisu.
            const first = String(desc || '').split(/\n+/)[0];
            const sentences = first.match(/[^.!?]+[.!?]+/g);
            return sentences ? sentences.slice(0, 2).join('').trim() : first;
          })()}
          heroImage={product.image}
          // Animace z hero slidu homepage (Fyzikální simulace); ostatní předměty zatím obrázek.
          // Animace z hero slidu homepage (Fyzikální simulace).
          heroAnimation={/fyzik/i.test(String(product.category || '')) ? '/hero/simulace-hero.json' : undefined}
          heroBg={catColors.bg}
          heroNode={isHistoryGeoDigital && !heroLoopDir ? (
            <TabletMockup className="w-full max-w-[460px]">{digitalScreenContent(String(product.category || ''))}</TabletMockup>
          ) : heroLoopDir ? (
            // Smyčka záběrů ze skutečné aplikace (knihovna, lekce, aplikace předmětu…) — podklad videa = barva panelu předmětu.
            <video
              key={heroLoopDir}
              src={publicAssetUrl(`${heroLoopDir}/uvod-smycka.mp4`)}
              poster={publicAssetUrl(`${heroLoopDir}/uvod-smycka.jpg`)}
              // zpomaleně (Vítek 28. 11. 2026: „klidně hodně zpomal“), dokud nebudou smyčky přerenderované pomaleji
              onLoadedMetadata={(e) => { e.currentTarget.playbackRate = HERO_LOOP_RATE; }}
              onPlay={(e) => { e.currentTarget.playbackRate = HERO_LOOP_RATE; }}
              className="-m-6 w-[calc(100%+3rem)] max-w-none sm:-m-10 sm:w-[calc(100%+5rem)]"
              autoPlay
              muted
              loop
              playsInline
              preload="auto"
              aria-label={`Ukázka aplikace Vividbooks – ${String(product.category || "")}`}
            />
          ) : undefined}
          tabs={subjectTabsForHero.length > 0 ? subjectTabsForHero.map(digitalTabText) : (/^Zeměpis$/.test(String(product.category || '').trim()) ? ZEMEPIS_DIGITAL_TABS : subjectTabsForHero)}
          showRvp
          // Matematika 2. st.: doložka jen jako odznak v hlavičce, ne jako funkce v seznamu (Vítek 5. 12. 2026).
          showDolozka={showMsmtComplianceBadge || isMatematika2StupenCategory(product.category)}
          featureAside={{
            // Metodiky: videometodika a záznamy webinářů k předmětu místo prázdného panelu (Vítek 5. 12. 2026).
            metodiky: (
              <WorkbookMethodology
                subject={String(product.category || '')}
                chapters={[]}
                seriesName={product.name}
                secondStage={!/1\.\s*stupe|prvouk|vlastivěd|přírodověd|člověk a jeho|český jazyk|informatik/i.test(String(product.category || ''))}
                general
              />
            ),
          }}
          onTry={() => navigate('/vyzkousejte')}
          onBuy={scrollToBuy}
          onVideo={hasVideoPreview ? () => setVideoPreviewOpen(true) : undefined}
          featureVideos={isMatematika2StupenCategory(product.category)}
          afterFeatures={
            // Matematika: videa z hodiny + další aplikace (jako na stránce předmětu); ostatní předměty miniaplikace.
            isMatematika2StupenCategory(product.category)
              ? <SubjectAppShowcase subject="matematika-2" embedded skipVideoFiles={coveredVideoFiles} />
              : <SubjectMiniApps category={product.category} embedded skipVideoFiles={coveredVideoFiles} />
          }
        />
      )}

      {/* ── Hero section ── */}
      {!isAnyPresentation && (
      <div className="max-w-[1240px] mx-auto px-3 sm:px-4 lg:pl-3 lg:pr-6 pt-3 sm:pt-4 pb-0">
        <div className="grid grid-cols-1 lg:grid-cols-[1.12fr_1fr] gap-6 lg:gap-12 items-start">

          {/* LEFT — image panel (galerie náhledů je pod zaobleným blokem) */}
          <div className="flex flex-col gap-3 lg:sticky lg:top-[72px] self-start">
            <div
              className={`relative isolate flex max-sm:min-h-0 flex-col overflow-hidden rounded-[32px] ${
                isPosterMerchHero
                  ? 'min-h-0'
                  : 'sm:min-h-[min(300px,60vw)] lg:min-h-[clamp(480px,calc(100vh-96px),720px)]'
              }`}
            >
              <div
                className="absolute inset-0 rounded-[32px] transition-[background-color] duration-300 ease-out"
                style={{ background: heroPanelBackground }}
                aria-hidden
              />
              <button
                type="button"
                onClick={onBack}
                aria-label={'Zp\u011bt'}
                title={'Zp\u011bt'}
                className="absolute left-4 top-4 z-30 flex h-10 w-10 cursor-pointer items-center justify-center rounded-full bg-[#001161] text-white shadow-[0_4px_14px_rgba(0,17,97,0.25)] transition-transform hover:scale-105 hover:bg-[#000a3d] active:scale-95"
              >
                <ChevronLeft className="h-5 w-5" />
              </button>
              {/* RVP + doložka; u plakátů jen MŠMT jako překryv přes fotku */}
              {!isPosterMerchHero ? (
                <div className="relative z-20 flex flex-wrap items-center justify-start gap-2 pl-16 pr-4 pt-5 pb-1 shrink-0 sm:justify-center">
                  {/* Atlasy štítek RVP nemají (Vítek 3. 12. 2026). */}
                  {product.type !== 'merch' && !/atlas/i.test(String(product.name || '')) ? (
                    <ProductComplianceBadge variant="rvp" onClick={rvpTab && tabbedLayout ? () => showProductTab('rvp') : undefined}>{'Revidované RVP ZV'}</ProductComplianceBadge>
                  ) : null}
                  {showMsmtComplianceBadge ? (
                    <ProductComplianceBadge>{'Dolo\u017eka M\u0160MT'}</ProductComplianceBadge>
                  ) : null}
                </div>
              ) : showMsmtComplianceBadge ? (
                <div className="pointer-events-none absolute left-0 right-0 top-4 z-30 flex justify-center px-5">
                  <div className="pointer-events-auto shrink-0">
                    <ProductComplianceBadge>{'Dolo\u017eka M\u0160MT'}</ProductComplianceBadge>
                  </div>
                </div>
              ) : null}

              {/* Bobánek */}
              {!isPosterMerchHero && note && (() => {
                // „Dostupné v prosinci 2026“ jako kulatá nálepka (Vítek 30. 11. 2026); jiné poznámky zůstávají jako štítek.
                const av = note.match(/^\s*Dostupn[ée]\s+(v\S*\s+\S+)\s+(\d{4})\s*$/i);
                return av ? (
                  <div className="absolute top-[4.5rem] sm:top-24 left-5 z-20 transform -rotate-12">
                    <div className="flex h-[112px] w-[112px] flex-col items-center justify-center rounded-full bg-[#FF9900] text-center font-['Fenomen_Sans',sans-serif] font-bold uppercase leading-none text-white shadow-[0_6px_18px_rgba(255,153,0,0.45)] sm:h-[128px] sm:w-[128px]">
                      <span className="text-[11px] tracking-[0.12em] opacity-90 sm:text-[12px]">{'Dostupné'}</span>
                      <span className="mt-1.5 text-[15px] tracking-wide sm:text-[17px]">{av[1]}</span>
                      <span className="mt-1.5 text-[13px] tracking-[0.12em] opacity-90 sm:text-[14px]">{av[2]}</span>
                    </div>
                  </div>
                ) : (
                  <div className="absolute top-[4.5rem] sm:top-24 left-6 z-20 transform -rotate-12">
                    <div className="bg-[#FF9900] text-white px-5 py-2.5 rounded-xl font-['Fenomen_Sans',sans-serif] text-[14px] font-bold uppercase tracking-wider shadow-[0_6px_18px_rgba(255,153,0,0.45)] border-2 border-white/60">
                      {note}
                    </div>
                  </div>
                );
              })()}

              {/* Book image — plakáty: pevná výška + object-cover (bez pruhů); tlačítka pod fotkou */}
              <div
                className={`relative flex min-h-0 flex-col ${
                  isPosterMerchHero ? '' : 'flex-1'
                } ${isPosterMerchHero && showImagePanelActions ? 'gap-3 sm:gap-4' : ''}`}
              >
                {isPosterMerchHero ? (
                  <div className="relative w-full shrink-0 overflow-hidden px-0 pt-0 pb-0">
                    {note && (
                      <div className="absolute top-20 left-4 z-30 transform -rotate-12 sm:left-6">
                        <div className="bg-[#FF9900] text-white px-5 py-2.5 rounded-xl font-['Fenomen_Sans',sans-serif] text-[14px] font-bold uppercase tracking-wider shadow-[0_6px_18px_rgba(255,153,0,0.45)] border-2 border-white/60">
                          {note}
                        </div>
                      </div>
                    )}
                    <motion.div
                      initial={{ scale: 0.9, opacity: 0 }}
                      animate={{ scale: 1, opacity: 1 }}
                      transition={{ duration: 0.5, delay: 0.1 }}
                      className="relative z-10 w-full overflow-hidden"
                    >
                      {heroDisplaySrc ? (
                        <div className="relative aspect-square w-full min-h-0 overflow-hidden">
                          <ImageWithFallback
                            key={heroDisplaySrc}
                            src={heroDisplaySrc}
                            alt={product.name}
                            priority
                            className="absolute inset-0 z-10 block h-full w-full min-h-full min-w-full object-cover object-center"
                            onLoad={(e: React.SyntheticEvent<HTMLImageElement>) => {
                              const img = e.currentTarget;
                              setIsLandscape(img.naturalWidth >= img.naturalHeight);
                            }}
                          />
                        </div>
                      ) : (
                        <div
                          className="relative flex aspect-square w-full min-h-0 items-center justify-center overflow-hidden"
                          style={{ background: catColors.bg }}
                        >
                          <BookOpen className="h-16 w-16 text-[#001161]/20 sm:h-20 sm:w-20" />
                        </div>
                      )}
                    </motion.div>
                  </div>
                ) : (
                  <div
                    className={`flex w-full items-center justify-center px-5 pt-2 sm:px-10 sm:pt-3 lg:px-12 lg:pt-4 ${
                      showImagePanelActions
                        ? 'max-sm:pb-0 pb-3 sm:pb-4'
                        : 'pb-6 sm:pb-10 lg:pb-12'
                    } ${
                      isWorkbookHero
                        ? 'max-sm:min-h-0 max-sm:max-h-[min(72vw,288px)] max-sm:flex-none flex-1 sm:min-h-[min(28vw,120px)]'
                        : 'flex-1 max-sm:min-h-[min(48px,14vw)] sm:min-h-[min(28vw,120px)]'
                    }`}
                  >
                    <motion.div
                      initial={{ scale: 0.9, opacity: 0 }}
                      animate={{ scale: 1, opacity: 1 }}
                      transition={{ duration: 0.5, delay: 0.1 }}
                      className={`relative flex w-full items-center justify-center ${
                        isWorkbookHero ? 'max-sm:max-h-full' : 'max-h-full'
                      }`}
                    >
                      {heroDisplaySrc && isWorkbookHero ? (
                        <ProductBookCover
                          key={heroDisplaySrc}
                          src={heroDisplaySrc}
                          alt={product.name}
                          onOpen={hasFlipbook ? openFlipbook : undefined}
                          onOpenChange={setBookCoverHover}
                          imgClassName="w-auto max-w-[min(88vw,276px)] object-contain max-h-[min(58vw,232px)] sm:max-w-[min(331px,60vw)] sm:max-h-[242px] md:max-h-[270px] lg:max-h-[304px]"
                          onLoad={(e: React.SyntheticEvent<HTMLImageElement>) => {
                            const img = e.currentTarget;
                            setIsLandscape(img.naturalWidth >= img.naturalHeight);
                          }}
                        />
                      ) : heroDisplaySrc ? (
                        <ImageWithFallback
                          key={heroDisplaySrc}
                          src={heroDisplaySrc}
                          alt={product.name}
                          priority
                          className={
                            isWorkbookHero
                              ? 'relative z-10 w-auto max-w-[min(88vw,200px)] origin-center object-contain max-h-[min(42vw,168px)] sm:max-w-[min(240px,48vw)] sm:max-h-[176px] md:max-h-[196px] lg:max-h-[220px]'
                              : `relative z-10 w-auto max-h-full origin-center object-contain ${
                                  isLandscape
                                    ? isDigitalHero
                                      ? 'max-h-[143px] sm:max-h-[176px] lg:max-h-[220px]'
                                      : 'max-h-[20px] scale-[0.62] sm:max-h-[124px] sm:scale-100 lg:max-h-[156px]'
                                    : isDigitalHero
                                      ? 'max-h-[220px] sm:max-h-[286px] lg:max-h-[374px]'
                                      : 'max-h-[20px] scale-[0.64] sm:max-h-[168px] sm:scale-100 lg:max-h-[220px]'
                                }`
                          }
                          style={
                            isPhysicalProduct ? { filter: PRINT_BOOK_COVER_DROP_SHADOW } : undefined
                          }
                          onLoad={(e: React.SyntheticEvent<HTMLImageElement>) => {
                            const img = e.currentTarget;
                            setIsLandscape(img.naturalWidth >= img.naturalHeight);
                          }}
                        />
                      ) : (
                        <div
                          className={
                            isWorkbookHero
                              ? 'flex h-[min(40vw,156px)] w-[min(30vw,118px)] items-center justify-center rounded-2xl sm:h-[220px] sm:w-[160px] md:h-[280px] md:w-[200px]'
                              : 'flex h-[220px] w-[160px] items-center justify-center rounded-2xl sm:h-[280px] sm:w-[200px]'
                          }
                          style={{ background: catColors.bg }}
                        >
                          <BookOpen
                            className={
                              isWorkbookHero
                                ? 'h-12 w-12 text-[#001161]/20 sm:h-16 sm:w-16 md:h-20 md:w-20'
                                : 'h-16 w-16 text-[#001161]/20 sm:h-20 sm:w-20'
                            }
                          />
                        </div>
                      )}
                    </motion.div>
                  </div>
                )}

                {isDigitalHero && activeDigitalArgTitle ? (
                  <div className="relative z-20 px-5 pb-3 pt-1 text-center sm:px-8">
                    <h3 className="font-['Cooper_Light',serif] text-[#001161] text-[21px] leading-[1.12] sm:text-[25px]">
                      {formatTypography(activeDigitalArgTitle)}
                    </h3>
                  </div>
                ) : null}

                {showImagePanelActions && (
                  <div
                    className={`relative z-30 flex shrink-0 flex-wrap gap-2 px-5 pb-5 ${
                      isPosterMerchHero ? 'pt-0' : 'mt-auto pt-2 sm:pt-3'
                    }`}
                  >
                    {/* Ve variantě se záložkami je ukázka první záložkou — tlačítko pod obálkou by se opakovalo. */}
                    {hasFlipbook && !(tabbedLayout && !isHeyzine) && (
                      <button
                        type="button"
                        onClick={openFlipbook}
                        className={`${imagePanelActionBtnClass} ${
                          bookCoverHover
                            ? '!border-[#001161] !bg-[#001161] !text-white scale-[1.03] shadow-[0_8px_22px_rgba(0,17,97,0.3)]'
                            : ''
                        }`}
                      >
                        <BookOpen className="h-3.5 w-3.5 shrink-0" />
                        {'Prolistovat uk\u00e1zku'}
                      </button>
                    )}
                    {hasVideoPreview && (
                      <button
                        type="button"
                        onClick={() => setVideoPreviewOpen(true)}
                        className={imagePanelActionBtnClass}
                      >
                        <Play className="h-3.5 w-3.5 shrink-0" />
                        {'Uk\u00e1zka videa'}
                      </button>
                    )}
                    {hasResolvedAppLink && (
                      <a
                        href={appLinkHref}
                        target="_blank"
                        rel="noopener noreferrer"
                        className={`${imagePanelActionBtnClass} no-underline`}
                      >
                        <ExternalLink className="h-3.5 w-3.5 shrink-0" />
                        {'Otev\u0159\u00edt v aplikaci'}
                      </a>
                    )}
                  </div>
                )}
              </div>
            </div>

            {showHeroImageGallery && (
              <div
                className="relative z-20 w-full shrink-0 pt-1"
                aria-label="Fotogalerie produktu"
              >
                <div
                  className="flex w-full max-w-full flex-wrap justify-center gap-2.5 sm:gap-3 max-sm:justify-start max-sm:overflow-x-auto max-sm:flex-nowrap max-sm:pb-0.5"
                  role="list"
                >
                  {productHeroImages.map((url, i) => {
                    const selected = i === safeHeroImageIndex;
                    return (
                      <button
                        key={`${url}-${i}`}
                        type="button"
                        role="listitem"
                        onClick={() => {
                          setDigitalArgPickIdx(-1);
                          setHeroImageIndex(i);
                        }}
                        aria-label={`Zobrazit fotku ${i + 1} z ${productHeroImages.length}`}
                        aria-current={selected ? 'true' : undefined}
                        className={`shrink-0 overflow-hidden rounded-xl border-2 bg-white p-0 shadow-[0_2px_8px_rgba(0,17,97,0.12)] transition-all hover:brightness-[1.02] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#001161] ${
                          selected
                            ? 'border-[#001161] ring-2 ring-[#001161]/30'
                            : 'border-[#001161]/30 hover:border-[#001161]/55'
                        }`}
                      >
                        <img
                          src={url}
                          alt=""
                          className="h-16 w-16 object-cover sm:h-[4.5rem] sm:w-[4.5rem]"
                          loading="lazy"
                          decoding="async"
                        />
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {showDigitalSubjectArgumentStrip && subjectTabsForHero.length > 0 ? (
              <DigitalAccessSellingArgumentStrip
                tabs={subjectTabsForHero}
                selectedIndex={digitalArgPickIdx}
                onSelect={setDigitalArgPickIdx}
              />
            ) : null}

            {/* ISBN + rok — REMOVED */}
          </div>

          {/* RIGHT — product info */}
          <div className="flex flex-col pt-2 lg:pt-6">

            {/* Category + type label + odkazy na akční balíčky */}
            <div className="flex items-center gap-2 flex-wrap mb-4">
              <span
                className="inline-flex items-center px-4 py-1.5 rounded-[12px] bg-[#eef0f6] font-['Fenomen_Sans',sans-serif] text-[14px] font-bold uppercase tracking-[0.14em] text-[#001161]"
              >
                {/* Vlastivěda a přírodověda 4. ročníku jsou řada Člověk a jeho svět (Vítek 28. 11. 2026). */}
                {/^(Vlastivěda|Přírodověda)$/i.test(String(product.category || '').trim()) ? 'Člověk a jeho svět' : product.category}
              </span>
              {promotionCardBundlesForPdp.map((bundle) => {
                const label = String(bundle.productCardBadgeText || '').trim();
                if (!label) return null;
                /**
                 * Akce N+M (např. 10+1) se už na e-shopu neobjednává (bez stránky balíčku),
                 * proto label není proklik — jen informační štítek. Standardní balíčky mají
                 * dál vlastní stránku, takže zůstávají odkazem.
                 */
                if (bundleIsNxPlusOneSubject(bundle)) {
                  return (
                    <span
                      key={bundle.id}
                      className="inline-flex max-w-[min(100%,280px)] items-center truncate rounded-[8px] bg-[#ff2e43] px-2.5 py-1 font-['Fenomen_Sans',sans-serif] text-[10px] font-bold uppercase tracking-wide text-white shadow-md ring-1 ring-white/50"
                      title={bundle.title ? `Akce:\u00a0${bundle.title}` : 'Akce'}
                    >
                      {label}
                    </span>
                  );
                }
                return (
                  <Link
                    key={bundle.id}
                    to={productBundleDetailPath(bundle)}
                    className="inline-flex max-w-[min(100%,280px)] items-center truncate rounded-[8px] bg-[#ff2e43] px-2.5 py-1 font-['Fenomen_Sans',sans-serif] text-[10px] font-bold uppercase tracking-wide text-white shadow-md ring-1 ring-white/50 transition-transform hover:brightness-110 hover:ring-white/65 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#ff2e43] active:scale-[0.98]"
                    title={bundle.title ? `Akce:\u00a0${bundle.title}` : 'Detail akce'}
                  >
                    {label}
                  </Link>
                );
              })}
              {product.rocnik && (
                <span className="inline-block px-3 py-1 rounded-xl bg-[#f1f3f8] text-[#001161]/50 font-['Fenomen_Sans',sans-serif] text-[11px] font-bold uppercase tracking-[0.15em]">
                  {product.rocnik}{'.\u00a0ro\u010dn\u00edk'}
                </span>
              )}
            </div>

            {showPisankaHandednessSwitch && pisankaPair && (
              <div
                className="mb-4 inline-flex w-fit max-w-full rounded-xl border border-[#001161]/12 bg-[#f1f3f8] p-1"
                role="group"
                aria-label="Verze písanky pro praváky nebo leváky"
              >
                {(
                  [
                    { key: 'right' as const, label: 'Pro praváky', target: pisankaHandedness === 'right' ? product : pisankaPair },
                    { key: 'left' as const, label: 'Pro leváky', target: pisankaHandedness === 'left' ? product : pisankaPair },
                  ]
                ).map((opt) => {
                  const active = pisankaHandedness === opt.key;
                  return (
                    <button
                      key={opt.key}
                      type="button"
                      onClick={() => {
                        if (!active) navigate(productDetailPath(opt.target, products));
                      }}
                      aria-pressed={active}
                      className={`rounded-[10px] px-3.5 py-2 font-['Fenomen_Sans',sans-serif] text-[12px] font-bold uppercase tracking-[0.08em] transition-colors cursor-pointer ${
                        active
                          ? 'bg-white text-[#001161] shadow-[0_1px_3px_rgba(0,17,97,0.12)]'
                          : 'text-[#001161]/45 hover:text-[#001161]/75'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            )}

            {/* Title */}
            <h1 className="font-['Cooper_Light',serif] text-[#001161] text-[24px] md:text-[29px] leading-[1.08] mb-5">
              {formatTypography(detailTitle)}
            </h1>

            {/* Authors: karty s fotkou u známých autorů, jinak řádek autorů */}
            {authorsForProduct(product.autori, product.category).length > 0 ? (
              <SubjectAuthorCards
                authors={authorsForProduct(product.autori, product.category)}
                coauthors={coauthorsFor(product.category, product.autori ?? '')}
                size="sm"
                className="mb-7"
              />
            ) : specP.autori && <ProductAuthors autori={specP.autori} accent={catColors.accent} />}

            {/* Description */}
            {desc && <CollapsibleProductDescription text={desc} productId={product.id} />}


            {product.type === 'merch' && merchVariants.length > 0 && (
              <div className="mb-8">
                <label
                  htmlFor="merch-variant-select"
                  className="block font-['Fenomen_Sans',sans-serif] text-[11px] font-bold uppercase tracking-[0.12em] text-[#001161]/45 mb-2"
                >
                  {'Velikost / varianta'}
                </label>
                {merchVariants.length > 1 ? (
                  <select
                    id="merch-variant-select"
                    value={merchPickId || merchVariants[0]?.id || ''}
                    onChange={(e) => setMerchPickId(e.target.value)}
                    className="w-full max-w-md px-4 py-3 rounded-[14px] border border-[#001161]/15 bg-white font-['Fenomen_Sans',sans-serif] text-[14px] font-semibold text-[#001161] focus:outline-none focus:ring-2 focus:ring-[#5b4fd8]/30 cursor-pointer"
                  >
                    {merchVariants.map((v) => (
                      <option key={v.id} value={v.id}>
                        {`${v.label} — ${v.price}`}
                      </option>
                    ))}
                  </select>
                ) : (
                  <p className="font-['Fenomen_Sans',sans-serif] text-[14px] font-semibold text-[#001161]/80">
                    {merchVariants[0] ? `${merchVariants[0].label} — ${merchVariants[0].price}` : ''}
                  </p>
                )}
              </div>
            )}



            {/* Price block + sklad — u digitálu 2. st. je cena až pod bobánky */}
            {!(product.type === 'online' && isSecondStageDigitalCta) && (
            <div className="flex flex-wrap items-end gap-x-4 gap-y-2 mb-8 pb-8 border-b border-[#001161]/8">
              <div>
                <p className="font-['Fenomen_Sans',sans-serif] text-[11px] uppercase tracking-[0.15em] text-[#001161]/40 mb-1">{'Cena'}</p>
                <p className="font-['Cooper_Light',serif] text-[#001161] text-[40px] leading-none">
                  {product.type === 'online'
                    ? (billingCycle === 'monthly'
                        ? (product.priceMonthly || price)
                        : (product.priceYearly || price))
                    : priceLabel}
                </p>
              </div>
              {isPhysicalProduct && (
                <p className="font-['Fenomen_Sans',sans-serif] text-[12px] text-[#001161]/40 pb-1">{'v\u010d. DPH'}</p>
              )}
              {product.type !== 'online' && product.type !== 'license' && (
                <>
                  {showsOnOrderByAvailability ? (
                    <div
                      className="inline-flex items-center rounded-[8px] border border-[#001161]/18 bg-white/95 px-3 py-1.5 text-[12px] font-semibold font-['Fenomen_Sans',sans-serif] text-[#001161] shadow-sm pb-1"
                      title="Dodání po objednávce"
                    >
                      {'Na objedn\u00e1vku'}
                    </div>
                  ) : stockLoading ? (
                    <p className="font-['Fenomen_Sans',sans-serif] text-[12px] text-[#001161]/45 pb-1 max-w-[200px]">
                      {'Ověřujeme skladovost…'}
                    </p>
                  ) : stockItem?.stockStatus ? (
                    stockItem.stockStatus.code === 'in_stock' ? (
                      <p className="inline-flex items-center gap-1.5 font-['Fenomen_Sans',sans-serif] text-[13px] font-medium text-emerald-700 pb-1">
                        <Truck className="h-4 w-4 shrink-0" aria-hidden />
                        {'Skladem \u2013 pos\u00edl\u00e1me do dvou pracovn\u00edch dn\u016f'}
                      </p>
                    ) : (
                      <div className={`inline-flex items-center rounded-[8px] border px-3 py-1.5 text-[12px] font-semibold font-['Fenomen_Sans',sans-serif] ${stockBadgeClass(stockItem.stockStatus.code)}`}>
                        {stockItem.stockStatus.label}
                      </div>
                    )
                  ) : null}
                </>
              )}
            </div>
            )}

            {/* CTA buttons — only for non-digital products */}
            {product.type !== 'online' && (
            <div ref={mainCtaRef} className="flex flex-col gap-2 mb-10">
              <div className="flex gap-2">
                {effectiveCartVariantId && (() => {
                  const note = getNote(product);
                  // Přesné názvy měsíců + "dostupn" — zabrání omylnému shodě (list→listy, led→sledovat, dost→dostanete…)
                  const isAvailabilityNote = /\b(leden|únor|b[rř]ezen|duben|kv[eě]ten|[cč]ervenec|[cč]erven|srpen|z[aá][rř][ií]|[rř][ií]jen|listopad|prosinec|dostupn)/i.test(note);
                  return !isAvailabilityNote;
                })() && (
                  <button
                    onClick={handleAddToNewCart}
                    className="flex items-center justify-center gap-2 flex-1 py-[16.5px] px-4 bg-[#5b4fd8] hover:bg-[#4c40c7] text-white rounded-[14px] font-['Fenomen_Sans',sans-serif] text-[14px] font-bold transition-all hover:scale-[1.02] active:scale-[0.98] cursor-pointer shadow-[0_4px_14px_rgba(91,79,216,0.35)]"
                  >
                    <ShoppingCart className="w-4 h-4 shrink-0" />
                    {'Přidat do košíku'}
                  </button>
                )}

                {/* Primary action */}
                {isDistributorMode && isPhysicalProduct ? (
                  <button
                    className="flex items-center justify-center gap-2 flex-1 py-3 px-4 bg-[#001161] hover:bg-[#000a3d] text-white rounded-[14px] font-['Fenomen_Sans',sans-serif] text-[14px] font-bold transition-all hover:scale-[1.02] active:scale-[0.98] cursor-pointer"
                  >
                    <Download className="w-4 h-4 shrink-0" />
                    {'St\u00e1hnout podklady'}
                  </button>
                ) : null}

                {/* Secondary — u tištěných sešitů s košíkem jen „Přidat do košíku“ (škola / jednotlivec se volí v pokladně) */}
                {onOrder && !(isWorkbookHero && effectiveCartVariantId && !/\b(leden|únor|b[rř]ezen|duben|kv[eě]ten|[cč]ervenec|[cč]erven|srpen|z[aá][rř][ií]|[rř][ií]jen|listopad|prosinec|dostupn)/i.test(getNote(product))) && (
                  <button
                    onClick={() =>
                      onOrder(
                        product.type === 'merch' && selectedMerchVariant
                          ? {
                              shoptetSku: resolveProductStockSku(product, selectedMerchVariant) || selectedMerchVariant.shoptetId,
                              unitPriceHaler: getMerchVariantUnitPriceInHaler(selectedMerchVariant),
                              productDisplayName: `${product.name} – ${selectedMerchVariant.label}`,
                              variantLabel: selectedMerchVariant.label,
                            }
                          : undefined,
                      )
                    }
                    className="flex items-center justify-center gap-1.5 flex-1 py-3 px-3 rounded-[14px] font-['Fenomen_Sans',sans-serif] text-[12px] font-semibold text-white bg-[#3d3d3d] hover:bg-[#555] transition-all cursor-pointer border border-[#3d3d3d] text-center leading-snug"
                  >
                    {'P\u0159idat do objedn\u00e1vky pro \u0161kolu'}
                  </button>
                )}
              </div>

              {/* Bundle button — přidat včetně ostatních dílů */}
              {siblingDils.length > 0 && effectiveCartVariantId && (() => {
                const note = getNote(product);
                const isAvailabilityNote = /\b(leden|únor|b[rř]ezen|duben|kv[eě]ten|[cč]ervenec|[cč]erven|srpen|z[aá][rř][ií]|[rř][íi]jen|listopad|prosinec|dostupn)/i.test(note);
                if (isAvailabilityNote) return null;

                // Sestavit popis: "včetně 2. dílu" nebo "včetně 1. a 2. dílu"
                const sibLabels = siblingDils.map((s: any) => {
                  const m = (s.name || '').match(/(\d+)\.\s*d[ií]l/i);
                  return m ? `${m[1]}.\u00a0d\u00edlu` : s.name;
                });
                const sibText = sibLabels.length === 1
                  ? sibLabels[0]
                  : sibLabels.slice(0, -1).join(', ') + '\u00a0a\u00a0' + sibLabels[sibLabels.length - 1];

                const totalPrice = [product, ...siblingDils]
                  .reduce((acc: number, p: any) => acc + Math.round(getProductUnitPriceInHaler(p) / 100), 0);

                return (
                  <div className="grid grid-cols-1 gap-2">
                    <button
                      onClick={handleAddBundleToNewCart}
                      disabled={internalBundleAdding}
                      className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-[12px] border-2 border-dashed border-[#5b4fd8]/30 bg-[#f5f3ff] hover:bg-[#ede9fe] hover:border-[#5b4fd8]/50 text-[#5b4fd8] font-['Fenomen_Sans',sans-serif] text-[13px] font-semibold transition-all cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed group"
                    >
                      {internalBundleAdded ? (
                        <>
                          <CheckCircle2 className="w-4 h-4 shrink-0 text-[#5b4fd8]" />
                          {'Přidáno do nového košíku!'}
                        </>
                      ) : internalBundleAdding ? (
                        <>
                          <div className="w-3.5 h-3.5 border-2 border-[#5b4fd8]/40 border-t-[#5b4fd8] rounded-full animate-spin shrink-0" />
                          {'Přidávám…'}
                        </>
                      ) : (
                        <>
                          <ShoppingCart className="w-3.5 h-3.5 shrink-0 group-hover:scale-110 transition-transform" />
                          {'Přidat včetně ' + sibText}
                          {totalPrice > 0 && (
                            <span className="ml-1 px-2 py-0.5 rounded-lg bg-[#5b4fd8]/10 text-[#5b4fd8] text-[11px] font-bold">
                              {totalPrice + ' Kč'}
                            </span>
                          )}
                        </>
                      )}
                    </button>
                  </div>
                );
              })()}
            </div>
            )}

            {/* Interaktivní matematika v ceně sešitů — pod tlačítky nákupu */}
            {isMathCategory && product.type === 'workbook' && !isDistributorMode && (
              <div className="-mt-4 mb-10">
                <MathInteractiveIncluded
                  coverSrc={heroDisplaySrc || undefined}
                  illustration={subjectAnimationFor(product.category, { secondStage: isMatematika2StupenCategory(product.category) })}
                  secondStage={isMatematika2StupenCategory(product.category)}
                  subjectSlug={subjectToSlug(product.category)}
                  digitalHref={digitalProductHref}
                  onShowApp={tabbedLayout ? () => showProductTab('digital') : undefined}
                />
              </div>
            )}

            {/* Ostatní předměty: základní digitální přístup k sešitům od 15 ks — pod tlačítky nákupu */}
            {!isMathCategory && showFreeDigitalFrom15Badge && !isDistributorMode && (
              <div className="-mt-4 mb-10">
                <FreeDigitalIncluded
                  coverSrc={heroDisplaySrc || undefined}
                  illustration={subjectAnimationFor(product.category)}
                  title={'Od 15\u00a0ks se\u0161it\u016f m\u00e1te z\u00e1kladn\u00ed digit\u00e1ln\u00ed p\u0159\u00edstup zdarma'}
                  features={['U\u010debn\u00ed text', 'Pracovn\u00ed listy', 'Metodiky', 'Miniaplikace']}
                  digitalHref={digitalProductHref}
                  // Odkaz ukáže to, co škola k sešitům dostane: přepínač rovnou na Základní (Eva 1. 12. 2026).
                  onShowApp={tabbedLayout ? () => { setAccessLevel('zakladni'); showProductTab('digital'); } : undefined}
                />
              </div>
            )}

            {/* Štítek Nové RVP — pod blokem s licencí, vede do záložky „Nové RVP“ (Vítek 30. 11. 2026) */}
            {rvpTab && tabbedLayout && !isDistributorMode && (
              <button
                type="button"
                onClick={() => showProductTab('rvp')}
                className="-mt-6 mb-10 flex w-full cursor-pointer items-center gap-4 rounded-[20px] bg-[#FFE3E0] px-4 py-4 text-left transition-colors hover:bg-[#FFD6D2]"
              >
                {/* Sloupec ikony stejně široký jako dlaždice licence nad tím (120 px), ať texty tří karet začínají ve stejné svislici */}
                <span className="flex shrink-0 justify-center xl:w-[120px]">
                  <span className="flex h-12 w-12 items-center justify-center rounded-full bg-white shadow-[0_4px_12px_-4px_rgba(255,59,48,0.45)] xl:h-16 xl:w-16">
                    <Award className="h-6 w-6 text-[#ff3b30] xl:h-8 xl:w-8" aria-hidden />
                  </span>
                </span>
                <span className="flex-1 font-['Fenomen_Sans',sans-serif] text-[15px] leading-snug text-[#001161]">
                  <b>{`${rvpProductKind(product.name).badge} podle nové revize RVP\u00a0ZV`}</b>
                  <span className="block text-[13px] text-[#001161]/65">{`Co to znamená a\u00a0hotové ŠVP pro ${rvpTab.grade}. ročník`}</span>
                </span>
                <ChevronRight className="h-4 w-4 shrink-0 text-[#001161]/40" aria-hidden />
              </button>
            )}

            {/* Pilotujte s námi — jen u nových, ještě nevydaných titulů (Vítek 30. 11. 2026). Stránka akce je zatím neveřejná. */}
            {pilotSeries && tabbedLayout && !isDistributorMode && (
              isHistGeoWorkbook ? (
                <button type="button" onClick={() => document.getElementById('pilotaz')?.scrollIntoView({ behavior: 'smooth', block: 'start' })} className="-mt-6 mb-10 flex w-full items-center gap-4 rounded-[20px] bg-[#EFEAFF] px-4 py-4 text-left no-underline transition-colors hover:bg-[#E4DCFF] cursor-pointer">
                {/* Ilustrace od Vítka (30. 11. 2026): pilot na papírovém letadle */}
                <span className="flex shrink-0 justify-center xl:w-[120px]">
                  <img src={imgPilotLetadlo} alt="" className="h-[74px] w-20 xl:h-[96px] xl:w-[104px]" aria-hidden />
                </span>
                <span className="flex-1 font-['Fenomen_Sans',sans-serif] text-[15px] leading-snug text-[#001161]">
                  <b>{'Pilotujte s\u00a0námi nové tituly!'}</b>
                  <span className="block text-[13px] text-[#001161]/65">{'Získejte přístup zdarma, my chceme vaši zpětnou vazbu'}</span>
                </span>
                <ChevronRight className="h-4 w-4 shrink-0 text-[#001161]/40" aria-hidden />
                </button>
              ) : (
                <button type="button" onClick={() => showProductTab('pilot')} className="-mt-6 mb-10 flex w-full items-center gap-4 rounded-[20px] bg-[#EFEAFF] px-4 py-4 text-left no-underline transition-colors hover:bg-[#E4DCFF] cursor-pointer">
                {/* Ilustrace od Vítka (30. 11. 2026): pilot na papírovém letadle */}
                <span className="flex shrink-0 justify-center xl:w-[120px]">
                  <img src={imgPilotLetadlo} alt="" className="h-[74px] w-20 xl:h-[96px] xl:w-[104px]" aria-hidden />
                </span>
                <span className="flex-1 font-['Fenomen_Sans',sans-serif] text-[15px] leading-snug text-[#001161]">
                  <b>{'Pilotujte s\u00a0námi nové tituly!'}</b>
                  <span className="block text-[13px] text-[#001161]/65">{'Získejte přístup zdarma, my chceme vaši zpětnou vazbu'}</span>
                </span>
                <ChevronRight className="h-4 w-4 shrink-0 text-[#001161]/40" aria-hidden />
                </button>
              )
            )}

            {/* ── Nákup digitální licence: u prezentační stránky (2. st.) až dole v sekci #koupit ── */}
            {!isDigitalPresentation && digitalPurchaseBlock}

            {!tabbedLayout && specsBlock}

            {!tabbedLayout && obsahBlock}

            {!tabbedLayout && metodikaBlock}

          </div>
        </div>
      </div>
      )}

      {tabsSection}
      {tabbedLayout && buyBelowOverview}

      {/* ── Telefon: přichycená lišta s cenou a košíkem, když hlavní tlačítka odjedou nahoru ── */}
      {typeof document !== 'undefined' && isWorkbookHero && effectiveCartVariantId && !/\b(leden|únor|b[rř]ezen|duben|kv[eě]ten|[cč]ervenec|[cč]erven|srpen|z[aá][rř][ií]|[rř][ií]jen|listopad|prosinec|dostupn)/i.test(note) &&
        createPortal(
        <div
          className={`md:hidden fixed inset-x-0 bottom-0 z-40 border-t border-[#001161]/10 bg-white/95 px-4 pt-3 pb-[max(12px,env(safe-area-inset-bottom))] backdrop-blur transition-transform duration-300 ${
            mainCtaOutOfView ? 'translate-y-0' : 'translate-y-full'
          }`}
          aria-hidden={!mainCtaOutOfView}
        >
          <div className="flex items-center gap-3">
            <div className="min-w-0 flex-1">
              <p className="truncate font-['Fenomen_Sans',sans-serif] text-[12px] text-[#001161]/55">{product.name}</p>
              <p className="font-['Cooper_Light',serif] text-[22px] leading-none text-[#001161]">{priceLabel}</p>
            </div>
            <button
              type="button"
              onClick={handleAddToNewCart}
              tabIndex={mainCtaOutOfView ? 0 : -1}
              className="flex shrink-0 items-center justify-center gap-2 rounded-[14px] bg-[#5b4fd8] px-5 py-3 font-['Fenomen_Sans',sans-serif] text-[14px] font-bold text-white shadow-[0_4px_14px_rgba(91,79,216,0.35)] active:scale-[0.98]"
            >
              <ShoppingCart className="h-4 w-4 shrink-0" />
              {'Do ko\u0161\u00edku'}
            </button>
          </div>
        </div>,
          document.body,
        )}

      {!tabbedLayout && flipbookBlock}
      {!tabbedLayout && hasFlipbook && !isHeyzine && buyBelowOverview}

      {/* ── Stejné učivo v jiných podobách (sešit, Krok za krokem, Moje …, digitál) — nad citacemi ── */}
      {!isDistributorMode && (
        <ProductFormats product={product} products={products} onSelect={(p) => onProductSelect?.(p)} />
      )}

      {/* ── Reference učitelů ── */}
      {!tabbedLayout && teacherReferences && <ProductTeacherReferences lead={teacherReferences.lead} items={teacherReferences.items} />}

      {/* ── Video pod listováním (např. písanky: nové písmo Vividbooks Script) ── */}
      {String(product.belowPreviewVideoUrl || '').trim() && (
        <ProductInlineVideo
          src={String(product.belowPreviewVideoUrl).trim()}
          poster={String(product.belowPreviewVideoPoster || '').trim() || undefined}
          title={String(product.belowPreviewVideoTitle || '').trim() || undefined}
        />
      )}

      {!tabbedLayout && showcaseBlock}

      {/* ── Related products ── (u prezentace digitální licence až za nákupem) */}
      {!isAnyPresentation && relatedSectionEl}

      {!tabbedLayout && ekosystemBlock}

      {/* ── Digitální přístup porovnání ── */}
      {COMPARISON_SUBJECTS.includes((product.category || '').replace(/\s+\d+\.\s*stupe.*$/i, '').trim()) && (() => {
        const baseSubject = (product.category || '').replace(/\s+\d+\.\s*stupe.*$/i, '').trim();
        const subjectWorkbooks = products
          .filter(p => (p.category || '').replace(/\s+\d+\.\s*stupe.*$/i, '').trim() === baseSubject && p.type === 'workbook' && p.image && !p.hideFromCatalog && p.handedness !== 'left')
          .slice(0, 4);
        return (
          <div className="pt-10 pb-0 px-6 md:px-12 bg-[#fafbfe]">
            <div className="max-w-[1200px] mx-auto">
              {['Fyzika', 'Chemie', 'Přírodopis'].includes(baseSubject) ? (
                // Blok „Dva typy digitálního přístupu“ pryč (Vítek 29. 11. 2026) — přepínač tlačítky je nahoře u funkcí.
                null
              ) : (
                <DigitalAccessComparison
                  subject={baseSubject}
                  workbooks={subjectWorkbooks}
                  onOrder={onOrder}
                  compact={true}
                />
              )}
            </div>
          </div>
        );
      })()}

      {/* ── CTA tlačítka (pro Fyziku, Chemii, Přírodopis) ── */}
      {(() => {
        const baseSubject = (product.category || '').replace(/[\s\-]+\d+\.?\s*stupe.*$/i, '').trim();
        const isAllowedSubject2 = isMath || ['Fyzika', 'Chemie', 'Přírodopis', 'Prvouka'].includes(baseSubject);
        // Pás „Více o předmětu / Vyzkoušet zdarma“ pod dalšími tituly zrušen (Vítek 29. 11. 2026).
        if (true || !isAllowedSubject2 || isAnyPresentation) return null;
        const subjectSlug = subjectToSlug(product.category);
        return (
          <div className="bg-[#fafbfe] px-6 md:px-12 py-12">
            <div className="max-w-[1200px] mx-auto flex justify-center flex-wrap gap-4">
              <button
                onClick={() => navigate(`/predmet/${subjectSlug}`)}
                className="px-10 py-3.5 text-[16px] font-bold border-2 border-[#001161] text-[#001161] hover:bg-[#001161] hover:text-white transition-all cursor-pointer"
                style={{ fontFamily: "'Fenomen Sans', sans-serif", borderRadius: '14px' }}
              >
                Více o předmětu
              </button>
              <button
                onClick={() => navigate('/vyzkousejte')}
                className="px-10 py-3.5 text-[16px] font-bold text-white hover:opacity-90 transition-all cursor-pointer"
                style={{ fontFamily: "'Fenomen Sans', sans-serif", background: '#7C3AED', borderRadius: '14px' }}
              >
                Vyzkoušet zdarma
              </button>
            </div>
          </div>
        );
      })()}

      {/* ── Koupit: nákup digitální licence až na konci prezentace ── */}
      {isDigitalPresentation && (
        <section id="koupit" className="max-w-[1240px] mx-auto px-3 sm:px-4 lg:pl-3 lg:pr-6 mt-6 lg:mt-12 mb-16 scroll-mt-[88px]">
          <div className="grid gap-6 rounded-[32px] bg-[#001161] p-5 sm:p-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)] lg:gap-10">
            <div className="flex flex-col justify-center text-white">
              <p className="mb-3 font-['Fenomen_Sans',sans-serif] text-[11px] font-bold uppercase tracking-[0.15em] text-white/50">
                {'Cen\u00edk a objedn\u00e1vka'}
              </p>
              <h2 className="mb-3 font-['Cooper_Light',serif] text-[30px] leading-tight md:text-[36px]">
                {product.name}
              </h2>
              <p className="mb-5 font-['Fenomen_Sans',sans-serif] text-[15px] leading-relaxed text-white/75">
                {'Vyberte, jestli nakupujete pro \u0161kolu, nebo jako rodi\u010d. \u0160kol\u00e1m p\u0159iprav\u00edme nab\u00eddku na m\u00edru podle po\u010dtu \u017e\u00e1k\u016f.'}
              </p>
              <button
                type="button"
                onClick={() => navigate('/vyzkousejte')}
                className="self-start cursor-pointer font-['Fenomen_Sans',sans-serif] text-[14px] font-bold text-white underline underline-offset-4 hover:text-white/80"
              >
                {'Nejd\u0159\u00edv to chci vyzkou\u0161et zdarma \u2192'}
              </button>
            </div>
            <div className="rounded-[24px] bg-white p-5 sm:p-6">
              {digitalPurchaseBlock}
            </div>
          </div>
        </section>
      )}

      {isDigitalPresentation && relatedSectionEl}

      {/* ── Flipbook modal — rendered via portal to escape transform contexts ── */}
      {createPortal(
        <AnimatePresence>
          {flipbookOpen && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="fixed inset-0 z-[9999] flex items-center justify-center p-4 sm:p-8"
              onClick={() => setFlipbookOpen(false)}
            >
              {/* Backdrop */}
              <div className="absolute inset-0 bg-black/75 backdrop-blur-sm" />

              {/* Lightbox container */}
              <motion.div
                initial={{ opacity: 0, scale: 0.94, y: 16 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.94, y: 16 }}
                transition={{ duration: 0.25, ease: [0.32, 0.72, 0, 1] }}
                className="relative z-10 flex flex-col bg-white rounded-[24px] overflow-hidden shadow-2xl w-full max-w-5xl"
                style={{ height: 'min(82vh, 780px)' }}
                onClick={(e) => e.stopPropagation()}
              >
                {/* Header */}
                <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100 bg-white shrink-0">
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-xl bg-[#001161]/5 flex items-center justify-center">
                      <BookOpen className="w-4 h-4 text-[#001161]" />
                    </div>
                    <div>
                      <p className="text-[14px] font-bold text-[#001161] font-['Fenomen_Sans',sans-serif] leading-tight">{product.name}</p>
                      <p className="text-[11px] text-gray-400">{'Uk\u00e1zka publikace'}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <a
                      href={flipbookUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center gap-1.5 px-3 py-1.5 text-[12px] text-gray-500 hover:text-[#001161] hover:bg-gray-50 rounded-lg transition-colors font-medium"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      {'Otev\u0159\u00edt v okn\u011b'}
                    </a>
                    <button
                      onClick={() => setFlipbookOpen(false)}
                      className="w-8 h-8 flex items-center justify-center rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-500 hover:text-gray-800 transition-all cursor-pointer"
                    >
                      <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                      </svg>
                    </button>
                  </div>
                </div>

                {/* iframe */}
                <div className="flex-1 overflow-hidden bg-gray-50">
                  <iframe
                    src={flipbookFrameUrl}
                    className="w-full h-full border-none"
                    title="Flipbook"
                    allow="fullscreen; clipboard-read; clipboard-write; gyroscope; encrypted-media; picture-in-picture"
                  />
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>,
        document.body
      )}

      {typeof document !== 'undefined' &&
        createPortal(
        <AnimatePresence>
          {videoPreviewOpen && videoPreviewParsed && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="fixed inset-0 z-[9999] flex items-center justify-center p-4 sm:p-8"
              onClick={() => setVideoPreviewOpen(false)}
            >
              <div className="absolute inset-0 bg-black/75 backdrop-blur-sm" />
              <motion.div
                initial={{ opacity: 0, scale: 0.94, y: 16 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.94, y: 16 }}
                transition={{ duration: 0.25, ease: [0.32, 0.72, 0, 1] }}
                className="relative z-10 flex w-full max-w-[min(100%,960px)] flex-col overflow-hidden rounded-[24px] bg-white shadow-2xl"
                onClick={(e) => e.stopPropagation()}
              >
                <div className="flex shrink-0 items-center justify-between gap-3 border-b border-gray-100 bg-white px-5 py-4">
                  <div className="flex min-w-0 items-center gap-3">
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#001161]/5">
                      <Play className="h-4 w-4 text-[#001161]" />
                    </div>
                    <div className="min-w-0">
                      <p className="truncate font-['Fenomen_Sans',sans-serif] text-[14px] font-bold leading-tight text-[#001161]">
                        {product.name}
                      </p>
                      <p className="text-[11px] text-gray-400">{'Uk\u00e1zka videa'}</p>
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <a
                      href={previewVideoRaw}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-[12px] font-medium text-gray-500 transition-colors hover:bg-gray-50 hover:text-[#001161]"
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                      {'Otev\u0159\u00edt v okn\u011b'}
                    </a>
                    <button
                      type="button"
                      onClick={() => setVideoPreviewOpen(false)}
                      className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-xl bg-gray-100 text-gray-500 transition-all hover:bg-gray-200 hover:text-gray-800"
                      aria-label="Zavřít"
                    >
                      <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                      </svg>
                    </button>
                  </div>
                </div>
                <div className="bg-black">
                  {videoPreviewParsed.mode === 'file' ? (
                    <video
                      src={videoPreviewParsed.src}
                      className="max-h-[min(78vh,720px)] w-full"
                      controls
                      playsInline
                      autoPlay
                    >
                      {'V\u00e1\u0161 prohl\u00ed\u017ee\u010d nep\u0159ehr\u00e1v\u00e1 video v tomto form\u00e1tu.'}
                    </video>
                  ) : (
                    <div
                      className={`relative w-full bg-black ${
                        videoPreviewParsed.mode === 'iframe' ? 'min-h-[min(50vh,420px)]' : 'aspect-video'
                      }`}
                    >
                      <iframe
                        src={
                          videoPreviewParsed.mode === 'youtube' || videoPreviewParsed.mode === 'vimeo'
                            ? videoPreviewParsed.embedUrl
                            : videoPreviewParsed.src
                        }
                        className="absolute inset-0 h-full w-full border-0"
                        title={'Uk\u00e1zka videa'}
                        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                        allowFullScreen
                      />
                    </div>
                  )}
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>,
        document.body
        )}

      {typeof document !== 'undefined' &&
        createPortal(
          <AnimatePresence>
            {mathSeriesDiffVideoOpen && (
              <motion.div
                key="pdp-math-diff-yt"
                role="dialog"
                aria-modal="true"
                aria-label="Video: rozdíl mezi řadami"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.2 }}
                className="fixed inset-0 z-[10000] flex items-center justify-center p-4 sm:p-8"
                onClick={() => setMathSeriesDiffVideoOpen(false)}
              >
                <div className="absolute inset-0 bg-black/75 backdrop-blur-sm" />
                <motion.div
                  initial={{ opacity: 0, scale: 0.94, y: 16 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.94, y: 16 }}
                  transition={{ duration: 0.25, ease: [0.32, 0.72, 0, 1] }}
                  className="relative z-10 w-full max-w-[min(100%,960px)] rounded-2xl overflow-hidden bg-[#0a0a0a] shadow-2xl"
                  onClick={(e) => e.stopPropagation()}
                >
                  <div className="flex items-center justify-between gap-3 px-4 py-3 bg-[#001161] text-white">
                    <span className="text-[13px] sm:text-[14px] font-semibold font-['Fenomen_Sans',sans-serif]">
                      {'Rozd\u00edl: Pro v\u0161echny vs. Krok za krokem'}
                    </span>
                    <button
                      type="button"
                      onClick={() => setMathSeriesDiffVideoOpen(false)}
                      className="shrink-0 w-9 h-9 flex items-center justify-center rounded-xl bg-white/10 hover:bg-white/20 text-white transition-colors cursor-pointer"
                      aria-label="Zavřít"
                    >
                      <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                      </svg>
                    </button>
                  </div>
                  <div className="relative w-full aspect-video bg-black">
                    <iframe
                      src={`https://www.youtube.com/embed/${MATH_SERIES_DIFF_YOUTUBE_ID}?rel=0&modestbranding=1&autoplay=1`}
                      className="absolute inset-0 w-full h-full border-0"
                      title="Rozdíl mezi Pro všechny a Krok za krokem"
                      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                      allowFullScreen
                    />
                  </div>
                </motion.div>
              </motion.div>
            )}
          </AnimatePresence>,
          document.body
        )}
    </motion.div>
  );
}