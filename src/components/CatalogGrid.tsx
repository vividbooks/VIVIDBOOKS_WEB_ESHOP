import React, { useState, useEffect, useLayoutEffect, useRef, useMemo, useCallback } from 'react';
import { HeroLottieOverlay } from './HeroLottieOverlay';

/** Živý obsah místo obrázku u layoutu left-image (pole slidu `heroLive`). Načítá se líně, obrázek slidu je záloha. */
const AtlasGlobeLazy = React.lazy(() => import('./AtlasGlobe').then((m) => ({ default: m.AtlasGlobe })));
function HeroLiveImage({ kind, image, alt, bg }: { kind: string; image: string; alt: string; bg?: string }) {
  if (kind !== 'atlas-globe') return null;
  return (
    <div className="absolute inset-0" style={{ background: bg || 'transparent' }}>
      <React.Suspense fallback={<img src={image} alt={alt} className="absolute inset-0 size-full object-contain" />}>
        <AtlasGlobeLazy bare placeholder={image} />
      </React.Suspense>
    </div>
  );
}
/**
 * Video místo obrázku u layoutu left-image (pole slidu `heroVideo` = WebM, `heroVideoMp4` = MP4 pro Safari/iOS).
 * Rámeček 16∶9 se zaoblenými rohy, vystředěný ve sloupci obrázku; obrázek slidu je poster.
 * Při `prefers-reduced-motion` jen poster; mimo aktivní slide se video pozastaví.
 */
function HeroLeftVideo({
  webm,
  mp4,
  poster,
  alt,
  active,
  once = false,
  fill = false,
  bleed = false,
  cover = false,
  bg,
}: {
  webm: string;
  mp4?: string;
  poster: string;
  alt: string;
  active: boolean;
  /** Slide má vlastní délku (heroSlideSeconds): video se přehraje jednou a zůstane stát na posledním záběru. */
  once?: boolean;
  /** Úzký viewport: video vyplní celou spodní zónu (bez rámečku), jako obrázek. */
  fill?: boolean;
  /**
   * `heroVideoFit: 'bleed'`: video přes celou plochu sloupce bez ořezu (object-contain) na pozadí `bg`;
   * když je sloupec vyšší než 16∶9, horní a dolní hrana videa se do pozadí rozplyne maskou.
   */
  bleed?: boolean;
  /** `heroVideoFit: 'cover'`: video vyplní celý sloupec (object-cover), okraje se ořežou; vhodné pro čtvercové video. */
  cover?: boolean;
  bg?: string;
}) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [reduceMotion, setReduceMotion] = useState(
    () => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  );
  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const sync = () => setReduceMotion(mq.matches);
    sync();
    mq.addEventListener('change', sync);
    return () => mq.removeEventListener('change', sync);
  }, []);
  useEffect(() => {
    const el = videoRef.current;
    if (!el) return;
    if (active) {
      /* Slide s videem vždy od začátku, ať je vidět celá scéna (slider na něm počká heroSlideSeconds). */
      try { el.currentTime = 0; } catch { /* metadata ještě nejsou */ }
      const p = el.play();
      if (p && typeof p.catch === 'function') p.catch(() => {});
    } else {
      el.pause();
    }
  }, [active, reduceMotion]);

  const media = reduceMotion || !webm ? (
    poster ? (
      <img src={poster} alt={alt} className={`absolute inset-0 size-full ${bleed ? 'object-contain' : 'object-cover'}`} decoding="async" />
    ) : null
  ) : (
    <video
      ref={videoRef}
      autoPlay={active}
      loop={!once}
      muted
      playsInline
      preload={active ? 'auto' : 'metadata'}
      poster={poster || undefined}
      aria-label={alt}
      className={`absolute inset-0 size-full ${bleed ? 'object-contain' : 'object-cover'}`}
    >
      <source src={webm} type="video/webm" />
      {mp4 ? <source src={mp4} type="video/mp4" /> : null}
    </video>
  );

  if (bleed) return <HeroVideoBleed bg={bg}>{media}</HeroVideoBleed>;
  if (cover) return <HeroVideoCover>{media}</HeroVideoCover>;
  if (fill) return <div className="absolute inset-0">{media}</div>;
  return <HeroVideoFrame16x9>{media}</HeroVideoFrame16x9>;
}

