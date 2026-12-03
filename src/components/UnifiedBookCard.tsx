import React from 'react';
import { TabletMockup } from './DeviceMockups';
import { digitalScreenContent } from './SeriesCards';
import { motion } from 'motion/react';
import { BookOpen } from 'lucide-react';
import { ImageWithFallback } from './figma/ImageWithFallback';
import { PRINT_BOOK_COVER_DROP_SHADOW } from '../utils/printBookCoverShadow';
import { useProducts } from '../contexts/ProductsContext';

/* ─── helpers ───────────────────────────────────────────── */
const formatTypography = (text: string) => {
  if (!text) return '';
  return text
    .replace(/(\b[vszkuoia])\s+/gi, '$1\u00A0')
    .replace(/(\d+\.?)\s+/g, '$1\u00A0');
};

const formatPrice = (book: any): string => {
  const raw = book.price?.toString() ?? '';
  if (!raw) return '';
  // Zástupná cena z adminu („[CENA]“, „TODO“) se zákazníkovi nikdy neukáže.
  if (/\[|\]|todo|doplnit/i.test(raw)) return '';
  // Odstraníme trailing ",-" nebo ",–" (i s mezerou) ať je kdekoliv
  const p = raw.replace(/,[\u2013\-]\s*$/, '').replace(/,\s*$/, '').trim();
  if (p.includes('Cena') || isNaN(parseInt(p))) return p;
  if (p.includes('K\u010d')) return p;
  return `${p.replace(/[,\s\.].*$/, '').trim()}\u00a0K\u010d`;
};

const getNote = (book: any): string =>
  book.note || book.poznamka || book.metadata?.poznamka || book.metadata?.note || '';

// Seřazeno od nejdelšího — aby "Anglický jazyk" byl nalezen dříve než "Anglický"
const KNOWN_SUBJECTS = [
  'Anglick\u00fd jazyk',
  '\u010cesk\u00fd jazyk',
  'P\u0159\u00edrodopis',
  'Matematika',
  'Fyzika',
  'Chemie',
  'Prvouka',
];

const extractSubject = (name: string): { subject: string | null; rest: string } => {
  for (const s of KNOWN_SUBJECTS) {
    if (name.startsWith(s)) {
      const rest = name.slice(s.length).replace(/^\s*[\u2013\-]\s*/, '').trim();
      return { subject: s, rest: rest || name };
    }
  }
  return { subject: null, rest: name };
};

const CATEGORY_COLORS: Record<string, string> = {
  'Matematika': '#5533DD',
  'Anglick\u00fd jazyk': '#FF4500',
  'Fyzika': '#0099BB',
  'Chemie': '#E08800',
  'P\u0159\u00edrodopis': '#1A9E40',
  '\u010cesk\u00fd jazyk': '#CC1F30',
  'Prvouka': '#9933CC',
};

const CATEGORY_BG: Record<string, string> = {
  'Matematika': '#EEEAFF',
  'Anglick\u00fd jazyk': '#FFF2EC',
  'Fyzika': '#E2F8FF',
  'Chemie': '#FFF8E0',
  'P\u0159\u00edrodopis': '#E8F9EE',
  '\u010cesk\u00fd jazyk': '#FEF1F1',
  'Prvouka': '#F5E8FF',
};

export interface UnifiedBookCardProps {
  book: any;
  onClick?: () => void;
  /** 'catalog' = grid item (width from parent), 'related' = fixed 207px wide */
  variant?: 'catalog' | 'related';
  isDistributorMode?: boolean;
  onDownload?: (e: React.MouseEvent, book: any) => void;
  /** Vizitka katalogu: nezačít stahovat obálku, dokud není skupina řádků odemčená (viewport). */
  deferCoverImage?: boolean;
  /** Nižší pás obálky (4/3 místo 3/4) bez prázdného místa nad sešitem; zatím jen testovací stránka předmětu. */
  compactCover?: boolean;
  hideSubjectBadgeOnMobile?: boolean;
  /**
   * Přepiš bobánky akce z kontextu (např. když karta není pod ProductsProvider).
   * Jinak se berou z aktivních balíčků (`productCardBadgeEnabled` + text).
   */
  promotionCardBadges?: string[];
}