/** Největší rámeček 16∶9, který se vejde do sloupce (měřeno ResizeObserverem, ne kontejnerovým dotazem — ten by přebil @container slidu). */
function HeroVideoFrame16x9({ children }: { children: React.ReactNode }) {
  const boxRef = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState<{ w: number; h: number } | null>(null);
  useLayoutEffect(() => {
    const el = boxRef.current;
    if (!el) return;
    const measure = () => {
      const W = el.clientWidth;
      const H = el.clientHeight;
      if (!W || !H) return;
      const w = Math.min(W, (H * 16) / 9);
      setSize((prev) => (prev && Math.abs(prev.w - w) < 0.5 ? prev : { w, h: (w * 9) / 16 }));
    };
    measure();
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const radius = size ? Math.max(12, Math.min(22, Math.round(size.w * 0.04))) : 18;
  return (
    <div ref={boxRef} className="absolute inset-0 flex items-center justify-center">
      <div
        className="relative overflow-hidden"
        style={
          size
            ? { width: size.w, height: size.h, borderRadius: radius }
            : { width: '100%', aspectRatio: '16 / 9', maxHeight: '100%', borderRadius: radius }
        }
      >
        {children}
      </div>
    </div>
  );
}


/** Nejširší poměr boxu u `heroVideoFit: 'cover'`; čtvercové video se tak ořízne nahoře a dole nejvýš o ~17 %. */
const HERO_VIDEO_COVER_MAX_RATIO = 1.2;

/**
 * `heroVideoFit: 'cover'` (čtvercové video): box vyplní celou výšku sloupce, šířku omezí na HERO_VIDEO_COVER_MAX_RATIO × výška,
 * ať široký sloupec (velký monitor, tablet) video neořízne na pruh. Zbytek sloupce má barvu slidu.
 * Vedle textu (grid) se box drží pravého okraje, pod textem (úzký displej) je uprostřed.
 */
function HeroVideoCover({ children }: { children: React.ReactNode }) {
  const boxRef = useRef<HTMLDivElement>(null);
  const [box, setBox] = useState<{ w: number; end: boolean } | null>(null);
  useLayoutEffect(() => {
    const el = boxRef.current;
    if (!el) return;
    const measure = () => {
      const W = el.clientWidth;
      const H = el.clientHeight;
      if (!W || !H) return;
      const w = Math.min(W, Math.round(H * HERO_VIDEO_COVER_MAX_RATIO));
      const grand = el.parentElement?.parentElement;
      const end = !!grand && getComputedStyle(grand).display === 'grid';
      setBox((prev) => (prev && prev.w === w && prev.end === end ? prev : { w, end }));
    };
    measure();
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return (
    <div ref={boxRef} className={`absolute inset-0 flex ${box?.end ? 'justify-end' : 'justify-center'}`}>
      <div className="relative h-full overflow-hidden" style={{ width: box ? box.w : '100%' }}>
        {children}
      </div>
    </div>
  );
}

/** Výchozí délka zobrazení slidu v hero slideru. */
const HERO_SLIDE_DEFAULT_MS = 4500;
/** Pole slidu `heroSlideSeconds`: jak dlouho slide zůstane (např. délka videa), 3–60 s; jinak výchozí 4,5 s. */
function clampHeroSlideSeconds(v: unknown): number | undefined {
  const n = typeof v === 'string' ? parseFloat(v.replace(',', '.')) : typeof v === 'number' ? v : NaN;
  if (!Number.isFinite(n) || n <= 0) return undefined;
  return Math.min(60, Math.max(3, n));
}

const HERO_VIDEO_BLEED_MASK_V = 'linear-gradient(to bottom, transparent, #000 14%, #000 86%, transparent)';
const HERO_VIDEO_BLEED_MASK_H = 'linear-gradient(to right, transparent, #000 10%, #000 90%, transparent)';

/**
 * Video přes celý sloupec bez ořezu. Když kolem videa vzniknou pruhy pozadí (sloupec vyšší nebo širší než 16∶9),
 * hrany videa na té straně se do pozadí rozplynou maskou, ať není vidět předěl.
 */
function HeroVideoBleed({ bg, children }: { bg?: string; children: React.ReactNode }) {
  const boxRef = useRef<HTMLDivElement>(null);
  const [bands, setBands] = useState<'none' | 'v' | 'h'>('none');
  useLayoutEffect(() => {
    const el = boxRef.current;
    if (!el) return;
    const measure = () => {
      const W = el.clientWidth;
      const H = el.clientHeight;
      if (!W || !H) return;
      /* pruhy aspoň 4 % rozměru → rozplynout */
      const r = W / H;
      setBands(r < (16 / 9) * 0.92 ? 'v' : r > (16 / 9) / 0.92 ? 'h' : 'none');
    };
    measure();
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const mask = bands === 'v' ? HERO_VIDEO_BLEED_MASK_V : bands === 'h' ? HERO_VIDEO_BLEED_MASK_H : undefined;
  return (
    <div ref={boxRef} className="absolute inset-0" style={{ background: bg || '#E8E2D6' }}>
      {mask ? (
        <div className="absolute inset-0 flex items-center justify-center">
          {/* maska na skutečném obdélníku videa (16∶9 uvnitř sloupce), ne na celém sloupci */}
          <div
            className="relative"
            style={{
              aspectRatio: '16 / 9',
              ...(bands === 'v' ? { width: '100%' } : { height: '100%' }),
              WebkitMaskImage: mask,
              maskImage: mask,
            }}
          >
            {children}
          </div>
        </div>
      ) : (
        <div className="absolute inset-0">{children}</div>
      )}
    </div>
  );
}

import { useNavigate, useLocation } from 'react-router';
import { motion } from 'motion/react';
import { Download } from 'lucide-react';
import svgPaths from '../imports/svg-3hoiegevxq';
import { VividbooksFeatures } from './VividbooksFeatures';
import { SeriesCards, SERIES_BY_GROUP, APP_ONLY_GROUPS, isTestCatalogVisible } from './SeriesCards';
import { isHiddenPreviewPath, newSubjectPath } from '../config/testHomepage';
import { UnifiedBookCard } from './UnifiedBookCard';
import { useProducts } from '../contexts/ProductsContext';
import { useCatalog } from '../contexts/CatalogContext';
import { productDetailPath, subjectToSlug } from '../utils/slugify';
import { CLOVEK_A_JEHO_SVET, catalogGroupOf, catalogGroupPrimarySubject, catalogSubjectRank } from '../utils/catalogGroups';
import { projectId, publicAnonKey } from '../utils/supabase/info';
import { fetchJsonWithRetry } from '../utils/fetchWithRetry';
import { parseHeroPhoneDiff } from '../utils/heroPhoneOverrides';
import { useMatchMedia } from '../hooks/useMatchMedia';
import { WebinarsSection } from './WebinarsSection';
import { useWebinarRecordingHref } from './SubjectHowToWebinarsSection';
import { BlogSection } from './BlogSection';
import { SEOHead } from './SEOHead';
import {
  HeroAplikaceVideoBackground,
  HeroAplikaceVideoTitle,
  HERO_APLIKACE_CATALOG_COVER_SCALE,
  HERO_APLIKACE_PLAYBACK_RATE,
  HERO_APLIKACE_POSTER,
} from './HeroAplikaceVideoSlide';
import { useWebinars } from '../contexts/WebinarsContext';
import { NewsletterBanner } from './NewsletterBanner';
import { NovinkySection } from './NovinkySection';
import { marketingUrl } from '../config/marketingSite';
import {
  clampHeroBlockGapPx,
  clampHeroTitleLineHeightPct,
  clampHeroTitleSizePct,
  clampHeroBooksFanColumnPercent,
  clampHeroImageColumnPercent,
  clampHeroImagePosPct,
  clampHeroImageScalePct,
  heroHeadingFontSizeClamp,
  heroLeftImageImgStyle,
  heroSlideShouldShowCta,
  mergeHeroUnderlineRanges,
  normalizeHeroBlockOrder,
  normalizeHeroBlockVisibility,
  normalizeHeroSlideTitleFont,
  normalizeHeroTitleTiltMode,
  normalizeTitlePlayfulSeed,
  heroBookCoverShadowFilter,
  heroSurfaceHexFromSlide,
  heroSkeletonGradientsFromSurfaceHex,
  parseHeroBookProductIds,
  parseHeroTitleUnderlines,
  resolveHeroFanBooks,
  resolveHeroSlideCtaHref,
  heroMainHeadingClassName,
  clampHeroBooksFanBelowLiftPx,
  clampHeroBooksFanBelowShelfPercent,
  clampHeroBooksFanCollageOffsetXPx,
  clampHeroBooksFanCollageOffsetYPx,
  clampHeroBooksFanGapPx,
  clampHeroBooksFanScalePct,
  clampHeroFullImageCardBlurPx,
  clampHeroFullImageCardOpacityPct,
  HERO_CENTER_BELOW_TITLE_SCALE,
  HERO_SLIDER_HEIGHT_PX,
  normalizeHeroBooksFanArrangement,
  normalizeHeroFullImageCardBgHex,
  normalizeHeroBooksFanZOrder,
  heroBooksFanBelowShelfMinPx,
  heroBooksFanBelowCollageTopBleedPx,
  heroFullImageCardSurfaceStyle,
  parseHeroBubbles,
  type HeroBubble,
  type HeroContentBlockId,
  type HeroHeadingPreset,
  type HeroTitleTiltMode,
} from '../data/heroSlides';
import { HeroSlideTitleText } from './HeroSlideTitleText';

/** Slidy z CMS, které nová verze homepage nezobrazuje (ostrý web je má dál). */
const HIDDEN_ON_NEW_HOMEPAGE = new Set(['slide-fyzikalni-simulace-2026']);

/** Slide „Nové tituly – Fyzika Krok za krokem“ pro novou verzi homepage (vzhled jako slide Fyzikální simulace). */
const NEW_TITLES_FYZIKA_SLIDE = {
  id: 'slide-nove-tituly-fyzika-kzk',
  bg: '#d1deff',
  title: 'Nová řada Fyziky\nKrok za krokem',
  titleUnderlines: '[[10,16]]',
  titlePillHighlightColor: '#d1deff',
  titlePillHighlightTextColor: '#4b44e8',
  titleFont: 'fenomenSemiBold',
  heroTextColor: '#0f1b6b',
  heroBadgeFilled: false,
  badges: ['Nové tituly'],
  subtitle: 'Pracovní sešity pro 6. a 7. ročník podle revize RVP.',
  bottom: '',
  link: newSubjectPath('fyzika'),
  ctaLink: newSubjectPath('fyzika'),
  ctaLabel: 'Prohlédnout sešity',
  layout: 'left-image',
  image: '/hero/fyzika-kzk-hero.webp',
  imageEdgeToEdge: true,
  imageColumnPercent: 50,
  heroImageColumnAlign: 'center',
  heroImageScalePct: 100,
  heroImagePosXPct: 0,
  heroImagePosYPct: 50,
  heroBlockGapPx: 16,
  heroTitleSizePct: 90,
  heroTitleLineHeightPct: 112,
  heroBlockOrder: '["badges","title","subtitle","bottom","cta"]',
  heroBlockVisibility: '{"title":true,"subtitle":true,"badges":true,"bottom":false,"cta":true}',
  phoneOverrideEnabled: true,
  phoneOverrides: JSON.stringify({
    heroTitleSizePct: 82,
    heroBlockGapPx: 8,
    heroImagePosYPct: 35,
    heroBlockVisibility: '{"title":true,"subtitle":true,"badges":false,"bottom":false,"cta":true}',
  }),
};
import { HeroBooksFanCovers } from './HeroBooksFanCovers';
import { HeroRotatingFan } from './HeroRotatingFan';
import { LaioutPaperCanvas, PAPER_VARIANTS, type PaperVariant } from './LaioutPaperCanvas';

function cmsHeroTitleTiltDeg(raw: unknown): number | undefined {
  const n = typeof raw === 'number' ? raw : Number(String(raw ?? '').replace(',', '.'));
  if (!Number.isFinite(n) || n === 0) return undefined;
  return Math.max(-25, Math.min(25, Math.round(n * 10) / 10));
}

function cmsHeroTextColor(raw: unknown): string | undefined {
  return typeof raw === 'string' && raw.startsWith('#') && raw.length >= 4 ? raw : undefined;
}

/**
 * Doplňky CMS slidu (prosinec 2026): animované pozadí z hlavičky katalogu (`heroBackdrop` = varianta
 * LaioutPaperCanvas, např. „obalky“), text nad nadpisem, štítek, obrázek nad textem, barva 2. řádku nadpisu
 * a plné CTA. Prázdná pole = slide vypadá jako dřív.
 */
function cmsHeroExtras(s: any): Record<string, unknown> {
  const str = (v: unknown) => (typeof v === 'string' ? v.trim() : '');
  const hex = (v: unknown) => (typeof v === 'string' && /^#[0-9a-fA-F]{3,8}$/.test(v.trim()) ? v.trim() : '');
  const backdrop = str(s.heroBackdrop);
  const out: Record<string, unknown> = {};
  if (backdrop && backdrop in PAPER_VARIANTS) {
    out.heroBackdrop = backdrop as PaperVariant;
    out.textLight = true;
  }
  if (s.textLight === true || s.textLight === 'true') out.textLight = true;
  if (str(s.heroKicker)) out.heroKicker = str(s.heroKicker);
  if (str(s.heroTag)) out.heroTag = str(s.heroTag);
  if (hex(s.heroTagColor)) out.heroTagColor = hex(s.heroTagColor);
  if (hex(s.heroTagBg)) out.heroTagBg = hex(s.heroTagBg);
  if (str(s.heroTextIcon)) out.heroTextIcon = str(s.heroTextIcon);
  if (hex(s.titleAccentColor)) out.titleAccentColor = hex(s.titleAccentColor);
  if (hex(s.ctaFill)) out.ctaFill = hex(s.ctaFill);
  if (hex(s.ctaTextColor)) out.ctaTextColor = hex(s.ctaTextColor);
  return out;
}

/** Okraj IO pro odemykÃ¡nÃ­ obÃ¡lek v Å™Ã¡dku katalogu â€” nejdÅ™Ã­v nahoÅ™e, nÃ­Å¾e aÅ¾ pÅ™i pÅ™iblÃ­Å¾enÃ­ viewportu. */
const CATALOG_GROUP_IMAGE_ROOT_MARGIN = '96px 0px 340px 0px';

/** URL hlavnÃ­ho obrÃ¡zku slidu + obÃ¡lek (pro pÅ™edbÄ›Å¾nÃ© naÄtenÃ­ prvnÃ­ch dvou sliderÅ¯). */
function collectHeroSlideImageUrls(slide: unknown, maxBookCovers: number): string[] {
  const urls: string[] = [];
  if (!slide || typeof slide !== 'object') return urls;
  const s = slide as Record<string, unknown>;
  const im = s.image;
  if (typeof im === 'string' && /^https?:\/\//i.test(im)) urls.push(im);
  const poster = s.heroVideoPoster;
  if (typeof poster === 'string' && (poster.startsWith('/') || /^https?:\/\//i.test(poster))) urls.push(poster);
  const books = s.books;
  if (Array.isArray(books)) {
    books.slice(0, maxBookCovers).forEach((b) => {
      const u =
        b && typeof b === 'object' && 'image' in b
          ? (b as { image?: string }).image
          : undefined;
      if (typeof u === 'string' && /^https?:\/\//i.test(u)) urls.push(u);
    });
  }
  return urls;
}

/** Nadpis hero slidu â€” pill zvÃ½raznÄ›nÃ­, nÃ¡klon uniform / playful (CMS / vizuÃ¡lnÃ­ editor). */
function HeroSlideHeading({
  slide,
  preset,
  className,
  accentHex,
  headingFontScale,
}: {
  slide: {
    title?: string;
    titleFont?: unknown;
    titleUnderlineRanges?: [number, number][];
    titleTiltDeg?: number;
    titleTiltMode?: HeroTitleTiltMode;
    titlePlayfulSeed?: number;
    heroTitleLineHeightPct?: number;
    heroTitleSizePct?: number;
    titlePillHighlightColor?: string;
    titlePillHighlightTextColor?: string;
    /** Barva 2. a dalších řádků nadpisu (CMS `titleAccentColor`). */
    titleAccentColor?: string;
  };
  preset: HeroHeadingPreset;
  className: string;
  accentHex?: string;
  headingFontScale?: number;
}) {
  const pillHex =
    typeof slide.titlePillHighlightColor === 'string' && slide.titlePillHighlightColor.startsWith('#')
      ? slide.titlePillHighlightColor.trim()
      : undefined;
  const pillTextHex =
    typeof slide.titlePillHighlightTextColor === 'string' && slide.titlePillHighlightTextColor.startsWith('#')
      ? slide.titlePillHighlightTextColor.trim()
      : undefined;
  return (
    <HeroSlideTitleText
      title={slide.title}
      titleUnderlineRanges={slide.titleUnderlineRanges}
      titleTiltMode={slide.titleTiltMode ?? 'none'}
      titleTiltDeg={slide.titleTiltDeg}
      titlePlayfulSeed={slide.titlePlayfulSeed}
      titleLineHeightPct={slide.heroTitleLineHeightPct}
      slide={slide}
      preset={preset}
      className={className}
      accentHex={accentHex}
      pillHighlightHex={pillHex}
      pillHighlightTextHex={pillTextHex}
      headingFontScale={headingFontScale}
      restLinesHex={
        typeof slide.titleAccentColor === 'string' && slide.titleAccentColor.startsWith('#')
          ? slide.titleAccentColor
          : undefined
      }
    />
  );
}

/** Fade + lehkÃ½ posun obsahu slidu pÅ™i pÅ™Ã­jezdu / odjezdu (rychlejÅ¡Ã­ neÅ¾ posun pÃ¡su). */
const HERO_CONTENT_FADE_MS = 520;

/** VolitelnÃ© CTA tlaÄÃ­tko u CMS / notifikaÄnÃ­ch slidÅ¯ (center, left-image). */
function HeroSlideCtaButton({
  slide,
  navigate,
  align,
  isLight,
  accentHex,
  wrapClassName,
  large = false,
}: {
  slide: { ctaLabel?: string; ctaLink?: string; link?: string; ctaFill?: string; ctaTextColor?: string };
  navigate: ReturnType<typeof useNavigate>;
  align: 'left' | 'center';
  isLight?: boolean;
  /** Barva ohraniÄenÃ­ a textu CTA u tmavÃ©ho textu (napÅ™. vlastnÃ­ `heroTextColor`). */
  accentHex?: string;
  wrapClassName?: string;
  large?: boolean;
}) {
  if (!heroSlideShouldShowCta(slide)) return null;
  const href = resolveHeroSlideCtaHref(slide);
  const label = String(slide.ctaLabel).trim();
  const onClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!href) return;
    if (/^https?:\/\//i.test(href)) {
      window.open(href, '_blank', 'noopener,noreferrer');
      return;
    }
    if (href.startsWith('mailto:') || href.startsWith('tel:')) {
      window.location.href = href;
      return;
    }
    navigate(href);
  };
  const wrap =
    wrapClassName ??
    (align === 'center' ? 'mt-3 flex w-full max-w-4xl justify-center' : 'mt-3');
  const btnSize = large
    ? 'px-[22px] py-[11px] text-[15px] md:text-[16px]'
    : 'px-[18px] py-[9px] text-[12.5px] md:text-[13.5px]';
  const btn = isLight
    ? `inline-flex items-center justify-center rounded-lg border-2 border-white ${btnSize} font-bold text-white bg-transparent transition hover:bg-white/15 active:scale-[0.98] font-['Fenomen_Sans',sans-serif]`
    : `inline-flex items-center justify-center rounded-lg border-2 border-[#001161] ${btnSize} font-bold text-[#001161] bg-transparent transition hover:bg-[#001161]/[0.07] active:scale-[0.98] font-['Fenomen_Sans',sans-serif]`;
  const accentStyle =
    !isLight && accentHex
      ? ({ borderColor: accentHex, color: accentHex } as React.CSSProperties)
      : undefined;
  /* Plné tlačítko (CMS `ctaFill` + `ctaTextColor`), např. bílé na tmavém pozadí nebo oranžové u Pilotujte s námi. */
  const fill = typeof slide.ctaFill === 'string' && slide.ctaFill.startsWith('#') ? slide.ctaFill : '';
  if (fill) {
    const fg = typeof slide.ctaTextColor === 'string' && slide.ctaTextColor.startsWith('#') ? slide.ctaTextColor : '#ffffff';
    return (
      <div className={wrap}>
        <button
          type="button"
          onClick={onClick}
          className="inline-flex items-center justify-center rounded-xl px-[20px] py-[11px] text-[15px] md:px-[22px] md:py-[11px] md:text-[16px] font-bold transition hover:brightness-105 active:scale-[0.98] font-['Fenomen_Sans',sans-serif] shadow-[0_10px_26px_rgba(0,0,0,0.18)]"
          style={{ backgroundColor: fill, color: fg, textShadow: 'none' }}
        >
          {label}
        </button>
      </div>
    );
  }
  return (
    <div className={wrap}>
      <button type="button" onClick={onClick} className={btn} style={accentStyle}>
        {label}
      </button>
    </div>
  );
}

/** Bobánky přes obrázek u layoutu `left-image`; na úzkém viewportu jako řada pod sebou u spodního okraje. */
function HeroBubblesOverlay({
  bubbles,
  narrow,
  row,
  inText,
}: {
  bubbles: HeroBubble[] | undefined;
  narrow?: boolean;
  row?: boolean;
  inText?: boolean;
}) {
  const navigate = useNavigate();
  const resolveWebinarHref = useWebinarRecordingHref();
  if (!bubbles?.length) return null;
  const hrefFor = (link: string) =>
    link.startsWith('webinar:') ? resolveWebinarHref(link.slice('webinar:'.length).trim()) : link;
  const open = (e: React.MouseEvent, link: string) => {
    e.stopPropagation();
    const href = hrefFor(link);
    if (!href) return;
    if (/^https?:\/\//i.test(href)) window.open(href, '_blank', 'noopener,noreferrer');
    else navigate(href);
  };
  const bubbleCls =
    "whitespace-nowrap rounded-full bg-white font-['Fenomen_Sans',sans-serif] font-extrabold leading-none tracking-tight text-[#001161] shadow-[0_6px_20px_rgba(0,17,97,0.16)] transition hover:scale-105 hover:shadow-[0_10px_26px_rgba(0,17,97,0.22)] active:scale-95 cursor-pointer";
  if (inText) {
    return (
      <div className="mt-4 flex max-w-[34rem] flex-wrap gap-2 @max-[719px]:mt-3 @max-[719px]:gap-1.5">
        {bubbles.map((b) => (
          <button
            key={b.label}
            type="button"
            onClick={(e) => open(e, b.link)}
            className="cursor-pointer whitespace-nowrap rounded-lg bg-[#e6dbbd] px-3 py-2 font-['Fenomen_Sans',sans-serif] text-[13px] font-extrabold leading-none text-[#001161] transition hover:bg-[#d9cca5] active:scale-95 md:text-[14px] @max-[719px]:px-2.5 @max-[719px]:py-1.5 @max-[719px]:text-[12px]"
          >
            {b.label}
          </button>
        ))}
      </div>
    );
  }
  if (row && !narrow) {
    return (
      <div className="absolute inset-x-3 bottom-5 z-20 flex flex-wrap justify-center gap-1.5">
        {bubbles.map((b) => (
          <button key={b.label} type="button" onClick={(e) => open(e, b.link)} className={`${bubbleCls} px-2.5 py-2 text-[12px] xl:px-3 xl:text-[13px]`}>
            {b.label}
          </button>
        ))}
      </div>
    );
  }
  if (narrow) {
    return (
      <div className="absolute inset-x-3 bottom-3 z-20 flex flex-wrap justify-center gap-1.5">
        {bubbles.map((b) => (
          <button key={b.label} type="button" onClick={(e) => open(e, b.link)} className={`${bubbleCls} px-2.5 py-1.5 text-[11.5px]`}>
            {b.label}
          </button>
        ))}
      </div>
    );
  }
  return (
    <div className="pointer-events-none absolute inset-0 z-20">
      {bubbles.map((b) => (
        <button
          key={b.label}
          type="button"
          onClick={(e) => open(e, b.link)}
          className={`${bubbleCls} pointer-events-auto absolute -translate-x-1/2 -translate-y-1/2 px-3.5 py-2 text-[13px] md:text-[14px]`}
          style={{ left: `${b.x}%`, top: `${b.y}%` }}
        >
          {b.label}
        </button>
      ))}
    </div>
  );
}

function CheckBadge({ label, light, accentHex, filled }: { label: string; light?: boolean; accentHex?: string; filled?: boolean }) {
  /** Plný štítek (CMS `heroBadgeFilled`): barevné pozadí, bílý text a fajfka. */
  if (filled) {
    const bg = light ? '#ffffff' : accentHex || '#001161';
    const fg = light ? accentHex || '#001161' : '#ffffff';
    return (
      <div className="flex min-h-[37px] items-center gap-2 rounded-[7px] px-3 py-1.5 shadow-sm" style={{ backgroundColor: bg }}>
        <div className="size-[17px]">
          <svg className="block size-full" fill="none" preserveAspectRatio="none" viewBox="0 0 17 17">
            <path d={svgPaths.p298d1300} fill={fg} />
          </svg>
        </div>
        <span className="min-w-0 max-w-full font-['Fenomen_Sans',sans-serif] text-[13px] font-semibold leading-tight @[380px]:text-[15px]" style={{ color: fg }}>
          {label}
        </span>
      </div>
    );
  }
  const fill = light ? 'white' : accentHex || '#001161';
  return (
    <div
      className={`flex min-h-[37px] items-center gap-2 rounded-[7px] border px-3 py-1.5 ${light ? 'border-white/40 bg-white/10' : accentHex ? '' : 'border-[#001161]'}`}
      style={!light && accentHex ? { borderColor: accentHex } : undefined}
    >
      <div className="size-[17px]">
        <svg className="block size-full" fill="none" preserveAspectRatio="none" viewBox="0 0 17 17">
          <path d={svgPaths.p298d1300} fill={fill} />
        </svg>
      </div>
      <span
        className={`min-w-0 max-w-full font-['Fenomen_Sans',sans-serif] text-[13px] leading-tight @[380px]:text-[15px] ${light ? 'text-white' : accentHex ? '' : 'text-[#001161]'}`}
        style={!light && accentHex ? { color: accentHex } : undefined}
      >
        {label}
      </span>
    </div>
  );
}

/** Obal textu pÅ™es fullscreen fotku â€” Å¡Ã­Å™ka podle obsahu, podbarvenÃ­ z CMS. */
function HeroFullImageTextCard({
  slide,
  children,
  className = '',
}: {
  slide: {
    heroFullImageCardBgHex?: unknown;
    heroFullImageCardOpacityPct?: unknown;
    heroFullImageCardBlurPx?: unknown;
  };
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={`w-fit max-w-full rounded-2xl px-3.5 py-2.5 [&_.mt-3]:mt-0 ${className}`.trim()}
      style={heroFullImageCardSurfaceStyle(
        slide.heroFullImageCardBgHex,
        slide.heroFullImageCardOpacityPct,
        slide.heroFullImageCardBlurPx,
      )}
    >
      {children}
    </div>
  );
}

/** CMS hero: poÅ™adÃ­ a viditelnost blokÅ¯ (editor). */
function CmsHeroOrderedBlocks({
  slide,
  variant,
  heroAlignStart,
  leftImageTextCenter,
  isLight,
  accentForUi,
  navigate,
}: {
  slide: any;
  variant: 'center' | 'centerBelow' | 'leftImage' | 'booksFan' | 'fullImage';
  heroAlignStart: boolean;
  /** U `leftImage` a `booksFan`: text vodorovnÄ› uprostÅ™ed sloupce (`heroImageColumnAlign` center). */
  leftImageTextCenter?: boolean;
  isLight: boolean;
  accentForUi?: string;
  navigate: ReturnType<typeof useNavigate>;
}) {
  const liCenter =
    (variant === 'leftImage' || variant === 'booksFan') && Boolean(leftImageTextCenter);
  const fiCenter = variant === 'fullImage' && Boolean(slide.heroImageColumnAlign === 'center');
  const order = normalizeHeroBlockOrder(slide.heroBlockOrder);
  const vis = normalizeHeroBlockVisibility(slide.heroBlockVisibility);
  const blockGapPx = clampHeroBlockGapPx(slide.heroBlockGapPx);

  const renderBlock = (id: HeroContentBlockId): React.ReactNode => {
    switch (id) {
      case 'title':
        if (variant === 'fullImage') {
          return (
            <HeroFullImageTextCard slide={slide}>
              <HeroSlideHeading
                slide={slide}
                preset="fullImage"
                className={`max-w-full w-max break-words ${fiCenter ? 'text-center' : ''}`}
                accentHex={accentForUi}
              />
            </HeroFullImageTextCard>
          );
        }
        if (variant === 'leftImage' || variant === 'booksFan') {
          const preset = variant === 'booksFan' ? 'booksFan' : 'leftImage';
          return (
            <HeroSlideHeading
              slide={slide}
              preset={preset}
              className={`break-words ${liCenter ? 'text-center' : ''}`}
              accentHex={accentForUi}
            />
          );
        }
        if (variant === 'centerBelow') {
          return (
            <HeroSlideHeading
              slide={slide}
              preset="center"
              headingFontScale={HERO_CENTER_BELOW_TITLE_SCALE}
              className={`max-w-full break-words ${heroAlignStart ? 'text-left' : 'text-center'}`}
              accentHex={accentForUi}
            />
          );
        }
        return (
          <HeroSlideHeading
            slide={slide}
            preset="center"
            className={`max-w-full break-words ${heroAlignStart ? 'text-left' : 'text-center'}`}
            accentHex={accentForUi}
          />
        );
      case 'subtitle':
        if (variant === 'fullImage') {
          return (
            <HeroFullImageTextCard slide={slide}>
              <p
                className={`max-w-full w-max font-['Fenomen_Sans',sans-serif] text-[13px] md:text-[15px] xl:text-[17px] opacity-80 break-words whitespace-pre-line leading-snug ${fiCenter ? 'text-center' : ''}`}
                title={slide.subtitle}
              >
                {slide.subtitle}
              </p>
            </HeroFullImageTextCard>
          );
        }
        if (variant === 'leftImage') {
          return (
            <p
              className={`font-['Fenomen_Sans',sans-serif] text-[13px] md:text-[15px] xl:text-[17px] opacity-70 break-words whitespace-pre-line leading-snug ${liCenter ? 'text-center' : ''}`}
              title={slide.subtitle}
            >
              {slide.subtitle}
            </p>
          );
        }
        if (variant === 'booksFan') {
          return (
            <p
              className={`font-['Fenomen_Sans',sans-serif] text-[13px] md:text-[15px] xl:text-[17px] opacity-65 leading-snug break-words ${liCenter ? 'text-center' : ''}`}
              title={slide.subtitle}
            >
              {slide.subtitle}
            </p>
          );
        }
        return (
          <p
            className={`font-['Fenomen_Sans',sans-serif] text-[14px] md:text-[16px] xl:text-[18px] max-w-4xl opacity-70 break-words whitespace-pre-line leading-snug ${heroAlignStart ? 'text-left' : 'text-center'}`}
            title={slide.subtitle}
          >
            {slide.subtitle}
          </p>
        );
      case 'badges': {
        if (variant === 'fullImage') {
          const wrap = `flex w-max max-w-full flex-wrap gap-2 md:gap-3 ${fiCenter ? 'justify-center' : 'justify-start'}`;
          return (
            <HeroFullImageTextCard slide={slide}>
              <div className={wrap}>
                {slide.badges.map((b: string) => (
                  <CheckBadge key={b} label={b} light={isLight} accentHex={accentForUi} filled={!!(slide as any).heroBadgeFilled} />
                ))}
              </div>
            </HeroFullImageTextCard>
          );
        }
        const wrap =
          variant === 'center' || variant === 'centerBelow'
            ? `flex flex-wrap gap-2 md:gap-3 ${heroAlignStart ? 'justify-start' : 'justify-center'}`
            : variant === 'leftImage' || variant === 'booksFan'
              ? `flex flex-wrap gap-2 md:gap-3 ${liCenter ? 'justify-center' : ''}`
              : 'flex flex-wrap gap-2';
        return (
          <div className={wrap}>
            {slide.badges.map((b: string) => (
              <CheckBadge key={b} label={b} light={isLight} accentHex={accentForUi} filled={!!(slide as any).heroBadgeFilled} />
            ))}
          </div>
        );
      }
      case 'bottom':
        if (variant === 'fullImage') {
          return (
            <HeroFullImageTextCard slide={slide}>
              <p
                className={`max-w-full w-max font-['Fenomen_Sans',sans-serif] text-[15px] md:text-[18px] xl:text-[21px] break-words whitespace-pre-line leading-snug ${fiCenter ? 'text-center' : ''}`}
                title={slide.bottom}
              >
                {slide.bottom}
              </p>
            </HeroFullImageTextCard>
          );
        }
        if (variant === 'leftImage') {
          return (
            <p
              className={`font-['Fenomen_Sans',sans-serif] text-[15px] md:text-[18px] xl:text-[21px] break-words whitespace-pre-line leading-snug ${liCenter ? 'text-center' : ''}`}
              title={slide.bottom}
            >
              {slide.bottom}
            </p>
          );
        }
        if (variant === 'booksFan') {
          return (
            <p
              className={`font-['Fenomen_Sans',sans-serif] text-[14px] md:text-[17px] xl:text-[19px] opacity-80 break-words whitespace-pre-line leading-snug ${liCenter ? 'text-center' : ''}`}
              title={slide.bottom}
            >
              {slide.bottom}
            </p>
          );
        }
        return (
          <p
            className={`font-['Fenomen_Sans',sans-serif] text-[16px] md:text-[19px] xl:text-[22px] max-w-4xl break-words whitespace-pre-line leading-snug ${heroAlignStart ? 'text-left' : 'text-center'}`}
            title={slide.bottom}
          >
            {slide.bottom}
          </p>
        );
      case 'cta':
        if (variant === 'fullImage') {
          if (!heroSlideShouldShowCta(slide)) return null;
          return (
            <HeroFullImageTextCard slide={slide} className={fiCenter ? 'flex justify-center' : ''}>
              <HeroSlideCtaButton
                slide={slide}
                navigate={navigate}
                align={fiCenter ? 'center' : 'left'}
                isLight={isLight}
                accentHex={accentForUi}
              />
            </HeroFullImageTextCard>
          );
        }
        return (
          <HeroSlideCtaButton
            slide={slide}
            navigate={navigate}
            align={
              ((variant === 'center' || variant === 'centerBelow') && !heroAlignStart) || liCenter
                ? 'center'
                : 'left'
            }
            isLight={isLight}
            accentHex={accentForUi}
          />
        );
      default:
        return null;
    }
  };

  /* Volitelná hlavička nad bloky (CMS): obrázek (např. panáček), štítek a menší text nad nadpisem. */
  const centered =
    ((variant === 'center' || variant === 'centerBelow') && !heroAlignStart) || liCenter || fiCenter;
  const selfAlign = centered ? 'self-center' : 'self-start';
  const iconUrl = typeof slide.heroTextIcon === 'string' ? slide.heroTextIcon.trim() : '';
  const tag = typeof slide.heroTag === 'string' ? slide.heroTag.trim() : '';
  const tagHex = typeof slide.heroTagColor === 'string' && slide.heroTagColor.startsWith('#') ? slide.heroTagColor : '#C4461A';
  const tagBg = typeof slide.heroTagBg === 'string' && slide.heroTagBg.startsWith('#') ? slide.heroTagBg : `${tagHex.slice(0, 7)}24`;
  const kicker = typeof slide.heroKicker === 'string' ? slide.heroKicker.trim() : '';
  const hasFan = Array.isArray(slide.heroFanCovers) && slide.heroFanCovers.length > 0;
  const head =
    iconUrl || tag || kicker ? (
      <div className={`flex flex-col ${centered ? 'items-center' : 'items-start'}`} style={{ gap: 6 }}>
        {iconUrl ? (
          <img
            src={iconUrl}
            alt=""
            aria-hidden
            className={`${selfAlign} hidden @min-[720px]:block`}
            style={{ width: 'clamp(52px, 4.6vw, 76px)', height: 'auto' }}
          />
        ) : null}
        {tag ? (
          <span
            className={`${selfAlign} rounded-full px-3 py-[5px] font-['Fenomen_Sans',sans-serif] text-[11px] md:text-[12px] font-semibold uppercase tracking-[0.14em]`}
            style={{ color: tagHex, backgroundColor: tagBg, textShadow: 'none' }}
          >
            {tag}
          </span>
        ) : null}
        {kicker ? (
          <p
            className={`font-['Fenomen_Sans',sans-serif] font-semibold leading-tight ${centered ? 'text-center' : 'text-left'}`}
            style={{ fontSize: 'clamp(17px, 1.6vw, 26px)', margin: 0 }}
          >
            {kicker}
          </p>
        ) : null}
      </div>
    ) : null;

  return (
    <div className="flex flex-col" style={{ gap: blockGapPx }}>
      {head}
      {order.map((id) => (
        <React.Fragment key={id}>
          {!vis[id] ? null : id === 'subtitle' && hasFan ? (
            /* Vějíř pod textem (úzký slide): odstavec by vějíř vytlačil z 400 px výšky → jen nadpis a CTA. */
            <div className="@max-[719px]:hidden">{renderBlock(id)}</div>
          ) : (
            renderBlock(id)
          )}
        </React.Fragment>
      ))}
    </div>
  );
}

const stripStupen = (text: string) => text.replace(/\s+\d+\.\s*stupe.*$/i, '');
const secondGradeSubjects = ['Matematika 2. stupe\u0148', 'Fyzika', 'P\u0159\u00edrodopis', 'Chemie'];
const firstGradeSubjects  = ['Matematika 1. stupe\u0148', '\u010cesk\u00fd jazyk', 'Prvouka', CLOVEK_A_JEHO_SVET];

/* â”€â”€ helpers â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ */
const getCategoryLink = (category: string) => {
  const cat = (category || '').toLowerCase();
  if (cat.includes('matematika 1') || cat.includes('matematika 1. stupe')) return marketingUrl('/predmet/matematika-1-stupen');
  if (cat.includes('prvouka') || cat === CLOVEK_A_JEHO_SVET.toLowerCase()) return marketingUrl('/predmet/prvouka');
  if (cat.includes('matematika')) return marketingUrl('/predmet/matematika-2-stupen');
  if (cat.includes('fyzika')) return marketingUrl('/predmet/fyzika');
  if (cat.includes('chemie')) return marketingUrl('/predmet/chemie');
  if (cat.includes('p\u0159\u00edrodopis')) return marketingUrl('/predmet/prirodopis');
  if (cat.includes('\u010desk') || cat.includes('cesk')) return marketingUrl('/predmet/cesky-jazyk');
  return marketingUrl('/katalog');
};

const getDefaultDescription = (product: any) => {
  if (product.description?.trim()) return product.description;
  const cat  = (product.category || '').toLowerCase();
  const type = (product.type || '').toLowerCase();
  const isInteractive = ['online', 'vividboard', 'interactive', 'license'].includes(type);
  if ((cat.includes('fyzika') || cat.includes('chemie')) && isInteractive) {
    return 'Digitální učebnice — rozsáhlý digitální přístup s interaktivními lekcemi, badatelskými listy, testy a procvičováním.';
  }
  if (cat.includes('p\u0159\u00edrodopis') && isInteractive) {
    return 'Digit\u00e1ln\u00ed u\u010debnice P\u0159\u00edrodopisu s 3D modely, interaktivn\u00edmi lekcemi a badatelsk\u00fdmi listy.';
  }
  return '';
};

/** ZÃ¡klad pro gradient pozadÃ­ loaderu hero â€” neutrÃ¡lnÃ­ svÄ›tle modroÅ¡edÃ¡ (ne zÃ¡vislÃ© na CMS ani webinÃ¡Å™i). */
const CATALOG_HERO_LOADER_SURFACE_HEX = '#dfe8f2';

/**
 * PrÃ¡zdnÃ½ skeleton bÄ›hem naÄÃ­tÃ¡nÃ­ hero z API â€” stejnÃ¡ vÃ½Å¡ka a zaoblenÃ­; pozadÃ­ z `heroSkeletonGradientsFromSurfaceHex(surfaceHex)`.
 */
function CatalogHeroSliderSkeleton({
  isPeekMode,
  slideWPercent,
  gapWPercent,
  surfaceHex,
}: {
  isPeekMode: boolean;
  slideWPercent: number;
  gapWPercent: number;
  /** HEX pro vÃ½poÄet jemnÃ©ho gradientu (loader pouÅ¾Ã­vÃ¡ `CATALOG_HERO_LOADER_SURFACE_HEX`). */
  surfaceHex: string;
}) {
  const { centerSurface, sideSurface } = heroSkeletonGradientsFromSurfaceHex(surfaceHex);

  const fakeArrows = (
    <>
      <div
        className="pointer-events-none absolute left-2 top-1/2 z-30 flex size-10 -translate-y-1/2 items-center justify-center rounded-full border border-[#001161]/10 bg-white/80 opacity-50 shadow-md md:left-3"
        aria-hidden
      >
        <svg className="size-5 text-[#001161]" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M15 19l-7-7 7-7" />
        </svg>
      </div>
      <div
        className="pointer-events-none absolute right-2 top-1/2 z-30 flex size-10 -translate-y-1/2 items-center justify-center rounded-full border border-[#001161]/10 bg-white/80 opacity-50 shadow-md md:right-3"
        aria-hidden
      >
        <svg className="size-5 text-[#001161]" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M9 5l7 7-7 7" />
        </svg>
      </div>
    </>
  );

  return (
    <div className={isPeekMode ? 'pt-4 md:pt-8' : 'p-4 md:p-8'}>
      <div
        className={`relative w-full min-h-0 overflow-hidden select-none ${isPeekMode ? '' : 'rounded-[35px]'}`}
        style={{ height: HERO_SLIDER_HEIGHT_PX }}
        aria-busy="true"
        aria-label="Načítá se hlavní nabídka"
      >
        {isPeekMode ? (
          <>
            <div className="flex h-full items-stretch justify-center">
              {[0, 1, 2].map((i) => (
                <div
                  key={i}
                  className="flex h-full shrink-0 flex-col rounded-[35px]"
                  style={{
                    width: `${slideWPercent}%`,
                    marginRight: i < 2 ? `${gapWPercent}%` : 0,
                    background: i === 1 ? centerSurface : sideSurface,
                    boxShadow: '0 12px 40px rgba(0,17,97,0.07)',
                  }}
                >
                  <div className="min-h-0 flex flex-1 flex-col items-center justify-center px-6 opacity-35">
                    <div className="h-14 w-[min(88%,520px)] max-w-xl rounded-xl bg-[#001161]/06" />
                    <div className="mt-3 h-3 w-[min(70%,340px)] rounded-lg bg-[#001161]/05" />
                    <div className="mt-2 h-3 w-[min(50%,260px)] rounded-lg bg-[#001161]/04" />
                  </div>
                </div>
              ))}
            </div>
            {fakeArrows}
          </>
        ) : (
          <>
            <div
              className="h-full w-full rounded-[35px]"
              style={{ background: centerSurface }}
            >
              <div className="flex h-full flex-col items-center justify-center px-8 opacity-35">
                <div className="h-14 w-[min(92vw,520px)] max-w-xl rounded-xl bg-[#001161]/08" />
                <div className="mt-3 h-3 w-[min(70vw,360px)] rounded-lg bg-[#001161]/06" />
                <div className="mt-2 h-3 w-[min(45vw,240px)] rounded-lg bg-[#001161]/05" />
              </div>
            </div>
            {fakeArrows}
          </>
        )}
      </div>
    </div>
  );
}

/** `test` = neveřejná kopie na TEST_HOMEPAGE_PATH (noindex); změny homepage se tu zkouší, než jdou na `/`. */
export default function CatalogGrid({ variant = 'live' }: { variant?: 'live' | 'test' } = {}) {
  const isTestVariant = variant === 'test';
  const navigate  = useNavigate();
  const location  = useLocation();
  const { products } = useProducts();
  const { groupingMode, setActiveSection, isDistributorMode } = useCatalog();
  const { webinars } = useWebinars();

  /* â”€â”€ hero slider â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ */
  const [heroSlide,   setHeroSlide]   = useState(1);
  /** Po pÅ™echodu musÃ­ zase bÃ½t false â€” jinak v peek reÅ¾imu zÅ¯stanou â€žvedlejÅ¡Ã­â€œ slidery na opacity 0 â†’ velkÃ© bÃ­lÃ© plochy. */
  const [heroAnimate, setHeroAnimate] = useState(false);
  /** Index slidu, kterÃ½ prÃ¡vÄ› opouÅ¡tÃ­ stÅ™ed (peek) â€” bÄ›hem heroAnimate u nÄ›j nechat plnÃ½ obsah kvÅ¯li Ãºtlumu opacity. */
  const [heroSlideOutgoing, setHeroSlideOutgoing] = useState<number | null>(null);
  const heroSlideRef = useRef(heroSlide);
  heroSlideRef.current = heroSlide;
  const heroTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  /** Délka zobrazení slidu podle indexu v extSlides (ms); plní se při renderu, čte časovač. */
  const heroSlideMsRef = useRef<number[]>([]);
  const isHoveredRef = useRef(false);
  const [windowWidth, setWindowWidth] = useState(
    typeof window !== 'undefined' ? window.innerWidth : 1200,
  );

  /* â”€â”€ notifications â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ */
  const [notifBobanak, setNotifBobanak] = useState<any>(null);
  const [notifSliders, setNotifSliders] = useState<any[]>([]);
  /** Hero slidery uloÅ¾enÃ© v CMS (KV) â€” doplnÄ›nÃ­ za pevnÃ© slidery */
  const [cmsHeroSlides, setCmsHeroSlides] = useState<any[]>([]);
  /** DokonÄenÃ½ prvnÃ­ pokus o staÅ¾enÃ­ (ÃºspÄ›ch/chyba) â€” mezitÃ­m skeleton slideru. */
  const [cmsHeroFetchDone, setCmsHeroFetchDone] = useState(false);
  const [notifFetchDone, setNotifFetchDone] = useState(false);

  /* â”€â”€ webinar slide countdown â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ */
  const [webinarCountdown, setWebinarCountdown] = useState({ days: 0, hours: 0, minutes: 0, seconds: 0 });

  /* â”€â”€ upcoming / live webinar slide â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ */
  const upcomingWebinarSlide = useMemo(() => {
    if (!webinars.length) return null;
    const now = Date.now();
    // Dev mode: simulace "zaÄÃ­nÃ¡ za chvÃ­li"
    const devImminentId = typeof localStorage !== 'undefined'
      ? localStorage.getItem('vvb_dev_imminent')
      : null;

    // Find next upcoming webinar (soonest in future)
    const upcoming = webinars
      .filter(w => !w.isPast)
      .map(w => {
        const start = new Date(
          w.year, (w.monthNum || 1) - 1, w.day || 1,
          ...((w.time || '18:00').split(':').map(Number) as [number, number])
        );
        // Dev override: treat as if starting in 5 min
        const effectiveDiffMin = devImminentId === w.id
          ? -5
          : (now - start.getTime()) / 60000;
        return { w, start, diffMin: effectiveDiffMin, isDevPreview: devImminentId === w.id };
      })
      .filter(({ diffMin }) => diffMin < 150)
      .sort((a, b) => {
        if (a.isDevPreview) return -1;
        if (b.isDevPreview) return 1;
        return a.start.getTime() - b.start.getTime();
      });

    if (!upcoming.length) return null;
    const { w, diffMin, isDevPreview } = upcoming[0];
    const isLive = diffMin >= 0 && diffMin < 150;
    const showInSlider = isDevPreview || (diffMin > -60 && diffMin < 150);
    return { webinar: w, diffMin, isLive, showInSlider, isDevPreview };
  }, [webinars]);

  const webinarSlideStart = useMemo(() => {
    if (!upcomingWebinarSlide?.showInSlider) return null;
    const w = upcomingWebinarSlide.webinar;
    if (upcomingWebinarSlide.isDevPreview) {
      return new Date(Date.now() + 25 * 60 * 1000); // dev: 25 min odpoÄet pro vizuÃ¡l
    }
    return new Date(w.year, (w.monthNum || 1) - 1, w.day || 1,
      ...((w.time || '18:00').split(':').map(Number) as [number, number]));
  }, [upcomingWebinarSlide]);

  useEffect(() => {
    if (!webinarSlideStart) return;
    const calc = () => {
      const diff = Math.max(0, webinarSlideStart.getTime() - Date.now());
      setWebinarCountdown({
        days:    Math.floor(diff / 86400000),
        hours:   Math.floor((diff % 86400000) / 3600000),
        minutes: Math.floor((diff % 3600000) / 60000),
        seconds: Math.floor((diff % 60000) / 1000),
      });
    };
    calc();
    const id = setInterval(calc, 1000);
    return () => clearInterval(id);
  }, [webinarSlideStart]);

  // NejbliÅ¾Å¡Ã­ nadchÃ¡zejÃ­cÃ­ webinÃ¡Å™ pro bobÃ¡nek (bez omezenÃ­ na Äas)
  const nextWebinarForBobanak = useMemo(() => {
    if (!webinars.length) return null;
    const now = Date.now();
    return webinars
      .filter(w => !w.isPast)
      .map(w => {
        const start = new Date(
          w.year, (w.monthNum || 1) - 1, w.day || 1,
          ...((w.time || '18:00').split(':').map(Number) as [number, number])
        );
        return { w, start, diffMin: (now - start.getTime()) / 60000 };
      })
      .filter(({ diffMin }) => diffMin < 150)
      .sort((a, b) => a.start.getTime() - b.start.getTime())[0] || null;
  }, [webinars]);

  /* CMS vlastní upozornění má přednost. Auto-bobánek ze serveru ne — bere jen půlnoc, takže dnešní webinář po ránu zmizí. */
  const customBobanak = notifBobanak?.type === 'custom' ? notifBobanak : null;
  const bobanakIsToday = Boolean(nextWebinarForBobanak && (() => {
    const n = new Date();
    const w = nextWebinarForBobanak.w;
    return w.day === n.getDate() && (w.monthNum || 0) === n.getMonth() + 1 && w.year === n.getFullYear();
  })());

  useEffect(() => {
    const fetchNotifications = async () => {
      try {
        const res = await fetch(
          `https://${projectId}.supabase.co/functions/v1/make-server-93a20b6f/public/notifikace`,
          { headers: { Authorization: `Bearer ${publicAnonKey}` } },
        );
        if (res.ok) {
          const data = await res.json();
          setNotifBobanak(data.bobanak);
          setNotifSliders(data.sliders || []);
        }
      } catch (e) {
        console.error('[Notif] Fetch failed:', e);
      } finally {
        setNotifFetchDone(true);
      }
    };
    fetchNotifications();
  }, []);

  useEffect(() => {
    let cancelled = false;
    const url = `https://${projectId}.supabase.co/functions/v1/make-server-93a20b6f/public/hero-slidy`;

    (async () => {
      try {
        const result = await fetchJsonWithRetry<{ items?: unknown }>(
          url,
          { headers: { Authorization: `Bearer ${publicAnonKey}` } },
          { maxAttempts: 4, baseDelayMs: 350 },
        );
        if (cancelled) return;
        if (!result.ok) {
          setCmsHeroSlides([]);
          return;
        }
        const raw = Array.isArray(result.data.items) ? result.data.items : [];
        // Slide Atlasu jen na testovací homepage na localhostu (Vítek 4. 12. 2026); na produkci je v CMS skrytý.
        if (import.meta.env.DEV && !raw.some((x: any) => x?.id === 'slide-atlas-zemepisu-2026' && x.isActive !== false)) {
          raw.unshift((await import('../data/heroSlideAtlasPreview')).HERO_SLIDE_ATLAS_PREVIEW);
        }
        const sorted = [...raw]
          .filter((s: any) => s.isActive !== false && s.active !== false)
          .sort((a: any, b: any) => (Number(a.order) || 0) - (Number(b.order) || 0));
        setCmsHeroSlides(sorted);
      } finally {
        if (!cancelled) setCmsHeroFetchDone(true);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, []);

  /* â”€â”€ scroll-to on initial nav from sidebar â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ */
  useEffect(() => {
    const scrollTo = (location.state as any)?.scrollTo;
    if (scrollTo) {
      setTimeout(() => {
        const el = document.getElementById(scrollTo);
        if (el) {
          window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - 80, behavior: 'smooth' });
          setActiveSection(scrollTo);
        }
      }, 100);
    }
  }, []);

  useEffect(() => {
    const onResize = () => setWindowWidth(window.innerWidth);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  /** ÃšzkÃ© okno â€” hero mÅ¯Å¾e pouÅ¾Ã­t mobilnÃ­ variantu z CMS (`phoneOverrides`). */
  const heroNarrowViewport = useMatchMedia('(max-width: 767px)', false);

  const isPeekMode = windowWidth > 1200;
  /** Peek slide â‰ˆ o 5 % uÅ¾Å¡Ã­ neÅ¾ dÅ™Ã­ve (83 % â†’ 78,85 %). */
  const SLIDE_W     = Number((83 * 0.95).toFixed(2));
  const GAP_W       = 2.5;
  const SLOT_W      = SLIDE_W + GAP_W;
  const INIT_OFFSET = (100 - SLIDE_W) / 2;

  const heroSlides = useMemo(() => {
    /** ReÅ¾im â€ždistributorâ€œ â€” varianty z CMS / seedu (`distributorTitle` â€¦), ne hardcoded duplicitnÃ­ slidery. */
    const withDistributorVariant = (raw: any, mapped: Record<string, unknown>) => {
      if (!isDistributorMode) return mapped;
      const patch: Record<string, unknown> = {};
      if (typeof raw.distributorBg === 'string' && raw.distributorBg.startsWith('#')) {
        patch.bg = `bg-[${raw.distributorBg}]`;
        patch.bgStyle = raw.distributorBg;
      }
      if (typeof raw.distributorTitle === 'string' && raw.distributorTitle.trim()) {
        patch.title = raw.distributorTitle.trim();
      }
      if (typeof raw.distributorBottom === 'string' && raw.distributorBottom.trim()) {
        patch.bottom = raw.distributorBottom.trim();
      }
      return Object.keys(patch).length ? { ...mapped, ...patch } : mapped;
    };

    const mapCmsSlideInner = (s: any) => {
      let badges: string[] = [];
      if (Array.isArray(s.badges)) badges = s.badges.map(String);
      else if (typeof s.badges === 'string') {
        try {
          const j = JSON.parse(s.badges);
          if (Array.isArray(j)) badges = j.map(String);
        } catch { /* ignore */ }
      }
      const bgHex = typeof s.bg === 'string' && s.bg.startsWith('#') ? s.bg : '#e8d5f2';
      const titleStr = s.title || '';
      const titleUnderlineRanges = mergeHeroUnderlineRanges(
        titleStr.length,
        parseHeroTitleUnderlines(s.titleUnderlines),
      );
      const heroTextColor = cmsHeroTextColor(s.heroTextColor);
      const heroTextAlign = s.heroTextAlign === 'start' ? ('start' as const) : ('center' as const);
      const titleTiltMode = normalizeHeroTitleTiltMode(s.titleTiltMode, s.titleTiltDeg);
      const titleTiltDeg =
        titleTiltMode === 'uniform' ? cmsHeroTitleTiltDeg(s.titleTiltDeg) : undefined;
      const pillCol =
        typeof s.titlePillHighlightColor === 'string' && s.titlePillHighlightColor.startsWith('#')
          ? s.titlePillHighlightColor.trim()
          : '';
      const pillTextCol =
        typeof s.titlePillHighlightTextColor === 'string' && s.titlePillHighlightTextColor.startsWith('#')
          ? s.titlePillHighlightTextColor.trim()
          : '';
      const cmsVisual = {
        titleUnderlineRanges,
        titleTiltMode,
        heroBlockOrder: normalizeHeroBlockOrder(s.heroBlockOrder),
        heroBlockVisibility: normalizeHeroBlockVisibility(s.heroBlockVisibility),
        ...(heroTextColor ? { heroTextColor } : {}),
        ...(heroTextAlign === 'start' ? { heroTextAlign: 'start' as const } : {}),
        ...(titleTiltDeg != null ? { titleTiltDeg } : {}),
        ...(pillCol ? { titlePillHighlightColor: pillCol } : {}),
        ...(pillTextCol ? { titlePillHighlightTextColor: pillTextCol } : {}),
        heroBlockGapPx: clampHeroBlockGapPx(s.heroBlockGapPx),
        titlePlayfulSeed: normalizeTitlePlayfulSeed(s.titlePlayfulSeed),
        heroTitleLineHeightPct: clampHeroTitleLineHeightPct(s.heroTitleLineHeightPct),
        heroTitleSizePct: clampHeroTitleSizePct(s.heroTitleSizePct),
      };
      const base = {
        bg: `bg-[${bgHex}]`,
        bgStyle: bgHex,
        title: titleStr,
        subtitle: s.subtitle || '',
        badges,
        bottom: s.bottom || '',
        link: s.link || '',
        titleFont: normalizeHeroSlideTitleFont(s.titleFont),
        ctaLabel: typeof s.ctaLabel === 'string' ? s.ctaLabel : '',
        ctaLink: typeof s.ctaLink === 'string' ? s.ctaLink : '',
        ...cmsVisual,
        ...cmsHeroExtras(s),
      };
      if (s.layout === 'aplikace-video') {
        const apklikaceBg =
          typeof s.bg === 'string' && s.bg.startsWith('#') && s.bg !== '#ffffff' && s.bg !== 'transparent'
            ? s.bg
            : '#ffdd00';
        return withDistributorVariant(s, {
          ...base,
          bg: `bg-[${apklikaceBg}]`,
          bgStyle: apklikaceBg,
          layout: 'aplikace-video' as const,
          heroVideo:
            typeof s.heroVideo === 'string' && s.heroVideo.trim() ? s.heroVideo.trim() : '/aplikace/hero.webm',
          heroVideoPoster:
            typeof s.heroVideoPoster === 'string' && s.heroVideoPoster.trim()
              ? s.heroVideoPoster.trim()
              : '/aplikace/hero-cards.png',
          heroVideoPlaybackRate: HERO_APLIKACE_PLAYBACK_RATE,
          textLight: true,
          image: '',
        });
      }
      if (s.layout === 'books-fan' || s.layout === 'books-fan-below' || s.layout === 'books-fan-above') {
        const ids = parseHeroBookProductIds(s.bookProductIds);
        const books = resolveHeroFanBooks(products, ids);
        const collageY = clampHeroBooksFanCollageOffsetYPx(
          s.booksFanCollageOffsetYPx ?? s.booksFanBelowLiftPx,
        );
        const booksFanShared = {
          books,
          booksFanShowEmptyHint: true,
          booksFanArrangement: normalizeHeroBooksFanArrangement(s.booksFanArrangement),
          booksFanGapPx: clampHeroBooksFanGapPx(s.booksFanGapPx),
          booksFanScalePct: clampHeroBooksFanScalePct(s.booksFanScalePct),
          booksFanColumnPercent: clampHeroBooksFanColumnPercent(s.booksFanColumnPercent),
          booksFanZOrder: normalizeHeroBooksFanZOrder(s.booksFanZOrder),
          booksFanCollageOffsetXPx: clampHeroBooksFanCollageOffsetXPx(s.booksFanCollageOffsetXPx),
          booksFanCollageOffsetYPx: collageY,
          booksFanBelowLiftPx: clampHeroBooksFanBelowLiftPx(collageY),
          booksFanBelowShelfPercent: clampHeroBooksFanBelowShelfPercent(s.booksFanBelowShelfPercent),
          image: '',
          imageEdgeToEdge: false,
          imageColumnPercent: 38,
        };
        const stackedLayout =
          s.layout === 'books-fan-below'
            ? ('books-fan-below' as const)
            : s.layout === 'books-fan-above'
              ? ('books-fan-above' as const)
              : ('books-fan' as const);
        return withDistributorVariant(s, {
          ...base,
          layout: stackedLayout,
          heroImageColumnAlign: s.heroImageColumnAlign === 'center' ? ('center' as const) : ('start' as const),
          ...booksFanShared,
        });
      }
      const simpleLayout =
        s.layout === 'hero-full-image'
          ? ('hero-full-image' as const)
          : s.layout === 'left-image'
            ? ('left-image' as const)
            : ('center' as const);
      return withDistributorVariant(s, {
        ...base,
        layout: simpleLayout,
        image: s.image || '',
        heroFanCovers: parseHeroBookProductIds(s.heroFanCovers),
        heroLottie: typeof s.heroLottie === 'string' ? s.heroLottie.trim() : '',
        heroLive: typeof s.heroLive === 'string' ? s.heroLive.trim() : '',
        heroVideo: typeof s.heroVideo === 'string' ? s.heroVideo.trim() : '',
        heroVideoMp4: typeof s.heroVideoMp4 === 'string' ? s.heroVideoMp4.trim() : '',
        heroVideoFit: s.heroVideoFit === 'bleed' ? ('bleed' as const) : s.heroVideoFit === 'cover' ? ('cover' as const) : ('frame' as const),
        heroSlideSeconds: clampHeroSlideSeconds(s.heroSlideSeconds),
        imageBg: typeof s.imageBg === 'string' ? s.imageBg.trim() : '',
        heroBadgeFilled: s.heroBadgeFilled === true || s.heroBadgeFilled === 'true',
        imageEdgeToEdge: Boolean(s.imageEdgeToEdge),
        imageColumnPercent: clampHeroImageColumnPercent(s.imageColumnPercent),
        heroImageColumnAlign: s.heroImageColumnAlign === 'center' ? ('center' as const) : ('start' as const),
        heroImageScalePct: clampHeroImageScalePct(s.heroImageScalePct),
        heroImagePosXPct: clampHeroImagePosPct(s.heroImagePosXPct),
        heroImagePosYPct: clampHeroImagePosPct(s.heroImagePosYPct),
        heroBubbles: parseHeroBubbles(s.heroBubbles),
        heroBubblesLayout:
          s.heroBubblesLayout === 'row' || s.heroBubblesLayout === 'text'
            ? (s.heroBubblesLayout as 'row' | 'text')
            : ('free' as const),
        heroFullImageCardBgHex: normalizeHeroFullImageCardBgHex(s.heroFullImageCardBgHex),
        heroFullImageCardOpacityPct: clampHeroFullImageCardOpacityPct(s.heroFullImageCardOpacityPct),
        heroFullImageCardBlurPx: clampHeroFullImageCardBlurPx(s.heroFullImageCardBlurPx),
      });
    };

    const mapCmsSlide = (s: any) => {
      const mapped = mapCmsSlideInner(s);
      const diff = parseHeroPhoneDiff(s.phoneOverrides);
      if (s.phoneOverrideEnabled && Object.keys(diff).length > 0) {
        const mergedRaw = { ...s, ...diff };
        delete mergedRaw.phoneOverrides;
        delete mergedRaw.phoneOverrideEnabled;
        (mapped as { _phoneMapped?: unknown })._phoneMapped = mapCmsSlideInner(mergedRaw);
      }
      return mapped;
    };

    return [
      // â”€â”€ WebinÃ¡Å™ slide â€” VÅ½DY PRVNÃ, kdyÅ¾ je aktivnÃ­ â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
      ...(upcomingWebinarSlide?.showInSlider ? [{
        bg: 'bg-[#001161]',
        bgStyle: '#001161',
        title: upcomingWebinarSlide.isLive ? 'Live webinář' : 'Webinář brzy',
        subtitle: upcomingWebinarSlide.webinar.title,
        badges: upcomingWebinarSlide.isLive
          ? ['\uD83D\uDD34 Právě probíhá', upcomingWebinarSlide.webinar.lecturer]
          : [`${upcomingWebinarSlide.webinar.day}. ${upcomingWebinarSlide.webinar.monthName} v ${upcomingWebinarSlide.webinar.time}`],
        bottom: upcomingWebinarSlide.isLive ? 'Vstupte na živé vysílání →' : 'Připojte se — vysílání brzy začíná →',
        layout: 'webinar' as const,
        image: upcomingWebinarSlide.webinar.coverImage || 'https://images.unsplash.com/photo-1588196749597-9ff075ee6b5b?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&q=80&w=1080',
        link: `/webinar/${upcomingWebinarSlide.webinar.slug || upcomingWebinarSlide.webinar.id}/live`,
        _isLive: upcomingWebinarSlide.isLive,
        _webinar: upcomingWebinarSlide.webinar,
        textLight: true,
      }] : []),
      // Nová verze homepage (test / localhost): slide nových titulů, zatím mimo CMS.
      /* Slide Fyziky KzK vyřazen 11. 12. 2026: pořadí hera řídí jen CMS (Vítek: 1) Mraky nových titulů 2) Pilotujte s námi 3) Revize RVP 4) Hledáte inspiraci 5) Přijímací zkoušky). */
      ...(false && isTestVariant ? [mapCmsSlide(NEW_TITLES_FYZIKA_SLIDE)] : []),
      ...cmsHeroSlides
        .filter((s: any) => !(isTestVariant && HIDDEN_ON_NEW_HOMEPAGE.has(String(s.id))))
        .map(mapCmsSlide),
      // Inject slider-type notifications
      ...notifSliders.map((n: any) => ({
        bg: `bg-[${n.sliderBg || '#FFE4D6'}]`,
        bgStyle: n.sliderBg || '#FFE4D6',
        title: n.title || '',
        subtitle: n.subtitle || '',
        badges: (typeof n.sliderBadges === 'string' ? (() => { try { return JSON.parse(n.sliderBadges); } catch { return []; } })() : n.sliderBadges) || [],
        bottom: n.sliderBottom || '',
        layout: (n.sliderLayout || 'center') as 'center' | 'left-image',
        image: n.sliderImage || '',
        link: n.link || '',
        ctaLabel: typeof n.ctaLabel === 'string' ? n.ctaLabel : '',
        ctaLink: typeof n.ctaLink === 'string' ? n.ctaLink : '',
      })),
    ];
  }, [upcomingWebinarSlide, isDistributorMode, cmsHeroSlides, notifSliders, products, isTestVariant]);
  const REAL_N = heroSlides.length;
  const showHeroSliderSkeleton =
    REAL_N === 0 && (!cmsHeroFetchDone || !notifFetchDone);
  const extSlides =
    REAL_N > 0 ? [heroSlides[heroSlides.length - 1], ...heroSlides, heroSlides[0]] : [];
  /** PoslednÃ­ platnÃ½ index v extSlides (ochrana proti intervalu/klikÅ¯m mimo rozsah â†’ bÃ­lÃ½ hero). */
  const heroExtMaxIdx = extSlides.length > 0 ? extSlides.length - 1 : 0;
  heroSlideMsRef.current = extSlides.map((s: any) =>
    typeof s?.heroSlideSeconds === 'number' && s.heroSlideSeconds > 0 ? s.heroSlideSeconds * 1000 : HERO_SLIDE_DEFAULT_MS,
  );

  /* PÅ™ednostnÄ› stÃ¡hnout vizuÃ¡ly prvnÃ­ch dvou reÃ¡lnÃ½ch slidÅ¯ (indexy 1 a 2 v extSlides). */
  useEffect(() => {
    if (heroSlides.length === 0) return;
    const urls = [
      ...collectHeroSlideImageUrls(heroSlides[0], 5),
      ...(heroSlides.length > 1 ? collectHeroSlideImageUrls(heroSlides[1], 5) : []),
    ];
    const seen = new Set<string>();
    for (const u of urls) {
      if (seen.has(u)) continue;
      seen.add(u);
      const img = new Image();
      img.fetchPriority = 'high';
      img.src = u;
    }
  }, [heroSlides]);

  /** DÃ©lka posunu karuselu â€” sjednoceno s odkladem skrytÃ­ obsahu odjÃ­Å¾dÄ›jÃ­cÃ­ho slidu. */
  const HERO_TRANSFORM_MS = 800;

  const startHeroTimer = () => {
    if (heroTimerRef.current) clearTimeout(heroTimerRef.current);
    heroTimerRef.current = null;
    if (REAL_N <= 0) return;
    if (isHoveredRef.current) return;
    /* Každý slide má vlastní délku (heroSlideSeconds, např. celá smyčka videa), jinak 4,5 s. */
    const tick = (idx: number) => {
      const ms = heroSlideMsRef.current[idx] ?? HERO_SLIDE_DEFAULT_MS;
      heroTimerRef.current = setTimeout(() => {
        setHeroAnimate(true);
        const from = heroSlideRef.current;
        const next = Math.min(from + 1, heroExtMaxIdx);
        setHeroSlideOutgoing(from);
        setHeroSlide(next);
        /* Klon na konci = první slide (po resetu na index 1), délka podle něj. */
        tick(next === heroExtMaxIdx ? 1 : next);
      }, ms);
    };
    tick(heroSlideRef.current);
  };

  useEffect(() => {
    if (heroTimerRef.current) {
      clearTimeout(heroTimerRef.current);
      heroTimerRef.current = null;
    }
    startHeroTimer();
    return () => {
      if (heroTimerRef.current) {
        clearTimeout(heroTimerRef.current);
        heroTimerRef.current = null;
      }
    };
  }, [REAL_N]);

  // Reset pozice slideru na 1 pokaÅ¾dÃ©, kdyÅ¾ se zmÄ›nÃ­ poÄet slidÅ¯ (asynchronnÃ­ naÄÃ­tÃ¡nÃ­ dat)
  const prevRealN = useRef(0);
  useEffect(() => {
    if (prevRealN.current !== 0 && prevRealN.current !== REAL_N) {
      setHeroAnimate(false);
      setHeroSlideOutgoing(null);
      setHeroSlide(1);
      heroSlideRef.current = 1;
      startHeroTimer();
    }
    prevRealN.current = REAL_N;
  }, [REAL_N]);

  // Boundary reset â€” infinite loop (opravenÃ½ stale closure pÅ™idÃ¡nÃ­m extSlides.length a REAL_N do deps)
  useEffect(() => {
    if (heroSlide === 0 || heroSlide === extSlides.length - 1) {
      const t = setTimeout(() => {
        setHeroAnimate(false);
        setHeroSlideOutgoing(null);
        setHeroSlide(heroSlide === 0 ? REAL_N : 1);
      }, HERO_TRANSFORM_MS + 24);
      return () => clearTimeout(t);
    }
  }, [heroSlide, extSlides.length, REAL_N]);

  /** UkonÄit pÅ™echod po animaci karuselu â€” bez toho zÅ¯stane heroAnimate=true a neaktivnÃ­ slidery (viditelnÃ© v peek) jsou neviditelnÃ©. */
  useEffect(() => {
    if (REAL_N <= 0) return;
    const t = window.setTimeout(() => {
      setHeroAnimate(false);
      setHeroSlideOutgoing(null);
    }, HERO_TRANSFORM_MS + 48);
    return () => window.clearTimeout(t);
  }, [heroSlide, REAL_N]);

  /* Šipky dolů jen když je aktuální slide „text + obrázek“ opravdu složený pod sebe (kontejner pod 720 px),
     jinak by šipky uprostřed zakrývaly text. Zjišťuje se z vykresleného slidu, protože záleží na jeho okrajích. */
  const [heroStacked, setHeroStacked] = useState(false);
  useEffect(() => {
    const check = () => {
      const g = document.querySelector(`[data-hero-idx="${heroSlide}"] [class*="@min-[720px]:grid"]`);
      setHeroStacked(!!g && getComputedStyle(g).display !== 'grid');
    };
    const raf = requestAnimationFrame(check);
    window.addEventListener('resize', check);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', check);
    };
  }, [heroSlide, extSlides.length]);
  const arrowsLow = heroStacked && !heroNarrowViewport ? 'top-[76%]' : '';
  const goToSlide = (idx: number) => {
    if (REAL_N <= 0) return;
    setHeroSlideOutgoing(heroSlideRef.current);
    setHeroAnimate(true);
    const target = Math.max(0, Math.min(heroExtMaxIdx, idx));
    setHeroSlide(target);
    heroSlideRef.current = target;
    startHeroTimer();
  };

  /* â”€â”€ expanded groups â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ */
  const [expandedGroups, setExpandedGroups] = useState<Set<string>>(new Set());
  const toggleGroup = (name: string) =>
    setExpandedGroups(prev => { const n = new Set(prev); n.has(name) ? n.delete(name) : n.add(name); return n; });

  /* â”€â”€ scroll positions per group â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ */
  const [scrollPositions, setScrollPositions] = useState<Record<string, number>>({});
  const CARD_SCROLL = 3 * (207 + 20); // 3 karty Ã— (Å¡Ã­Å™ka + gap)

  const handleGroupScroll = (group: string) => {
    const el = scrollRefs.current[group];
    if (!el) return;
    setScrollPositions(prev => ({ ...prev, [group]: el.scrollLeft }));
  };

  /* â”€â”€ intersection observer for active section â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ */
  useEffect(() => {
    const opts: IntersectionObserverInit = { rootMargin: '-30% 0px -60% 0px', threshold: 0 };
    const obs = new IntersectionObserver(entries => {
      entries.forEach(e => { if (e.isIntersecting) setActiveSection(e.target.id); });
    }, opts);
    document.querySelectorAll('.catalog-section').forEach(s => obs.observe(s));
    return () => obs.disconnect();
  }, [groupingMode, products]);

  /* â”€â”€ grouping â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ */
  /** Testovací homepage (podle předmětů) ukazuje i neveřejné (připravené) sešity. */
  const showUnpublished = isTestVariant && groupingMode === 'subject';
  const workbooks = useMemo(
    () => products.filter(p => p.type === 'workbook' && (showUnpublished ? isTestCatalogVisible(p) : !p.hideFromCatalog && p.handedness !== 'left')),
    [products, showUnpublished],
  );

  const getDigitalLicenseForGroup = (mainGroup: string) => {
    /** Člověk a jeho svět → online produkt Prvouky (hlavní předmět skupiny). */
    const licenseSubject = catalogGroupPrimarySubject(mainGroup);
    const isSpecial = ['Matematika', 'Prvouka', '\u010cesk\u00fd jazyk']
      .some(s => licenseSubject.includes(s)) || licenseSubject.includes('1. stupe\u0148');
    const onlineProduct = products.find(p => {
      if (p.type !== 'online') return false;
      const cat  = (p.category || '').toLowerCase();
      const main = licenseSubject.toLowerCase();
      if (cat === main || main.includes(cat) || cat.includes(main)) return true;
      if (main.includes('matematika') && cat.includes('matematika')) {
        if (main.includes('1') && (cat.includes('1') || !cat.includes('2'))) return true;
        if (main.includes('2') && cat.includes('2')) return true;
      }
      return false;
    });
    return {
      id: onlineProduct?.id || `license-${mainGroup}`,
      name: onlineProduct?.name || 'Digit\u00e1ln\u00ed u\u010debnice',
      type: 'license',
      category: licenseSubject,
      price: onlineProduct?.price || 'Cena podle po\u010dtu \u017e\u00e1k\u016f',
      specialText: onlineProduct?.note || onlineProduct?.poznamka || (isSpecial ? 'ZDARMA OD 15 KS SE\u0160IT\u016e' : null),
      image: onlineProduct?.image || 'https://images.unsplash.com/photo-1649929640997-cce847b8d098?auto=format&fit=crop&q=80&w=400',
      description: getDefaultDescription(onlineProduct || { category: licenseSubject, type: 'online' }),
      flipbookLink: onlineProduct?.flipbookLink || '',
    };
  };

  const groupedWorkbooks = useMemo(() => {
    const groups: Record<string, Record<string, any[]>> = {};
    workbooks.forEach(p => {
      const lowerName = p.name.toLowerCase();
      const gradeMatch = p.name.match(/(\d+)/);
      const gradeNum   = gradeMatch ? parseInt(gradeMatch[0]) : 0;
      let mainGroup = '', subGroup = '', rocnik = '';
      const cat = p.category;
      if (cat === '\u010cesk\u00fd jazyk')  rocnik = '1. ro\u010dn\u00edk';
      else if (cat === 'Chemie') {
        if (lowerName.includes('1. d\u00edl')) rocnik = '8. ro\u010dn\u00edk';
        else if (lowerName.includes('2. d\u00edl')) rocnik = '9. ro\u010dn\u00edk';
        else rocnik = gradeNum > 0 ? `${gradeNum}. ro\u010dn\u00edk` : 'Dopl\u0148kov\u00e9 materi\u00e1ly';
      } else {
        rocnik = gradeNum > 0 ? `${gradeNum}. ro\u010dn\u00edk` : 'Dopl\u0148kov\u00e9 materi\u00e1ly';
      }
      if (groupingMode === 'grade') {
        mainGroup = (cat.includes('2. stupe\u0148') || secondGradeSubjects.includes(cat)) ? '2. stupe\u0148' : '1. stupe\u0148';
        subGroup  = rocnik;
      } else {
        // Dějepis, zeměpis a 4. ročník nemají stránku předmětu — sešity do společného řádku testovací homepage.
        // Veřejný katalog: Prvouka, Vlastivěda a Přírodověda pod jedním nadpisem „Člověk a jeho svět“ (jen zobrazení).
        mainGroup = (showUnpublished && APP_ONLY_GROUPS.find(g => g.categories.includes(cat))?.group)
          || catalogGroupOf(cat);
        if (mainGroup === 'Matematika 2. stupe\u0148') {
          if (lowerName.includes('pro v\u0161echny')) subGroup = 'Pracovn\u00ed se\u0161ity pro v\u0161echny';
          else if (lowerName.includes('krok za krokem')) subGroup = 'Krok za krokem';
          else subGroup = '_all';
        } else { subGroup = '_all'; }
      }
      if (!groups[mainGroup]) groups[mainGroup] = {};
      if (!groups[mainGroup][subGroup]) groups[mainGroup][subGroup] = [];
      groups[mainGroup][subGroup].push(p);
    });
    Object.values(groups).forEach(mg =>
      Object.values(mg).forEach(arr =>
        arr.sort((a, b) => {
          if ((a.category || '').includes('\u010cesk\u00fd jazyk') || (a.category || '').includes('Matematika')) {
            const pa = a.poradi ?? 999, pb = b.poradi ?? 999;
            if (pa !== pb) return pa - pb;
          }
          const sr = catalogSubjectRank(a.category) - catalogSubjectRank(b.category);
          if (sr !== 0) return sr;
          const getGrade = (n: string) => { const m = n.match(/(\d+)\.?\s*(ro\u010dn\u00edk|t\u0159\u00edda)/i); return m ? parseInt(m[1]) : 0; };
          const getPart  = (n: string) => { const m = n.match(/(\d+)\.?\s*d\u00edl/i); return m ? parseInt(m[1]) : 0; };
          const gA = getGrade(a.name), gB = getGrade(b.name);
          if (gA !== gB) return gA - gB;
          return getPart(a.name) - getPart(b.name);
        }),
      ),
    );
    return groups;
  }, [workbooks, groupingMode, showUnpublished, isTestVariant]);

  const sortedGroups = useMemo(() => {
    const order = ['Matematika 2. stupe\u0148', 'Fyzika', 'P\u0159\u00edrodopis', 'Chemie', 'Matematika 1. stupe\u0148', '\u010cesk\u00fd jazyk', CLOVEK_A_JEHO_SVET, 'Prvouka', 'Ostatn\u00ed'];
    const sorted = Object.entries(groupedWorkbooks).sort(([a], [b]) => {
      if (groupingMode === 'grade') return a.localeCompare(b);
      const ia = order.indexOf(a), ib = order.indexOf(b);
      if (ia !== -1 && ib !== -1) return ia - ib;
      if (ia !== -1) return -1;
      if (ib !== -1) return 1;
      return a.localeCompare(b);
    });
    /* Test homepage: předměty jen z aplikace (Dějepis) jako řádek s kartami řad. */
    if (isTestVariant && groupingMode === 'subject' && sorted.length > 0) {
      APP_ONLY_GROUPS.forEach(({ group, after }) => {
        const own = sorted.findIndex(([g]) => g === group);
        const entry = own === -1 ? [group, {}] as (typeof sorted)[number] : sorted.splice(own, 1)[0];
        const at = sorted.findIndex(([g]) => g === after);
        sorted.splice(at === -1 ? sorted.length : at + 1, 0, entry);
      });
    }
    return sorted;
  }, [groupedWorkbooks, groupingMode, isTestVariant]);

  /** Skupiny katalogu (Matematika 2. stupeÅˆ, â€¦): obÃ¡lky stahovat aÅ¾ kdyÅ¾ je blok na obrazovce (+ rootMargin), shora dolÅ¯. */
  const [catalogImgReadyGroups, setCatalogImgReadyGroups] = useState<Set<string>>(() => new Set());
  const catalogImgGateElsRef = useRef<Map<string, HTMLElement>>(new Map());
  const catalogImgGateObsRef = useRef<IntersectionObserver | null>(null);

  useLayoutEffect(() => {
    const first = sortedGroups[0]?.[0];
    if (!first) {
      setCatalogImgReadyGroups(new Set());
      return;
    }
    const valid = new Set(sortedGroups.map(([g]) => g));
    setCatalogImgReadyGroups((prev) => {
      const next = new Set<string>();
      for (const g of prev) {
        if (valid.has(g)) next.add(g);
      }
      next.add(first);
      return next;
    });
  }, [sortedGroups]);

  const bindCatalogImgGateEl = useCallback((mainGroup: string, el: HTMLElement | null) => {
    const obs = catalogImgGateObsRef.current;
    const map = catalogImgGateElsRef.current;
    const prev = map.get(mainGroup);
    if (prev && obs) obs.unobserve(prev);
    if (!el) {
      map.delete(mainGroup);
      return;
    }
    map.set(mainGroup, el);
    obs?.observe(el);
  }, []);

  useEffect(() => {
    if (typeof IntersectionObserver === 'undefined') {
      setCatalogImgReadyGroups(new Set(sortedGroups.map(([g]) => g)));
      catalogImgGateObsRef.current = null;
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        for (const en of entries) {
          if (!en.isIntersecting) continue;
          const gid = (en.target as HTMLElement).dataset.catalogImgGate;
          if (!gid) continue;
          setCatalogImgReadyGroups((prev) => {
            if (prev.has(gid)) return prev;
            const n = new Set(prev);
            n.add(gid);
            return n;
          });
        }
      },
      { root: null, rootMargin: CATALOG_GROUP_IMAGE_ROOT_MARGIN, threshold: 0 },
    );
    catalogImgGateObsRef.current = observer;
    catalogImgGateElsRef.current.forEach((node) => observer.observe(node));
    return () => {
      observer.disconnect();
      catalogImgGateObsRef.current = null;
    };
  }, [sortedGroups]);

  /* â”€â”€ distributor download â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ */
  const handleDownloadSingle = (e: React.MouseEvent, book: any) => {
    e.stopPropagation();
    const slug = book.name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-zA-Z0-9]/g, '_').replace(/_+/g, '_').toLowerCase();
    const info = `N\u00e1zev: ${book.name}\nDolo\u017eka M\u0160MT: ${book.dolozka || 'Ne'}\nCena: ${book.price}\nPozn\u00e1mka: ${book.note || book.poznamka || 'N/A'}\nForm\u00e1t: ${book.format || 'N/A'}\nPo\u010det stran: ${book.pocetStranek || 'N/A'}\nRok vyd\u00e1n\u00ed: ${book.rokVydani || 'N/A'}\nAuto\u0159i: ${book.autori || 'N/A'}`;
    const url = URL.createObjectURL(new Blob([info], { type: 'text/plain;charset=utf-8' }));
    const a = Object.assign(document.createElement('a'), { href: url, download: `${slug}_info.txt` });
    document.body.appendChild(a); a.click(); URL.revokeObjectURL(url);
    if (book.image) {
      const b = Object.assign(document.createElement('a'), { href: book.image, download: `${slug}_foto.jpg`, target: '_blank' });
      b.click();
    }
  };

  /* â”€â”€ visible card count for collapsed rows â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ */
  const visibleCardCount = useMemo(() => {
    const sidebarW = 245;
    const paddingX = 64; // md:px-8 = 32px each side
    const cardW = 207;
    const gapW = 20;
    const contentW = Math.max(windowWidth - sidebarW - paddingX, 300);
    // how many cards fit + 1 partial for the "more" hint
    return Math.max(2, Math.floor((contentW + gapW) / (cardW + gapW)));
  }, [windowWidth]);

  /* â”€â”€ scroll refs per group â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ */
  const scrollRefs = useRef<Record<string, HTMLDivElement | null>>({});

  /* â”€â”€ render card â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ */
  const renderCard = (book: any, compact = false, mainGroupForDefer?: string) => (
    <UnifiedBookCard
      key={book.id}
      book={book}
      onClick={() => navigate(productDetailPath(book, products))}
      variant={compact ? 'related' : 'catalog'}
      isDistributorMode={isDistributorMode}
      onDownload={handleDownloadSingle}
      deferCoverImage={mainGroupForDefer != null ? !catalogImgReadyGroups.has(mainGroupForDefer) : false}
    />
  );

  /* â”€â”€ JSX â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ */
  return (
    <>
      {/* SEO */}
      <SEOHead
        path="/"
        noIndex={isTestVariant && isHiddenPreviewPath()}
        /* T-537: titulek a popis stejné jako v prerenderu (scripts/seo-pages.mjs, path „/") */
        title="Vividbooks | Nakladatelství pro ZŠ: Pracovní sešity, učebnice a online materiály"
        exactTitle
        description="Online učebnice, pracovní sešity a interaktivní lekce pro 1. i 2. stupeň ZŠ: matematika, fyzika, chemie, přírodopis, čeština a další. Vyzkoušejte zdarma."
        imageAlt="Katalog interaktivních učebnic a pracovních sešitů Vividbooks pro základní školy"
        imageWidth={1200}
        imageHeight={630}
      />
      {/* Jediný h1 stránky (nadpisy slidů jsou h2) — pro vyhledávače a čtečky obrazovky. */}
      <h1 className="sr-only">Vividbooks – pracovní sešity, učebnice a digitální učebnice pro základní školy</h1>
      {/* Hero Slider â€” Å¡ipky pÅ™es okrajovÃ© peek slidery (bez mezery); bez teÄek; jen pokud jsou slidery (CMS / webinÃ¡Å™ / notifikace) */}
      {REAL_N > 0 ? (
      <div className={isPeekMode ? 'pt-4 md:pt-8' : 'p-4 md:p-8'}>
        <div
          className={`relative w-full min-h-0 overflow-hidden select-none ${isPeekMode ? '' : 'rounded-[35px]'}`}
          style={{ height: HERO_SLIDER_HEIGHT_PX }}
          onMouseEnter={() => {
            isHoveredRef.current = true;
            if (heroTimerRef.current) { clearTimeout(heroTimerRef.current); heroTimerRef.current = null; }
          }}
          onMouseLeave={() => {
            isHoveredRef.current = false;
            startHeroTimer();
          }}
        >
          <div
            className="flex h-full min-h-0"
            style={{
              transform: isPeekMode
                ? `translateX(calc(${INIT_OFFSET}% - ${heroSlide * SLOT_W}%))`
                : `translateX(-${heroSlide * 100}%)`,
              transition: heroAnimate
                ? `transform ${HERO_TRANSFORM_MS}ms cubic-bezier(0.45, 0, 0.2, 1)`
                : 'none',
            }}
          >
            {extSlides.map((baseSlide, idx) => {
              const slideView =
                heroNarrowViewport && (baseSlide as any)._phoneMapped
                  ? (baseSlide as any)._phoneMapped
                  : baseSlide;
              const isLight = !!(slideView as any).textLight;
              const heroFullImageLayout =
                slideView.layout === 'hero-full-image' && Boolean((slideView as any).image);
              const apklikaceVideoLayout = slideView.layout === 'aplikace-video';
              const heroFanCovers: string[] = Array.isArray((slideView as any).heroFanCovers)
                ? (slideView as any).heroFanCovers
                : [];
              const heroVideoSrc: string = typeof (slideView as any).heroVideo === 'string' ? (slideView as any).heroVideo : '';
              const heroVideoMp4Src: string = typeof (slideView as any).heroVideoMp4 === 'string' ? (slideView as any).heroVideoMp4 : '';
              const leftImageHasVideo = slideView.layout === 'left-image' && !heroFanCovers.length && Boolean(heroVideoSrc);
              const leftImageHasVisual = Boolean((slideView as any).image) || heroFanCovers.length > 0 || leftImageHasVideo;
              const leftVideoBleed = leftImageHasVideo && (slideView as any).heroVideoFit === 'bleed';
              /* 'cover': video vyplní celý sloupec od okraje k okraji (ořez), na úzkém displeji se zobrazí celé (jako bleed). */
              const leftVideoCover = leftImageHasVideo && (slideView as any).heroVideoFit === 'cover';
              const leftVideoEdge = leftVideoBleed || leftVideoCover;
              const heroImageBg: string | undefined =
                typeof (slideView as any).imageBg === 'string' && (slideView as any).imageBg.trim()
                  ? (slideView as any).imageBg.trim()
                  : undefined;
              const leftImageBleed =
                slideView.layout === 'left-image' &&
                leftImageHasVisual &&
                (!!(slideView as any).imageEdgeToEdge || leftVideoEdge);
              const leftImageWithPhoto =
                slideView.layout === 'left-image' && leftImageHasVisual;
              const heroBackdrop = (slideView as any).heroBackdrop as PaperVariant | undefined;
              const leftImageColPct = clampHeroImageColumnPercent((slideView as any).imageColumnPercent);
              const heroAccent = (slideView as any).heroTextColor as string | undefined;
              const heroAlignStart = (slideView as any).heroTextAlign === 'start';
              const accentForUi = !isLight && heroAccent ? heroAccent : undefined;
              const textWrapStyle: React.CSSProperties | undefined = accentForUi ? { color: accentForUi } : undefined;
              const booksFanZOrderNorm = normalizeHeroBooksFanZOrder((slideView as any).booksFanZOrder);
              const booksGridRotationSeed = normalizeTitlePlayfulSeed((slideView as any).titlePlayfulSeed);
              const slideIsBooksFan = (slideView as any).layout === 'books-fan';
              const slideIsBooksFanBelow = (slideView as any).layout === 'books-fan-below';
              const slideIsBooksFanAbove = (slideView as any).layout === 'books-fan-above';
              const slideIsBooksFanStacked = slideIsBooksFanBelow || slideIsBooksFanAbove;
              const booksFanTextColCenter =
                (slideIsBooksFan || slideIsBooksFanStacked) &&
                (slideView as any).heroImageColumnAlign === 'center';
              const collageOx = clampHeroBooksFanCollageOffsetXPx((slideView as any).booksFanCollageOffsetXPx);
              const collageOy = clampHeroBooksFanCollageOffsetYPx(
                (slideView as any).booksFanCollageOffsetYPx ?? (slideView as any).booksFanBelowLiftPx,
              );
              const collageTransformBelow = `translate(${collageOx}px, ${-collageOy}px)`;
              const collageTransformAbove = `translate(${collageOx}px, ${collageOy}px)`;
              /** extSlides[0] = klon poslednÃ­ho; [1],[2] = prvnÃ­ dva viditelnÃ© slidery nahoÅ™e. */
              const heroSlideImagePriority = idx === 1 || idx === 2;
              const heroCoverHex = heroSurfaceHexFromSlide(slideView as any);
              const heroCoverShadowFull = heroBookCoverShadowFilter(heroCoverHex);
              /** BoÄnÃ­ peek: bez kliku. */
              const heroPeekSideCard = isPeekMode && idx !== heroSlide;
              /**
               * BoÄnÃ­ peek = jen barevnÃ¡ plocha, kromÄ› slidu kterÃ½ prÃ¡vÄ› odjÃ­Å¾dÃ­ ze stÅ™edu â€” u nÄ›j nechat obsah,
               * aÅ¥ motion stihne opacity fade (jinak okamÅ¾itÃ½ placeholder = â€žskokâ€œ).
               */
              const heroPeekPlaceholderOnly =
                heroPeekSideCard && !(heroAnimate && heroSlideOutgoing === idx);
              const heroSlideContentAnimate =
                heroNarrowViewport
                  ? idx === heroSlide
                    ? { opacity: 1 }
                    : heroAnimate
                      ? { opacity: 0 }
                      : { opacity: 1 }
                  : idx === heroSlide
                    ? { opacity: 1, y: 0 }
                    : heroAnimate
                      ? { opacity: 0, y: 12 }
                      : { opacity: 1, y: 0 };
              return (
              <div
                key={idx}
                data-hero-idx={idx}
                className={`@container ${slideView.bg} relative flex h-full min-h-0 max-h-full flex-shrink-0 flex-col ${
                  slideIsBooksFan || slideIsBooksFanStacked ? 'overflow-visible' : 'overflow-hidden'
                } ${heroPeekSideCard ? 'cursor-default' : 'cursor-pointer'} ${isLight ? 'text-white' : 'text-[#001161]'} ${
                  heroFullImageLayout || apklikaceVideoLayout
                    ? 'p-0'
                    : leftVideoEdge
                      ? /* Video přes celou plochu (T-658): žádný padding slidu, sloupce přesně podle imageColumnPercent. */
                        '@max-[767px]:px-0 @max-[767px]:pt-6 @max-[767px]:pb-0 @min-[768px]:p-0'
                    : leftImageBleed
                      ? /* Bleed desktop: pl-8; na ÃºzkÃ©m viewportu Å¾Ã¡dnÃ½ horizontÃ¡lnÃ­ padding â€” jinak â€žÄervenÃ½ pruhâ€œ vlevo u fotky. */
                        '@max-[767px]:px-0 @max-[767px]:pt-6 @max-[767px]:pb-0 @min-[768px]:py-0 @min-[768px]:pl-8 @min-[768px]:pr-0'
                      : slideIsBooksFan
                        ? 'py-0 pl-8 pr-0'
                        : slideIsBooksFanBelow
                          ? 'px-0 pb-0 pt-3 md:px-0 md:pb-0 md:pt-4'
                          : slideIsBooksFanAbove
                            ? 'px-0 pt-0 pb-3 md:px-0 md:pt-0 md:pb-4'
                            : leftImageWithPhoto && !leftImageBleed
                              ? '@max-[719px]:px-0 @max-[719px]:pb-0 @max-[719px]:pt-6 @min-[720px]:px-6 @min-[720px]:py-6 md:px-8 md:py-7'
                              : 'px-6 py-6 md:px-8 md:py-7'
                }`}
                style={{
                  ...(isPeekMode
                    ? { width: `${SLIDE_W}%`, marginRight: `${GAP_W}%`, borderRadius: '35px' }
                    : { width: '100%' }),
                  ...((slideView as any).bgStyle ? { backgroundColor: (slideView as any).bgStyle } : {}),
                }}
                onClick={() => {
                  if (heroPeekSideCard) return;
                  const href = String((slideView as any).link || '').trim();
                  if (!href) return;
                  if (/^https?:\/\//i.test(href)) window.open(href, '_blank', 'noopener,noreferrer');
                  else if (href.startsWith('mailto:') || href.startsWith('tel:')) window.location.href = href;
                  else navigate(href);
                }}
              >
                {heroBackdrop && !heroPeekPlaceholderOnly ? <LaioutPaperCanvas variant={heroBackdrop} /> : null}
                <motion.div
                  className={`flex min-h-0 min-w-0 flex-1 flex-col ${
                    slideIsBooksFan || slideIsBooksFanStacked ? 'overflow-visible' : ''
                  } ${heroBackdrop ? 'relative z-10' : ''}`}
                  style={heroBackdrop ? { textShadow: '0 2px 22px rgba(0,0,0,0.55), 0 1px 3px rgba(0,0,0,0.35)' } : undefined}
                  initial={false}
                  animate={heroSlideContentAnimate}
                  transition={{ duration: HERO_CONTENT_FADE_MS / 1000, ease: [0.45, 0, 0.2, 1] }}
                >
                {heroPeekPlaceholderOnly ? (
                  <div className="min-h-0 flex-1 shrink-0 select-none" aria-hidden />
                ) : (
                <>
                {slideView.layout === 'webinar' ? (
                  /* Webinář (živě / za chvíli): název + přednášející + CTA vlevo, velký náhled vpravo. */
                  (() => {
                    const w = (slideView as any)._webinar;
                    const live = Boolean((slideView as any)._isLive);
                    const full = String(w?.title || slideView.subtitle || '');
                    const cut = full.indexOf(':');
                    const head = cut > 0 ? full.slice(0, cut).trim() : full;
                    const rest = cut > 0 ? full.slice(cut + 1).trim() : '';
                    const goLive = (e: React.MouseEvent) => {
                      e.stopPropagation();
                      navigate(live ? `/webinar/${w?.slug || w?.id}/live` : `/webinar/${w?.slug || w?.id}`);
                    };
                    return (
                      <div className="z-10 flex min-h-0 min-w-0 flex-1 flex-col items-center justify-center gap-3 font-['Fenomen_Sans',sans-serif] md:flex-row md:gap-6">
                        <div className="flex min-w-0 flex-col items-center justify-center px-12 text-center md:min-h-0 md:flex-1 md:items-start md:px-0 md:pl-10 md:pr-4 md:text-left">
                          <span className="mb-2 inline-flex items-center gap-2 rounded-[8px] md:mb-4 bg-[#ff3b30] px-3 py-1.5 text-[12px] font-extrabold uppercase tracking-[0.12em] text-white md:text-[13px]">
                            <span className="relative flex h-2.5 w-2.5">
                              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-white opacity-80" />
                              <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-white" />
                            </span>
                            {live ? 'Živě' : 'Začíná za chvíli'}
                          </span>
                          <h2 className="mb-1 text-[22px] font-bold leading-[1.08] md:mb-2 tracking-[-0.01em] text-white md:text-[36px] xl:text-[44px]">
                            {head}
                          </h2>
                          {rest && (
                            <p className="mb-3 hidden max-w-[34rem] text-[14px] md:block leading-snug text-white/75 md:text-[17px] xl:text-[19px]">{rest}</p>
                          )}
                          {w?.lecturer && (
                            <p className="mb-3 text-[12.5px] font-bold text-[#ffdd00] md:mb-5 md:text-[14px]">{w.lecturer}</p>
                          )}
                          {!live && (
                            <div className="mb-5 flex items-end gap-1.5">
                              {[
                                { v: webinarCountdown.hours, l: 'h' },
                                { v: webinarCountdown.minutes, l: 'min' },
                              ].map(({ v, l }, i) => (
                                <React.Fragment key={l}>
                                  {i > 0 && <span className="pb-3 text-[20px] font-thin text-white/25">:</span>}
                                  <div className="flex flex-col items-center">
                                    <div className="flex h-[44px] w-[52px] items-center justify-center rounded-xl bg-white/12">
                                      <span className="text-[22px] font-black leading-none tabular-nums text-white">{String(v).padStart(2, '0')}</span>
                                    </div>
                                    <span className="mt-1 text-[9px] font-bold uppercase tracking-wide text-white/45">{l}</span>
                                  </div>
                                </React.Fragment>
                              ))}
                            </div>
                          )}
                          <button
                            type="button"
                            onClick={goLive}
                            className="inline-flex items-center gap-2 whitespace-nowrap rounded-xl bg-[#ffdd00] px-4 py-2.5 text-[14px] md:px-5 md:py-3 font-extrabold text-[#001161] transition hover:scale-[1.03] active:scale-95 md:text-[16px]"
                          >
                            {live ? 'Vstoupit do vysílání' : 'Přihlásit se'} <span aria-hidden>→</span>
                          </button>
                        </div>
                        <div className="relative flex w-[58%] max-w-[240px] shrink-0 items-center justify-center md:h-full md:w-[46%] md:max-w-none">
                          <div
                            className="relative w-full max-w-[520px] cursor-pointer"
                            style={{ transform: 'rotate(2deg)' }}
                            onClick={goLive}
                          >
                            <div className="absolute inset-0 rounded-[22px] bg-[#ff3b30]" style={{ transform: 'rotate(-6deg) translate(4%, 6%)' }} />
                            <div className="relative overflow-hidden rounded-[22px] border-[6px] border-white bg-white shadow-[0_24px_60px_-12px_rgba(0,0,0,0.55)]">
                              <img
                                src={(slideView as any).image}
                                alt={full}
                                className="block aspect-video w-full object-cover"
                                loading={heroSlideImagePriority ? 'eager' : 'lazy'}
                              />
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })()
                ) : (slideView as any).layout === 'books-fan-above' ? (
                  /* â”€â”€ ObÃ¡lky nahoÅ™e + text pod: na ÃºzkÃ©m slidu pod sebou bez pÅ™ekryvu; na Å¡irokÃ©m pÅ¯vodnÃ­ pÅ™ekryv. */
                  <div className="relative z-10 h-full min-h-0 w-full flex-1 overflow-visible">
                    <div className="flex h-full min-h-0 flex-col gap-2 overflow-hidden px-3 pt-2 @min-[680px]:hidden">
                      <div
                        className="relative z-10 flex shrink-0 justify-center px-0 pt-1"
                        style={{ transform: collageTransformAbove }}
                      >
                        <HeroBooksFanCovers
                          books={((slideView as any).books as { id: string; name: string; image: string }[]) || []}
                          arrangement={(slideView as any).booksFanArrangement}
                          gapPx={(slideView as any).booksFanGapPx}
                          scalePct={(slideView as any).booksFanScalePct}
                          coverShadow={heroCoverShadowFull}
                          variant="catalog"
                          navigate={navigate}
                          priorityImageLoading={heroSlideImagePriority}
                          fanZOrder={booksFanZOrderNorm}
                          gridRotationSeed={booksGridRotationSeed}
                          maxItems={5}
                          showEmptyHint={Boolean((slideView as any).booksFanShowEmptyHint)}
                          emptyHint={
                            <>
                              Vyberte produkty ve vizuÃ¡lnÃ­m editoru nebo doplÅˆte ID v kolekci Hero slidy (max. 6 titulÅ¯;
                              bez obÃ¡lky se zobrazÃ­ placeholder).
                            </>
                          }
                        />
                      </div>
                      <div
                        className={`relative z-0 flex min-h-0 flex-1 flex-col overflow-hidden px-2 pb-3 ${
                          booksFanTextColCenter ? 'items-center text-center' : 'items-start text-left'
                        }`}
                        style={textWrapStyle}
                      >
                        <CmsHeroOrderedBlocks
                          slide={slideView as any}
                          variant="centerBelow"
                          heroAlignStart={!booksFanTextColCenter}
                          isLight={isLight}
                          accentForUi={accentForUi}
                          navigate={navigate}
                        />
                      </div>
                    </div>
                    <div className="relative hidden h-full min-h-0 w-full flex-1 flex-col overflow-visible @min-[680px]:flex">
                      <div
                        className="absolute inset-x-0 top-0 z-20 flex min-w-0 items-start justify-center overflow-x-auto overflow-y-visible px-0 pt-2 md:pt-3"
                        style={{
                          minHeight: heroBooksFanBelowShelfMinPx((slideView as any).booksFanBelowShelfPercent),
                          paddingBottom: heroBooksFanBelowCollageTopBleedPx(collageOy),
                        }}
                      >
                        <div
                          className="flex w-full max-w-none justify-center"
                          style={{ transform: collageTransformAbove }}
                        >
                          <HeroBooksFanCovers
                            books={((slideView as any).books as { id: string; name: string; image: string }[]) || []}
                            arrangement={(slideView as any).booksFanArrangement}
                            gapPx={(slideView as any).booksFanGapPx}
                            scalePct={(slideView as any).booksFanScalePct}
                            coverShadow={heroCoverShadowFull}
                            variant="catalog"
                            navigate={navigate}
                            priorityImageLoading={heroSlideImagePriority}
                            fanZOrder={booksFanZOrderNorm}
                            gridRotationSeed={booksGridRotationSeed}
                            showEmptyHint={Boolean((slideView as any).booksFanShowEmptyHint)}
                            emptyHint={
                              <>
                                Vyberte produkty ve vizuÃ¡lnÃ­m editoru nebo doplÅˆte ID v kolekci Hero slidy (max. 6 titulÅ¯;
                                bez obÃ¡lky se zobrazÃ­ placeholder).
                              </>
                            }
                          />
                        </div>
                      </div>
                      <div
                        className={`relative z-0 mt-auto flex flex-col overflow-visible px-6 pb-3 pt-1 md:px-8 md:pb-4 ${
                          booksFanTextColCenter ? 'items-center text-center' : 'items-start text-left'
                        }`}
                        style={textWrapStyle}
                      >
                        <CmsHeroOrderedBlocks
                          slide={slideView as any}
                          variant="centerBelow"
                          heroAlignStart={!booksFanTextColCenter}
                          isLight={isLight}
                          accentForUi={accentForUi}
                          navigate={navigate}
                        />
                      </div>
                    </div>
                  </div>
                ) : (slideView as any).layout === 'books-fan-below' ? (
                  /* â”€â”€ Text + obÃ¡lky pod: ÃºzkÃ½ slide = sloupec bez pÅ™ekryvu; Å¡irokÃ½ = pÅ™ekryv jako dÅ™Ã­v. */
                  <div className="relative z-10 h-full min-h-0 w-full flex-1 overflow-visible">
                    <div className="flex h-full min-h-0 flex-col gap-2 overflow-hidden px-3 pt-2 @min-[680px]:hidden">
                      <div
                        className={`relative z-0 flex min-h-0 flex-1 flex-col overflow-hidden px-2 pb-1 ${
                          booksFanTextColCenter ? 'items-center text-center' : 'items-start text-left'
                        }`}
                        style={textWrapStyle}
                      >
                        <CmsHeroOrderedBlocks
                          slide={slideView as any}
                          variant="centerBelow"
                          heroAlignStart={!booksFanTextColCenter}
                          isLight={isLight}
                          accentForUi={accentForUi}
                          navigate={navigate}
                        />
                      </div>
                      <div
                        className="relative z-10 flex shrink-0 justify-center px-1 pb-2"
                        style={{ transform: collageTransformBelow }}
                      >
                        <HeroBooksFanCovers
                          books={((slideView as any).books as { id: string; name: string; image: string }[]) || []}
                          arrangement={(slideView as any).booksFanArrangement}
                          gapPx={(slideView as any).booksFanGapPx}
                          scalePct={(slideView as any).booksFanScalePct}
                          coverShadow={heroCoverShadowFull}
                          variant="catalog"
                          navigate={navigate}
                          priorityImageLoading={heroSlideImagePriority}
                          fanZOrder={booksFanZOrderNorm}
                          gridRotationSeed={booksGridRotationSeed}
                          maxItems={5}
                          showEmptyHint={Boolean((slideView as any).booksFanShowEmptyHint)}
                          emptyHint={
                            <>
                              Vyberte produkty ve vizuÃ¡lnÃ­m editoru nebo doplÅˆte ID v kolekci Hero slidy (max. 6 titulÅ¯;
                              bez obÃ¡lky se zobrazÃ­ placeholder).
                            </>
                          }
                        />
                      </div>
                    </div>
                    <div className="relative hidden h-full min-h-0 w-full flex-1 overflow-visible @min-[680px]:block">
                      <div
                        className={`relative z-0 flex flex-col overflow-visible px-6 pb-1 pt-3 md:px-8 md:pt-4 ${
                          booksFanTextColCenter ? 'items-center text-center' : 'items-start text-left'
                        }`}
                        style={textWrapStyle}
                      >
                        <CmsHeroOrderedBlocks
                          slide={slideView as any}
                          variant="centerBelow"
                          heroAlignStart={!booksFanTextColCenter}
                          isLight={isLight}
                          accentForUi={accentForUi}
                          navigate={navigate}
                        />
                      </div>
                      <div
                        className="absolute inset-x-0 bottom-0 z-20 flex min-w-0 items-end justify-center overflow-hidden px-0 pb-2 md:pb-3"
                        style={{
                          minHeight: heroBooksFanBelowShelfMinPx((slideView as any).booksFanBelowShelfPercent),
                          paddingTop: heroBooksFanBelowCollageTopBleedPx(collageOy),
                        }}
                      >
                        <div
                          className="flex w-full max-w-none justify-center"
                          style={{ transform: collageTransformBelow }}
                        >
                          <HeroBooksFanCovers
                            books={((slideView as any).books as { id: string; name: string; image: string }[]) || []}
                            arrangement={(slideView as any).booksFanArrangement}
                            gapPx={(slideView as any).booksFanGapPx}
                            scalePct={(slideView as any).booksFanScalePct}
                            coverShadow={heroCoverShadowFull}
                            variant="catalog"
                            navigate={navigate}
                            priorityImageLoading={heroSlideImagePriority}
                            fanZOrder={booksFanZOrderNorm}
                            gridRotationSeed={booksGridRotationSeed}
                            showEmptyHint={Boolean((slideView as any).booksFanShowEmptyHint)}
                            emptyHint={
                              <>
                                Vyberte produkty ve vizuÃ¡lnÃ­m editoru nebo doplÅˆte ID v kolekci Hero slidy (max. 6 titulÅ¯;
                                bez obÃ¡lky se zobrazÃ­ placeholder).
                              </>
                            }
                          />
                        </div>
                      </div>
                    </div>
                  </div>
                ) : (slideView as any).layout === 'books-fan' ? (
                  /* â”€â”€ Text + obÃ¡lky: ÃºzkÃ½ slide = celÃ¡ Å¡Ã­Å™ka textu pak kolÃ¡Å¾; od ~720px dva sloupce. */
                  <div
                    className="z-10 flex min-h-0 min-w-0 flex-1 flex-col gap-4 overflow-x-hidden overflow-y-visible px-3 py-4 @min-[720px]:grid @min-[720px]:h-full @min-[720px]:grid-rows-1 @min-[720px]:gap-0 @min-[720px]:overflow-visible @min-[720px]:px-0 @min-[720px]:py-0"
                    style={{
                      gridTemplateColumns: `minmax(0, 1fr) ${clampHeroBooksFanColumnPercent((slideView as any).booksFanColumnPercent)}%`,
                    }}
                  >
                    <div
                      className={`relative z-0 flex min-h-0 min-w-0 flex-1 flex-col justify-start overflow-hidden @min-[720px]:justify-center @min-[720px]:py-8 @min-[720px]:pb-3 @min-[720px]:pl-0 @min-[720px]:pr-5 ${
                        booksFanTextColCenter ? 'items-center' : 'items-start'
                      }`}
                      style={textWrapStyle}
                    >
                      <CmsHeroOrderedBlocks
                        slide={slideView as any}
                        variant="booksFan"
                        heroAlignStart={false}
                        leftImageTextCenter={booksFanTextColCenter}
                        isLight={isLight}
                        accentForUi={accentForUi}
                        navigate={navigate}
                      />
                    </div>
                    <div className="relative z-10 flex w-full shrink-0 justify-center overflow-x-auto overflow-y-visible px-1 pb-1 @min-[720px]:h-full @min-[720px]:min-h-0 @min-[720px]:min-w-0 @min-[720px]:items-center @min-[720px]:justify-center @min-[720px]:px-0 @min-[720px]:py-0">
                      <div style={{ transform: collageTransformBelow }}>
                        <HeroBooksFanCovers
                          books={((slideView as any).books as { id: string; name: string; image: string }[]) || []}
                          arrangement={(slideView as any).booksFanArrangement}
                          gapPx={(slideView as any).booksFanGapPx}
                          scalePct={(slideView as any).booksFanScalePct}
                          coverShadow={heroCoverShadowFull}
                          variant="catalog"
                          navigate={navigate}
                          priorityImageLoading={heroSlideImagePriority}
                          fanZOrder={booksFanZOrderNorm}
                          gridRotationSeed={booksGridRotationSeed}
                          maxItems={5}
                          showEmptyHint={Boolean((slideView as any).booksFanShowEmptyHint)}
                          emptyHint={
                            <>
                              Vyberte produkty ve vizuÃ¡lnÃ­m editoru nebo doplÅˆte ID v kolekci Hero slidy (max. 6 titulÅ¯;
                              bez obÃ¡lky se zobrazÃ­ placeholder).
                            </>
                          }
                        />
                      </div>
                    </div>
                  </div>
                ) : apklikaceVideoLayout ? (
                  <div className="absolute inset-0 z-10 overflow-hidden">
                    <HeroAplikaceVideoBackground
                      video={(slideView as any).heroVideo}
                      poster={(slideView as any).heroVideoPoster}
                      playbackRate={(slideView as any).heroVideoPlaybackRate}
                      priority={heroSlideImagePriority}
                      coverScale={HERO_APLIKACE_CATALOG_COVER_SCALE}
                    />
                    <div className="absolute inset-0 z-10 flex items-center justify-center px-4">
                      <div className="flex flex-col items-center">
                        <HeroAplikaceVideoTitle
                          compact
                          line1={slideView.title || 'Nová aplikace'}
                          line2={(slideView as any).subtitle || 'Vividbooks'}
                        />
                        <HeroSlideCtaButton
                          slide={{
                            ctaLabel:
                              typeof (slideView as any).ctaLabel === 'string' &&
                              (slideView as any).ctaLabel.trim()
                                ? (slideView as any).ctaLabel.trim()
                                : 'Dozvědět se, co je nového',
                            ctaLink: (slideView as any).ctaLink,
                            link: (slideView as any).link || '/aplikace',
                          }}
                          navigate={navigate}
                          align="center"
                          isLight
                          large
                          wrapClassName="mt-[42px] flex w-full max-w-4xl justify-center"
                        />
                      </div>
                    </div>
                  </div>
                ) : heroFullImageLayout ? (
                  /* â”€â”€ Fullscreen fotka + text v zaoblenÃ½ch kartÃ¡ch (sklo). */
                  <div className="relative z-10 h-full min-h-0 w-full flex-1 overflow-hidden">
                    <img
                      src={(slideView as any).image}
                      alt={slideView.title}
                      className="pointer-events-none absolute inset-0 z-0 size-full object-cover"
                      loading={heroSlideImagePriority ? 'eager' : 'lazy'}
                      ref={(imgEl) => { if (imgEl) imgEl.fetchPriority = heroSlideImagePriority ? 'high' : 'low'; }}
                      style={heroLeftImageImgStyle(
                        (slideView as any).heroImageScalePct,
                        (slideView as any).heroImagePosXPct,
                        (slideView as any).heroImagePosYPct,
                      )}
                    />
                    <div
                      className={`relative z-10 flex h-full min-h-0 w-full flex-col justify-center overflow-hidden px-4 py-3 md:px-7 md:py-5 ${
                        (slideView as any).heroImageColumnAlign === 'center' ? 'items-center' : 'items-start'
                      }`}
                      style={textWrapStyle}
                    >
                      <CmsHeroOrderedBlocks
                        slide={slideView as any}
                        variant="fullImage"
                        heroAlignStart={heroAlignStart}
                        isLight={isLight}
                        accentForUi={accentForUi}
                        navigate={navigate}
                      />
                    </div>
                  </div>
                ) : slideView.layout === 'left-image' && leftImageHasVisual ? (
                  heroNarrowViewport ? (
                    /* ÃšzkÃ½ viewport: pÅ™esnÄ› Â½ text (plnÃ¡ barva slidu) + Â½ fotka na Å¡Ã­Å™ku; ve spodnÃ­ zÃ³nÄ› cover se stÅ™edem ve svislÃ© ose â†’ oÅ™ez nahoÅ™e i dole. */
                    <div className="z-10 flex h-full min-h-0 min-w-0 w-full flex-1 flex-col overflow-hidden">
                      <div
                        className={`flex min-h-0 min-w-0 flex-1 basis-0 flex-col justify-center overflow-y-auto overscroll-y-contain px-5 py-3 ${
                          (slideView as any).heroImageColumnAlign === 'center'
                            ? 'items-center text-center'
                            : 'items-start text-left'
                        }`}
                        style={textWrapStyle}
                      >
                        <CmsHeroOrderedBlocks
                          slide={slideView as any}
                          variant="leftImage"
                          heroAlignStart={false}
                          leftImageTextCenter={(slideView as any).heroImageColumnAlign === 'center'}
                          isLight={isLight}
                          accentForUi={accentForUi}
                          navigate={navigate}
                        />
                        {(slideView as any).heroBubblesLayout === 'text' && (
                          <HeroBubblesOverlay bubbles={(slideView as any).heroBubbles} inText />
                        )}
                      </div>
                      <div className={`relative min-h-0 min-w-0 basis-0 overflow-hidden ${heroFanCovers.length ? 'flex-[0.8]' : 'flex-1'}`}>
                        {heroFanCovers.length ? (
                          <HeroRotatingFan covers={heroFanCovers} compact active={idx === heroSlide} priority={heroSlideImagePriority} />
                        ) : leftImageHasVideo ? (
                          <HeroLeftVideo webm={heroVideoSrc} mp4={heroVideoMp4Src} poster={slideView.image} alt={slideView.title} active={idx === heroSlide} once={Boolean((slideView as any).heroSlideSeconds)} fill={!leftVideoEdge} bleed={leftVideoBleed} cover={leftVideoCover} bg={heroImageBg} />
                        ) : !(slideView as any).heroLive ? (
                          <img
                            src={slideView.image}
                            alt={slideView.title}
                            className="absolute inset-0 size-full object-cover"
                            loading={heroSlideImagePriority ? 'eager' : 'lazy'}
                            ref={(imgEl) => { if (imgEl) imgEl.fetchPriority = heroSlideImagePriority ? 'high' : 'low'; }}
                            style={heroLeftImageImgStyle(
                              (slideView as any).heroImageScalePct,
                              (slideView as any).heroImagePosXPct,
                              50,
                            )}
                          />
                        ) : null}
                        {(slideView as any).heroLive && !heroFanCovers.length && !leftImageHasVideo ? (
                          <HeroLiveImage kind={(slideView as any).heroLive} image={slideView.image} alt={slideView.title} bg={(slideView as any).bg} />
                        ) : null}
                        {typeof (slideView as any).heroLottie === 'string' && (slideView as any).heroLottie.trim() ? (
                          <HeroLottieOverlay
                            src={(slideView as any).heroLottie.trim()}
                            posXPct={(slideView as any).heroImagePosXPct}
                            posYPct={50}
                          />
                        ) : null}
                        {(slideView as any).heroBubblesLayout !== 'text' && (
                          <HeroBubblesOverlay bubbles={(slideView as any).heroBubbles} narrow />
                        )}
                      </div>
                    </div>
                  ) : (
                    /* â”€â”€ Text + obrÃ¡zek: ÃºzkÃ½ kontejner = text nahoÅ™e + fotka dole; od Å¡Ã­Å™ky kontejneru slidu (viz HERO_LEFT_IMAGE_SIDE_BY_SIDE_MIN_CONTAINER_PX) text vlevo | obrÃ¡zek vpravo. */
                    <div
                      className="z-10 flex h-full min-h-0 min-w-0 w-full flex-1 flex-col gap-2 overflow-x-visible overflow-y-visible @min-[720px]:grid @min-[720px]:grid-rows-1 @min-[720px]:gap-0 @min-[720px]:overflow-hidden"
                      style={{ gridTemplateColumns: `minmax(0, 1fr) ${leftImageColPct}%` }}
                    >
                      <div
                        className={`flex min-w-0 shrink-0 flex-col justify-center px-5 pt-3 pb-1 @min-[720px]:min-h-0 @min-[720px]:overflow-hidden @min-[720px]:basis-auto @min-[720px]:px-6 @min-[720px]:pl-4 @min-[720px]:pr-6 ${leftImageBleed ? '@min-[720px]:py-8' : '@min-[720px]:pb-3'} ${leftVideoEdge ? '@min-[768px]:pl-12 @min-[768px]:pr-8' : ''}`}
                        style={textWrapStyle}
                      >
                        <CmsHeroOrderedBlocks
                          slide={slideView as any}
                          variant="leftImage"
                          heroAlignStart={false}
                          leftImageTextCenter={(slideView as any).heroImageColumnAlign === 'center'}
                          isLight={isLight}
                          accentForUi={accentForUi}
                          navigate={navigate}
                        />
                        {(slideView as any).heroBubblesLayout === 'text' && (
                          <HeroBubblesOverlay bubbles={(slideView as any).heroBubbles} inText />
                        )}
                      </div>
                      <div
                        className={`relative min-h-[96px] w-full min-w-0 flex-1 basis-0 self-stretch overflow-hidden @max-[719px]:rounded-none @min-[720px]:flex-none @min-[720px]:h-full @min-[720px]:min-h-0 @min-[720px]:min-w-0 @min-[720px]:w-full @min-[720px]:self-stretch @min-[720px]:rounded-2xl @min-[720px]:m-0 ${
                          leftImageBleed ? '@min-[720px]:rounded-none' : ''
                        }`}
                      >
                        {heroFanCovers.length ? (
                          <HeroRotatingFan covers={heroFanCovers} active={idx === heroSlide} priority={heroSlideImagePriority} />
                        ) : leftImageHasVideo ? (
                          <HeroLeftVideo webm={heroVideoSrc} mp4={heroVideoMp4Src} poster={slideView.image} alt={slideView.title} active={idx === heroSlide} once={Boolean((slideView as any).heroSlideSeconds)} bleed={leftVideoBleed} cover={leftVideoCover} bg={heroImageBg} />
                        ) : !(slideView as any).heroLive ? (
                          <img
                            src={slideView.image}
                            alt={slideView.title}
                            className="absolute inset-0 size-full"
                            loading={heroSlideImagePriority ? 'eager' : 'lazy'}
                            ref={(imgEl) => { if (imgEl) imgEl.fetchPriority = heroSlideImagePriority ? 'high' : 'low'; }}
                            style={heroLeftImageImgStyle(
                              (slideView as any).heroImageScalePct,
                              (slideView as any).heroImagePosXPct,
                              (slideView as any).heroImagePosYPct,
                            )}
                          />
                        ) : null}
                        {(slideView as any).heroLive && !heroFanCovers.length && !leftImageHasVideo ? (
                          <HeroLiveImage kind={(slideView as any).heroLive} image={slideView.image} alt={slideView.title} bg={(slideView as any).bg} />
                        ) : null}
                        {typeof (slideView as any).heroLottie === 'string' && (slideView as any).heroLottie.trim() ? (
                          <HeroLottieOverlay
                            src={(slideView as any).heroLottie.trim()}
                            posXPct={(slideView as any).heroImagePosXPct}
                            posYPct={(slideView as any).heroImagePosYPct}
                          />
                        ) : null}
                        {(slideView as any).heroBubblesLayout !== 'text' && (
                          <HeroBubblesOverlay
                            bubbles={(slideView as any).heroBubbles}
                            row={(slideView as any).heroBubblesLayout === 'row'}
                          />
                        )}
                      </div>
                    </div>
                  )
                ) : (
                  /* â”€ Centered text layout (default) â”€â”€
                     VnÄ›jÅ¡Ã­ Å™Ã¡dek centruje blok svisle; uvnitÅ™ max-h-full bez internÃ­ho scrollu.
                     `heroTextAlign === 'start'` = text vlevo bez obrÃ¡zku (vizuÃ¡lnÃ­ editor). */
                  <div
                    className={`z-10 flex min-h-0 min-w-0 w-full flex-1 flex-col overflow-hidden px-2 py-1 ${
                      heroAlignStart ? 'items-start justify-center md:pl-4' : 'items-center justify-center'
                    }`}
                  >
                    <div
                      className={`flex max-h-full min-h-0 w-full flex-col overflow-hidden py-1 ${
                        heroAlignStart ? 'max-w-4xl items-start text-left' : 'items-center text-center'
                      }`}
                      style={textWrapStyle}
                    >
                      <CmsHeroOrderedBlocks
                        slide={slideView as any}
                        variant="center"
                        heroAlignStart={heroAlignStart}
                        isLight={isLight}
                        accentForUi={accentForUi}
                        navigate={navigate}
                      />
                    </div>
                  </div>
                )}
                </>
                )}
                </motion.div>
              </div>
              );
            })}
          </div>

          {/* Okno ~768–1020 px s postranním menu: slide „text + obrázek“ se skládá (text nahoře, obrázek dole)
              → u něj šipky dolů k obrázku, ať nezakrývají text. Ostatní slidy mají šipky uprostřed. */}
          <button
            type="button"
            aria-label="Předchozí slide"
            onClick={(e) => {
              e.stopPropagation();
              goToSlide(heroSlide - 1);
            }}
            className={`absolute left-2 top-1/2 z-30 flex size-10 -translate-y-1/2 ${arrowsLow} cursor-pointer items-center justify-center rounded-full border border-[#001161]/10 bg-white/90 shadow-md transition-all hover:bg-white active:scale-90 md:left-3`}
          >
            <svg className="size-5 text-[#001161]" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M15 19l-7-7 7-7" />
            </svg>
          </button>
          <button
            type="button"
            aria-label="Následující slide"
            onClick={(e) => {
              e.stopPropagation();
              goToSlide(heroSlide + 1);
            }}
            className={`absolute right-2 top-1/2 z-30 flex size-10 -translate-y-1/2 ${arrowsLow} cursor-pointer items-center justify-center rounded-full border border-[#001161]/10 bg-white/90 shadow-md transition-all hover:bg-white active:scale-90 md:right-3`}
          >
            <svg className="size-5 text-[#001161]" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M9 5l7 7-7 7" />
            </svg>
          </button>
        </div>
      </div>
      ) : showHeroSliderSkeleton ? (
      <CatalogHeroSliderSkeleton
        isPeekMode={isPeekMode}
        slideWPercent={SLIDE_W}
        gapWPercent={GAP_W}
        surfaceHex={CATALOG_HERO_LOADER_SURFACE_HEX}
      />
      ) : null}

      {/* Bobánek s nejbližším webinářem (nebo vlastním upozorněním z CMS) pod sliderem. */}
      {!isDistributorMode && (nextWebinarForBobanak || customBobanak) && (
      <div className="flex justify-center px-4 mt-5 mb-1">
        <div
          className="inline-flex items-center gap-3 bg-[#FEF0E4] border border-[#F4C49E] text-[#001161] rounded-2xl px-5 py-2.5 shadow-sm cursor-pointer hover:shadow-md transition-shadow"
          style={{ transform: 'rotate(-1.5deg)' }}
          onClick={() => {
            if (customBobanak?.link) navigate(customBobanak.link);
            else if (nextWebinarForBobanak) navigate(`/webinar/${nextWebinarForBobanak.w.slug || nextWebinarForBobanak.w.id}`);
            else navigate('/webinare');
          }}
        >
          <span className="text-lg leading-none">
            {customBobanak?.emoji || '\uD83D\uDD14'}
          </span>
          <div className="flex flex-col gap-0.5">
            <span className="font-['Fenomen_Sans',sans-serif] text-[10px] uppercase tracking-widest opacity-55 leading-none font-bold">
              {customBobanak ? 'Upozornění' : bobanakIsToday ? 'Dnes webinář' : 'Blíží se webinář'}
            </span>
            <span className="font-['Fenomen_Sans',sans-serif] text-[13px] leading-snug opacity-85 font-bold">
              {customBobanak
                ? `${customBobanak.title}${customBobanak.subtitle ? '\u00a0\u2014 ' + customBobanak.subtitle : ''}`
                : nextWebinarForBobanak
                  ? `${nextWebinarForBobanak.w.title}\u00a0\u2014 ${nextWebinarForBobanak.w.day}. ${nextWebinarForBobanak.w.monthName} v\u00a0${nextWebinarForBobanak.w.time}`
                  : ''}
            </span>
          </div>
          <span className="text-[#001161]/40 text-base leading-none ml-1">{'\u203A'}</span>
        </div>
      </div>
      )}


      {/* Product groups */}
      <div className="px-4 md:px-8 mt-8">
        {sortedGroups.map(([mainGroup, subGroups], idx) => {
          // Informatika je na nové homepage dlaždicí v řádku Člověk a jeho svět — vlastní řádek ne.
          if (isTestVariant && groupingMode === 'subject' && mainGroup === 'Informatika') return null;
          const isExpanded  = expandedGroups.has(mainGroup);
          const appOnly = APP_ONLY_GROUPS.find((g) => g.group === mainGroup && !g.ownPage);
          const isSecondGrdGroup = (g: string) => secondGradeSubjects.includes(g) || g === '2. stupe\u0148' || APP_ONLY_GROUPS.some((a) => a.group === g && a.stupen === 2);
          const isSecondGrd = isSecondGrdGroup(mainGroup);
          const nextEntry   = sortedGroups[idx + 1];
          const isLastSecond = isSecondGrd && nextEntry && !isSecondGrdGroup(nextEntry[0]);
          const openSubject = () => {
            if (!appOnly) navigate(isTestVariant ? newSubjectPath(subjectToSlug(catalogGroupPrimarySubject(mainGroup))) : `/predmet/${subjectToSlug(catalogGroupPrimarySubject(mainGroup))}`);
          };
          const isFirstGrd  = firstGradeSubjects.includes(mainGroup) || mainGroup === '1. stupe\u0148';
          const isLastFirst  = isFirstGrd && (!nextEntry || (!firstGradeSubjects.includes(nextEntry[0]) && nextEntry[0] !== '1. stupe\u0148'));

          const sortedSubEntries = Object.entries(subGroups).sort(([a], [b]) => {
            if (a === 'Krok za krokem') return -1;
            if (b === 'Krok za krokem') return 1;
            return a.localeCompare(b);
          });
          /** Test homepage: předměty se řadami (Matematika 2. st., Fyzika, Přírodopis, Chemie, Dějepis) jako karty řad místo pásu sešitů. */
          const showSeriesCards = isTestVariant && groupingMode === 'subject' && mainGroup in SERIES_BY_GROUP;
          const allRowBooks: any[] = [
            getDigitalLicenseForGroup(mainGroup),
            ...sortedSubEntries.flatMap(([, books]) => books),
          ];

          return [
            <div
              key={mainGroup}
              ref={(el) => bindCatalogImgGateEl(mainGroup, el)}
              data-catalog-img-gate={mainGroup}
              id={groupingMode === 'subject' ? mainGroup.replace(/\s+/g, '-').toLowerCase() : undefined}
              className={`mb-4 ${groupingMode === 'subject' ? 'catalog-section scroll-mt-24' : ''}`}
            >
              {/* Spojené řádky (Dějepis | Zeměpis …) a Člověk a jeho svět | Informatika mají nadpisy předmětů v SeriesCards. */}
              {!appOnly && !(showSeriesCards && mainGroup === CLOVEK_A_JEHO_SVET) && (
              <div className="relative z-10 mb-1 flex flex-col gap-2.5 md:flex-row md:flex-wrap md:items-center md:gap-3">
                <h2
                  className={`text-[#001161] font-['Cooper_Light',serif] text-[24px] md:text-[34px] xl:text-[41px] leading-tight shrink-0 whitespace-nowrap ${appOnly ? '' : 'cursor-pointer hover:opacity-75 transition-opacity'}`}
                  onClick={openSubject}
                >
                  {mainGroup}
                </h2>
                <div className="flex w-full items-center justify-between gap-3 md:ml-auto md:w-auto md:justify-start">
                  {!appOnly && (
                  <button
                    onClick={openSubject}
                    className="flex items-center gap-2 px-4 py-2 rounded-xl border border-[#001161] text-[#001161] hover:bg-[#001161] hover:text-white font-['Fenomen_Sans',sans-serif] text-[13px] font-bold whitespace-nowrap transition-all hover:scale-[1.03] active:scale-[0.97] cursor-pointer group/openbtn"
                  >
                    {'Otev\u0159\u00edt cel\u00fd p\u0159edm\u011bt'}
                    <svg className="w-3.5 h-3.5 shrink-0 transition-transform group-hover/openbtn:translate-x-0.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M14 5l7 7m0 0l-7 7m7-7H3" />
                    </svg>
                  </button>
                  )}
                  {!isExpanded && !showSeriesCards && (
                    <div className="flex items-center gap-2 shrink-0">
                      {/* Å ipka zpÄ›t â€” zobrazÃ­ se aÅ¾ po odscrollovÃ¡nÃ­ */}
                      {(scrollPositions[mainGroup] ?? 0) > 10 && (
                        <button
                          onClick={() => scrollRefs.current[mainGroup]?.scrollBy({ left: -CARD_SCROLL, behavior: 'smooth' })}
                          className="flex items-center justify-center size-9 rounded-full border-2 border-[#001161]/25 text-[#001161] hover:bg-[#001161] hover:text-white hover:border-[#001161] transition-all cursor-pointer active:scale-90"
                          aria-label="Posunout doleva"
                        >
                          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M15 19l-7-7 7-7" />
                          </svg>
                        </button>
                      )}
                      {/* Å ipka doprava */}
                      <button
                        onClick={() => scrollRefs.current[mainGroup]?.scrollBy({ left: CARD_SCROLL, behavior: 'smooth' })}
                        className="flex items-center justify-center size-9 rounded-full border-2 border-[#001161]/25 text-[#001161] hover:bg-[#001161] hover:text-white hover:border-[#001161] transition-all cursor-pointer active:scale-90"
                        aria-label="Posunout doprava"
                      >
                        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M9 5l7 7-7 7" />
                        </svg>
                      </button>
                    </div>
                  )}
                </div>
              </div>
              )}

              {showSeriesCards ? (
                <SeriesCards
                  mainGroup={mainGroup}
                  books={sortedSubEntries.flatMap(([, books]) => books)}
                  digitalProduct={allRowBooks[0]?.id?.startsWith('license-') ? undefined : allRowBooks[0]}
                  navigate={navigate}
                />
              ) : isExpanded ? (
                <div className="mb-8 -mt-[50px]">
                  {sortedSubEntries.map(([subGroup, books], index) => (
                    <div
                      key={subGroup}
                      id={groupingMode === 'grade' ? subGroup.replace(/\s+/g, '-').toLowerCase() : undefined}
                      className={`mb-5 ${groupingMode === 'grade' ? 'catalog-section scroll-mt-24' : ''}`}
                    >
                      {subGroup !== '_all' && (
                        <p className="text-[#001161] font-['Fenomen_Sans',sans-serif] text-[22px] xl:text-[26px] text-center mb-1.5">{subGroup}</p>
                      )}
                      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-x-1 sm:gap-x-5 gap-y-0 justify-items-stretch items-stretch">
                        {[...(index === 0 ? [getDigitalLicenseForGroup(mainGroup)] : []), ...(books as any[])].map(b => renderCard(b, false, mainGroup))}
                      </div>
                    </div>
                  ))}
                  <button
                    onClick={() => toggleGroup(mainGroup)}
                    className="flex items-center gap-1.5 mx-auto mb-4 text-[#001161]/40 hover:text-[#001161] font-['Fenomen_Sans',sans-serif] text-[13px] transition-colors duration-200 cursor-pointer"
                  >
                    <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 15l7-7 7 7" /></svg>
                    {'Zav\u0159\u00edt'}
                  </button>
                </div>
              ) : (
                <div
                  ref={el => { scrollRefs.current[mainGroup] = el; }}
                  onScroll={() => handleGroupScroll(mainGroup)}
                  className="flex gap-2.5 items-stretch pb-5 overflow-x-auto overflow-y-visible -mt-[50px] -mx-4 md:-mx-8 px-4 md:px-8"
                  style={{ scrollbarWidth: 'none' }}
                >
                  {allRowBooks.map(b => renderCard(b, true, mainGroup))}
                </div>
              )}
              <div className="border-t border-[#001161]/8 mt-1 mb-1" />
            </div>,
            /* Test homepage: bez bloků „Co umí Vividbooks“. */
            isLastSecond && !isTestVariant ? <VividbooksFeatures key={`vvf-${mainGroup}`} grade={2} /> : null,
            isLastFirst && !isTestVariant ? <VividbooksFeatures key={`vvf1-${mainGroup}`} grade={1} /> : null,
          ];
        })}
      </div>
      {/* Webinars section */}
      <WebinarsSection />
      {/* Newsletter banner â€” hned pod webinÃ¡Å™i */}
      <NewsletterBanner />
      {/* Blog section */}
      <BlogSection />
      {/* Novinky section */}
      <NovinkySection />
    </>
  );
}