export function UnifiedBookCard({
  book,
  onClick,
  variant = 'catalog',
  isDistributorMode = false,
  onDownload,
  hideSubjectBadgeOnMobile = false,
  deferCoverImage = false,
  compactCover = false,
  promotionCardBadges: promotionCardBadgesProp,
}: UnifiedBookCardProps) {
  const [isLandscape, setIsLandscape] = React.useState(false);
  const { getProductPromotionCardBadges } = useProducts();
  const promotionCardBadges =
    promotionCardBadgesProp ?? getProductPromotionCardBadges(book);

  const note = getNote(book);
  // Dostupnostní bobánek (měsíc) → vedle ceny; ostatní → na obrázku
  const isAvailabilityNote = /dost|dub|kv[eě]t|[cč]erv|srp|z[aá][rř]|[rř][íi]j|list|pros|led|[uú]n|b[rř]ez/i.test(note);
  const showNote = note && !isAvailabilityNote;
  const availNote = note && isAvailabilityNote ? note : null;
  const price = formatPrice(book);
  const { subject, rest: titleRest } = extractSubject(book.name || '');
  const categoryKnownSubject =
    Object.keys(CATEGORY_COLORS).find((k) => (book.category || '').startsWith(k)) ?? null;
  /** Text bobánku: z názvu nebo z kategorie (např. „Pracovní sešit…“ + Matematika). */
  const badgeSubject = subject ?? categoryKnownSubject;
  // Hledáme shodu podle plného názvu předmětu (subject z titulu, nebo celá kategorie)
  const catLookupKey = subject
    ?? categoryKnownSubject
    ?? book.category?.split(' ')[0]
    ?? '';
  const catColor = CATEGORY_COLORS[catLookupKey] ?? '#001161';
  const catBg    = CATEGORY_BG[catLookupKey]    ?? '#F0F2FA';

  /**
   * Sešit, ke kterému škola od 15 ks dostane online učebnici zdarma (Eva 1. 12. 2026, Vítek schválil 3. 12.):
   * matematika, fyzika, chemie, přírodopis a sešity, které to mají v popisu — stejně jako rámeček na detailu sešitu.
   */
  const freeOnlineFrom15 =
    book.type === 'workbook' &&
    (/matematik/i.test(String(book.category || '')) ||
      ['Fyzika', 'Chemie', 'P\u0159\u00edrodopis'].includes(String(book.category || '').trim()) ||
      /od\s*15\s*(ks|kus)/i.test(String(book.description || '')));
  const isRelated = variant === 'related';
  const isDigitalTile = book.type === 'online' || book.type === 'license';
  /** Animace předmětu pro kartu digitální učebnice (bez ní zůstane obrázek). */
  const digitalAnimation = React.useMemo(() => {
    if (!isDigitalTile || book.type !== 'online') return undefined;
    const cat = String(book.category || '');
    return digitalScreenContent(cat);
  }, [isDigitalTile, book.type, book.category]);
  const rawTitle = String(subject ? titleRest : (book.name || ''));
  const titleText = formatTypography(rawTitle);
  const titleClass =
    rawTitle.length > 44
      ? 'text-[13px] sm:text-[13px]'
      : rawTitle.length > 32
        ? 'text-[14px] sm:text-[14px]'
        : 'text-[15px] sm:text-[14px]';

  return (
    <motion.div
      className={`isolate flex h-full min-h-0 flex-col cursor-pointer group overflow-visible ${isRelated ? 'flex-shrink-0 w-[207px] max-[1200px]:w-[186px] max-[1050px]:w-[149px]' : 'w-full'}`}
      whileHover={{ y: -6 }}
      transition={{ duration: 0.22, ease: [0.25, 0.46, 0.45, 0.94] }}
      onClick={onClick}
    >
      {/*
        Pevná výška pásu obrázku (aspect 3/4 u všech) → bobánek a název začínají ve stejné
        výšce bez ohledu na počet řádků pod nimi. flex-1 jen dole vyplní buňku mřížky.
      */}
      <div className={`relative mb-1 ${compactCover ? 'aspect-[4/3]' : 'aspect-[3/4]'} w-full shrink-0 overflow-visible`}>
        {promotionCardBadges.length > 0 && (
          <div className="pointer-events-none absolute left-2 top-[38%] z-20 flex max-w-[calc(100%-1rem)] flex-col items-start gap-1">
            {promotionCardBadges.map((label, i) => (
              <span
                key={`${label}-${i}`}
                className="max-w-full truncate rounded-[8px] bg-[#ff2e43] px-2.5 py-1 font-['Fenomen_Sans',sans-serif] text-[10px] font-bold uppercase tracking-wide text-white shadow-md ring-1 ring-white/50"
                title={label}
              >
                {label}
              </span>
            ))}
          </div>
        )}
        {/* Štítek jen při najetí myší, přes spodek obálky — v kartě nezabírá místo (Vítek 3. 12. 2026). */}
        {freeOnlineFrom15 && !isDistributorMode && (
          <span className="pointer-events-none absolute bottom-2 left-1/2 z-20 -translate-x-1/2 translate-y-1 whitespace-nowrap rounded-full bg-[#05ba84] px-3 py-1 font-['Fenomen_Sans',sans-serif] text-[11.5px] font-bold text-white opacity-0 shadow-md transition-all duration-200 group-hover:translate-y-0 group-hover:opacity-100">
            {'+ online u\u010debnice zdarma od 15\u00a0ks'}
          </span>
        )}
        {book.image ? (
          deferCoverImage ? (
            <div
              className="flex h-full w-full items-center justify-center overflow-hidden rounded-2xl bg-gradient-to-b from-[#eef2fb] to-[#e4e9f5]"
              aria-hidden
            >
              <div className="h-[78%] w-[48%] max-w-[120px] rounded-lg bg-[#001161]/[0.06] motion-safe:animate-pulse" />
            </div>
          ) : isDigitalTile && digitalAnimation ? (
            // Digitální učebnice: místo náhledu tabletu animace předmětu (kladky, Početník…)
            <div className="relative flex h-full w-full items-end justify-center px-[4%]">
              {/* Digitální učebnice: tablet z Figmy (DeviceMockups) s animací / obrazovkou předmětu. */}
              <TabletMockup className="w-full max-w-[260px] transition-transform duration-500 group-hover:-translate-y-1">
                {digitalAnimation}
              </TabletMockup>
            </div>
          ) : isDigitalTile ? (
            <div className="relative flex h-full w-full items-end justify-center">
              <div
                className="pointer-events-none absolute inset-x-0 bottom-0 rounded-[20px]"
                style={{ top: '28%', background: catBg }}
              />
              <ImageWithFallback
                src={book.image}
                alt={book.name}
                className="mx-auto h-[95%] w-[95%] max-h-full object-contain object-bottom transition-all duration-500 group-hover:-rotate-[13deg] group-hover:scale-[1.12] origin-bottom max-md:drop-shadow-[0_3px_8px_rgba(0,0,0,0.08)] md:drop-shadow-[0_7px_16px_rgba(0,0,0,0.1)]"
              />
            </div>
          ) : (
            <div className="flex h-full w-full items-end justify-center">
              <div
                className={`relative z-10 flex h-[92%] max-h-full shrink-0 items-center justify-center ${isLandscape ? 'w-[71.4%]' : 'w-[51%]'}`}
              >
                <ImageWithFallback
                  src={book.image}
                  alt={book.name}
                  className="w-full h-full object-contain object-bottom transition-all duration-500 group-hover:-rotate-[13deg] group-hover:scale-[1.12] origin-bottom max-md:drop-shadow-[0_3px_8px_rgba(0,0,0,0.08)] md:drop-shadow-[0_7px_16px_rgba(0,0,0,0.1)]"
                  style={{ filter: PRINT_BOOK_COVER_DROP_SHADOW }}
                  onLoad={(e) => {
                    const img = e.currentTarget;
                    setIsLandscape(img.naturalWidth >= img.naturalHeight);
                  }}
                />
              </div>
            </div>
          )
        ) : (
          <div className="flex h-full w-full items-center justify-center rounded-2xl bg-[#eef2fb]">
            <BookOpen className="h-10 w-10 text-[#001161]/20" />
          </div>
        )}
      </div>

      <div className="relative z-10 flex shrink-0 flex-col px-0.5">
        {/* Bobánek jen předmětu — ročník filtrujte na stránce předmětu (Dostupné tituly). */}
        {badgeSubject && (
          <span
            className={`self-start px-3 py-1 rounded-[8px] font-['Fenomen_Sans',sans-serif] text-[15px] sm:text-[14px] font-normal leading-[1.2] mb-1 whitespace-nowrap ${hideSubjectBadgeOnMobile ? 'hidden sm:inline-flex' : ''}`}
            style={{ background: catBg, color: catColor }}
          >
            {badgeSubject}
          </span>
        )}

        <p className={`font-['Fenomen_Sans',sans-serif] text-[#001161] ${titleClass} font-normal leading-[1.2] mb-0.5 line-clamp-3`}>
          {titleText}
        </p>

        {isDistributorMode ? (
          <>
            {book.specialText && (
              <p className="font-['Fenomen_Sans',sans-serif] text-[#001161]/40 text-[12px] sm:text-[11px] uppercase tracking-wider font-normal mb-1">
                {book.specialText}
              </p>
            )}
            {book.type === 'workbook' && onDownload && (
              <button
                onClick={(e) => { e.stopPropagation(); onDownload(e, book); }}
                className="mt-2 flex items-center justify-center gap-2 w-full py-2.5 bg-[#001161] text-white rounded-xl font-bold text-[13px] sm:text-[12px] hover:bg-[#6b58ff] transition-all shadow-sm cursor-pointer"
              >
                <svg className="size-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
                </svg>
                {'St\u00e1hnout podklady'}
              </button>
            )}
          </>
        ) : (
          <div className="flex items-center gap-2 flex-wrap mt-0">
            {/* Licence se samostatně neprodávají (cena pro školu podle počtu žáků) → na dlaždici licence žádná cena. */}
            {!isDigitalTile && price && (
              <p
                className="font-['Fenomen_Sans',sans-serif] text-[15px] sm:text-[14px] font-normal"
                style={{ color: catColor }}
              >
                {price.includes('K\u010d') || price.includes('Cena') ? price : `${price}\u00a0K\u010d`}
              </p>
            )}
            {availNote && (
              <span className="inline-flex items-center px-2.5 py-[3px] rounded-[8px] bg-[#FFF3E0] text-[#E06800] font-['Fenomen_Sans',sans-serif] text-[11px] sm:text-[10px] font-normal uppercase tracking-wide whitespace-nowrap border border-[#FF9900]/25">
                {availNote}
              </span>
            )}
          </div>
        )}
      </div>

      <div className="min-h-0 flex-1" aria-hidden />
    </motion.div>
  );
}