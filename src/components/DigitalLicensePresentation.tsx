import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router';
import { Check, ChevronDown, Play } from 'lucide-react';
import { ProductComplianceBadge } from './ProductComplianceBadge';
import { publicAssetUrl } from '../utils/publicAssetUrl';

/**
 * Funkce, které místo statického obrázku ukážou smyčku prvku z videa (public/matematika-videa).
 * Prvek je vyrenderovaný z Remotionu bez pozadí (vividbooks-video, src/web/Prvky.tsx):
 * `<název>.webm` (VP9 s alfou) a `<název>-hevc.mp4` (HEVC s alfou pro Safari) + `<název>.png` jako náhled.
 */
/** WebKit (Safari a všechny prohlížeče na iOS, vendor „Apple…“) přehraje průhlednost jen z HEVC; ostatní z WebM VP9. */
const ALPHA_IN_HEVC = typeof navigator !== 'undefined' && /Apple/.test(navigator.vendor || '');

const FEATURE_VIDEOS: Array<[RegExp, string]> = [
  // vějíř obálek všech řad (Vítek 29. 11. 2026)
  [/sešity a učebnice/i, 'vejir-ucebnic-prvek'],
  [/s\s*řešením|řešení na/i, 'reseni-prvek'],
  [/rýsován/i, 'rysovani-prvek'],
  [/procvičování/i, 'pocetnik-prvek'],
  [/přijímac/i, 'vejir-testu-prvek'],
  [/slovní úloh/i, 'slovni-ulohy-prvek'],
  [/soutěž/i, 'souteze-prvek'],
];

/** Dlaždice navíc pro matematiku (v datech záložek není). */
const MATH_EXTRA_TABS = [
  {
    id: 'prijimaci-zkousky',
    bgColor: '#d9ccff',
    tabText: 'Přijímací zkoušky',
    contentHeadline: 'Přijímací zkoušky z matematiky',
    contentRichText:
      '<p>Testy Cermat od roku 2015 a k nim spousta podobných úloh na procvičení.</p><p>Žák si test napíše jako doopravdy – v pořadí, s časomírou a body podle klíče. Hned vidí, kolik procent uchazečů úlohu zvládlo, a u chyby dostane postup řešení i podobnou úlohu s novými čísly.</p>',
  },
  // Slovní úlohy a soutěže jako funkce v hlavním přehledu (Vítek 29. 11. 2026) — texty z popisků namluvených videí.
  {
    id: 'slovni-ulohy',
    bgColor: '#d6f5e6',
    tabText: 'Slovní úlohy',
    contentHeadline: 'Slovní úlohy ze života',
    contentRichText: '<p>Pokaždé nová čísla, nápověda i výsledek.</p>',
  },
  {
    id: 'souteze',
    bgColor: '#ffe1cc',
    tabText: 'Soutěže',
    contentHeadline: 'Soutěže pro celou třídu',
    contentRichText: '<p>Třída soutěží v týmech nebo každý sám, výsledky hned na tabuli.</p>',
  },
];
/** Prvky z videí s průhledným pozadím, které se ukážou u funkce na každém předmětu (cesta bez přípony). */
const COMMON_FEATURE_VIDEOS: Array<[RegExp, string]> = [
  [/simulac/i, 'fyzika-videa/simulace-tablet-prvek'],
  [/minihr/i, 'videa/vejir-minihry-prvek'],
  [/periodick/i, 'videa/periodicka-tablet-prvek'],
  [/názvoslov/i, 'videa/nazvoslovnik-prvek'],
  [/pokus/i, 'videa/pokusy-tablet-prvek'],
  [/3d\s*model/i, 'videa/modely3d-prvek'],
];
/**
 * Namluvená videa (se zvukem) k funkcím — pod textem funkce odkaz „Podívat se na video“.
 * [vzor, soubor bez přípony v public/, délka, jen matematika]
 */
const FULL_VIDEOS: Array<[RegExp, string, string, boolean]> = [
  [/s\s*řešením|řešení na/i, 'matematika-videa/reseni-nastenka', '1:01', true],
  [/rýsován/i, 'matematika-videa/rysovani2', '0:48', true],
  [/přijímac/i, 'matematika-videa/prijimaci-zkousky', '0:43', true],
  [/slovní úloh/i, 'matematika-videa/slovni-ulohy', '0:32', true],
  [/soutěž/i, 'matematika-videa/souteze', '0:46', true],
  [/procvičování|početník/i, 'matematika-videa/pocetnik', '0:39', true],
  [/3d\s*model/i, 'videa/3d-modely', '0:39', false],
  [/simulac/i, 'fyzika-videa/simulace', '0:43', false],
  [/periodick/i, 'videa/periodicka-tabulka', '0:34', false],
  [/názvoslov/i, 'videa/nazvoslovnik', '0:33', false],
  [/atlas/i, 'videa/atlas', '0:45', false],
  [/písank|písmo|obtahov/i, 'videa/pisanka', '1:05', false],
  [/minihr/i, 'videa/prvouka', '0:42', false],
  [/překlad|jazyce žáka/i, 'videa/preklad-listu', '0:46', false],
];
const fullVideoFor = (t: { tabText?: string; contentHeadline?: string }, math: boolean) => {
  const text = `${t.tabText || ''} ${t.contentHeadline || ''}`;
  const hit = FULL_VIDEOS.find(([re, , , onlyMath]) => (!onlyMath || math) && re.test(text));
  return hit ? { src: hit[1], len: hit[2] } : undefined;
};

/** Prvky z videí, které mají stín useknutý na hraně záběru — vycházejí z té hrany panelu. */
const VIDEO_ANCHOR: Record<string, string> = {
  'videa/vejir-minihry-prvek': 'left right bottom',
  'videa/modely3d-prvek': 'bottom',
  // vějíře sahají přes celou šířku panelu (okraje mají do ztracena)
  'matematika-videa/vejir-ucebnic-prvek': 'left right bottom',
  'matematika-videa/vejir-testu-prvek': 'left right bottom',
};
const featureVideoFor = (t: { tabText?: string; contentHeadline?: string }, math: boolean) => {
  const text = `${t.tabText || ''} ${t.contentHeadline || ''}`;
  const common = COMMON_FEATURE_VIDEOS.find(([re]) => re.test(text))?.[1];
  if (common) return common;
  const m = math ? FEATURE_VIDEOS.find(([re]) => re.test(text))?.[1] : undefined;
  return m ? `matematika-videa/${m}` : undefined;
};
const isWhite = (c?: string) => !c || /^#?f{3}(f{3})?$|^white$|255,\s*255,\s*255/i.test(c.trim());

/**
 * Digitální licence 2. stupně jako klasická produktová stránka:
 * hero → funkce jedna po druhé (střídavě obrázek vlevo/vpravo) → … → nákup dole (#koupit).
 * Funkce = karty předmětu z /public/tabs (stejná data jako „Učebnice jako ekosystém“).
 */

type Tab = {
  id?: string;
  bgColor?: string;
  tabText?: string;
  contentImage?: string;
  contentHeadline?: string;
  contentRichText?: string;
  /** Obrázek má vlastní podklad v barvě panelu — bez stínu, ať nevznikne „rámeček v rámečku“. */
  contentImageFlat?: boolean;
  /** Posun obrázku v % jeho velikosti [x, y] — vyrovná nesouměrné průhledné okraje v obrázku. */
  contentImageShift?: [number, number];
  /** Snímek z videa přes celý panel (výška jako ostatní panely), bez okrajů. */
  contentImageCover?: boolean;
  /** Strany, na kterých je obrázek oříznutý (např. 'right bottom') — obrázek tam vychází z hrany panelu. */
  contentImageAnchor?: string;
  /** Odrážky navíc, které se nezkracují (připomínky Evy 1. 12. 2026: tisk, 10 MB). */
  extraBullets?: string[];
  contentLinkUrl?: string;
  contentLinkLabel?: string;
};

/** Třídy panelu a obrázku podle stran, ze kterých má oříznutý obrázek „vyjíždět“. */
function anchorClasses(anchor?: string): { panel: string; img: string } | null {
  const a = String(anchor || '');
  if (!a.trim()) return null;
  const has = (side: string) => a.includes(side);
  const v = has('top') && has('bottom') ? 'both' : has('top') ? 'top' : has('bottom') ? 'bottom' : '';
  const h = has('left') && has('right') ? 'both' : has('left') ? 'left' : has('right') ? 'right' : '';
  const panel = [
    h === 'both' ? '!px-0 justify-center' : h === 'left' ? 'justify-start !pl-0' : h === 'right' ? 'justify-end !pr-0' : 'justify-center',
    v === 'both' ? '!py-0 items-stretch h-[clamp(300px,32vw,460px)]' : v === 'top' ? 'items-start !pt-0' : v === 'bottom' ? 'items-end !pb-0' : 'items-center',
  ].join(' ');
  // oříznuté shora i zdola (nebo zleva i zprava): obrázek přes celou výšku (šířku) panelu, okraje lícují s hranou
  // oříznuté zleva i zprava (ne shora i zdola): stejná výška jako ostatní panely, obrázek vyplní šířku
  // (dřív bez výšky — vysoký obrázek natáhl panel na 750 px; Vítek 29. 11. 2026: „toto je moc vysoké“)
  if (h === 'both' && v !== 'both') {
    const vv = v === 'bottom' ? 'items-end !pb-0' : v === 'top' ? 'items-start !pt-0' : 'items-center !py-0';
    return { panel: `!px-0 justify-center ${vv} h-[clamp(300px,32vw,460px)]`, img: `h-full w-full max-h-none object-cover ${v === 'bottom' ? 'object-bottom' : v === 'top' ? 'object-top' : 'object-center'}` };
  }
  if (v === 'both' || h === 'both') {
    const pos = h === 'left' ? 'object-left' : h === 'right' ? 'object-right' : v === 'top' ? 'object-top' : v === 'bottom' ? 'object-bottom' : 'object-center';
    return { panel, img: `h-full w-full max-h-none object-contain ${pos}` };
  }
  return { panel, img: 'h-auto max-h-[420px] w-auto max-w-full' };
}

/**
 * Na kterých stranách je obrázek oříznutý (obsah sahá až k hraně) — zjistí se z pixelů okraje.
 * Průhledný obrázek: neprůhledné pixely na hraně; neprůhledný: barva hrany se liší od rohu.
 * Vítek 28. 11. 2026: „vizuály vždy vychází z té strany, co jsou oříznuté“.
 */
function useCroppedSides(src?: string, skip?: boolean): string | undefined {
  const [sides, setSides] = React.useState<string | undefined>();
  React.useEffect(() => {
    setSides(undefined);
    if (!src || skip || typeof window === 'undefined') return;
    let cancelled = false;
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const w = Math.min(img.naturalWidth, 320);
        const hh = Math.max(1, Math.round((img.naturalHeight * w) / img.naturalWidth));
        const c = document.createElement('canvas');
        c.width = w;
        c.height = hh;
        const ctx = c.getContext('2d', { willReadFrequently: true });
        if (!ctx) return;
        ctx.drawImage(img, 0, 0, w, hh);
        const d = ctx.getImageData(0, 0, w, hh).data;
        const at = (x: number, y: number) => {
          const k = (y * w + x) * 4;
          return [d[k], d[k + 1], d[k + 2], d[k + 3]];
        };
        const corner = at(0, 0);
        const transparent = corner[3] < 20;
        const isContent = (p: number[]) =>
          transparent ? p[3] > 60 : Math.abs(p[0] - corner[0]) + Math.abs(p[1] - corner[1]) + Math.abs(p[2] - corner[2]) > 60;
        // Oříznutá strana = obsah (ne jen stín) zabírá aspoň pětinu hrany. Dřív stačilo 6 % a jen protilehlé
        // strany: měkký stín nebo kraj karty dělal falešný ořez a uříznutý sešit vpravo se nepoznal (Vítek 29. 11. 2026).
        const edge = (pts: [number, number][]) => pts.filter(([x, y]) => isContent(at(x, y))).length / pts.length > 0.2;
        const row = (y: number) => Array.from({ length: w }, (_, x) => [x, y] as [number, number]);
        const col = (x: number) => Array.from({ length: hh }, (_, y) => [x, y] as [number, number]);
        const top = edge(row(0)), bottom = edge(row(hh - 1)), left = edge(col(0)), right = edge(col(w - 1));
        const out = [top && 'top', bottom && 'bottom', left && 'left', right && 'right'].filter(Boolean) as string[];
        // oříznuté na všech stranách = celoplošný obrázek, ne výřez — necháme ho, jak je
        if (!cancelled) setSides(out.length === 4 ? '' : out.join(' '));
      } catch {
        /* obrázek bez CORS — zůstane uprostřed */
      }
    };
    img.src = src;
    return () => {
      cancelled = true;
    };
  }, [src, skip]);
  return sides;
}

/** Panel funkce s obrázkem nebo videem; oříznutý vizuál vychází z hrany panelu. */
function FeaturePanel({ t, video, imageRight }: { t: Tab; video?: string; imageRight: boolean }) {
  const detected = useCroppedSides(t.contentImage, Boolean(video) || Boolean(t.contentImageAnchor));
  const anchor = video ? VIDEO_ANCHOR[video] : t.contentImageCover ? 'top bottom left right' : t.contentImageAnchor ?? detected;
  const ac0 = anchorClasses(anchor);
  const ac = ac0 && t.contentImageCover ? { ...ac0, img: 'h-full w-full max-h-none object-cover object-left' } : ac0;
  return (
    <div
      className={`flex min-h-[280px] overflow-hidden rounded-[32px] p-6 sm:p-10 ${ac?.panel ?? 'items-center justify-center'} ${imageRight ? 'lg:order-2' : ''}`}
      style={{ background: isWhite(t.bgColor) ? '#dee4f1' : t.bgColor }}
    >
      {video ? (
        <video
          poster={publicAssetUrl(`${video}.png`)}
          autoPlay
          muted
          loop
          playsInline
          preload="metadata"
          className={ac ? `${ac.img.replace('max-h-[420px]', 'max-h-[460px]').replace('object-cover', 'object-contain')}` : 'h-auto max-h-[420px] w-auto max-w-full'}
        >
          {/* Safari zná průhlednost jen v HEVC, Chrome jen ve WebM (HEVC by v Chromu měl černé pozadí). */}
          <source
            src={publicAssetUrl(`${video}${ALPHA_IN_HEVC ? '-hevc.mp4' : '.webm'}`)}
            type={ALPHA_IN_HEVC ? 'video/mp4; codecs="hvc1"' : 'video/webm'}
          />
        </video>
      ) : t.contentImage ? (
        <img
          src={t.contentImage}
          alt=""
          loading="lazy"
          crossOrigin="anonymous"
          className={`${ac?.img ?? 'max-h-[380px] w-full object-contain'} ${t.contentImageFlat || ac ? '' : 'drop-shadow-[0_18px_36px_rgba(0,17,97,0.18)]'}`}
          style={t.contentImageShift ? { transform: `translate(${t.contentImageShift[0]}%, ${t.contentImageShift[1]}%)` } : undefined}
        />
      ) : null}
    </div>
  );
}

const FF = "font-['Fenomen_Sans',sans-serif]";

/** Rich text karty → odrážky (řádky s ✅) a ostatní odstavce. */
function richTextToLines(html: string): { bullets: string[]; paragraphs: string[] } {
  const text = String(html || '')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|li|div|h\d)>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/‍/g, '');
  const bullets: string[] = [];
  const paragraphs: string[] = [];
  for (const raw of text.split('\n')) {
    const line = raw.trim();
    if (!line) continue;
    if (/^(✅|✔|•|-)/u.test(line)) bullets.push(line.replace(/^(✅|✔️?|•|-)\s*/u, ''));
    else paragraphs.push(line);
  }
  return { bullets, paragraphs };
}

/** Prvních `n` vět textu (zkracování dlouhých popisů). */
function firstSentences(text: string, n: number): string {
  // Konec věty = tečka/!/? následovaná mezerou a velkým písmenem; „2. stupně“ ani „6.–9. ročník“ větu nedělí.
  const parts = String(text || '').split(/(?<=[^\d\s][.!?])\s+(?=[A-ZÁČĎÉĚÍŇÓŘŠŤÚŮÝŽ])/);
  return parts.length > n ? parts.slice(0, n).join(' ').trim() : text;
}

/** Funkce přehledu: karty předmětu + u matematiky 2. st. dlaždice navíc (za Procvičováním). */
function withMathExtras(baseTabs: Tab[], math: boolean): Tab[] {
  if (!math || baseTabs.length === 0) return baseTabs;
  const out = [...baseTabs];
  // Pracovní sešity a učební text jako jedna funkce (Vítek 29. 11. 2026): přístup ke všem řadám sešitů a učebnic.
  const label = (t: Tab) => `${t.tabText || ''} ${t.contentHeadline || ''}`;
  const si = out.findIndex((t) => /pracovní sešit/i.test(label(t)));
  if (si >= 0) {
    out[si] = {
      ...out[si],
      tabText: 'Pracovní sešity a učebnice',
      contentHeadline: 'Všechny řady sešitů a učebnic',
      contentRichText: '<p>V aplikaci máte přístup do celé knihovny matematiky: ke všem řadám pracovních sešitů a učebnic, k učebním textům i k bonusovým kapitolám a úlohám navíc.</p>',
    };
    // Učební text a Bonusové kapitoly jsou součástí knihovny — samostatně už ne (Vítek 29. 11. 2026).
    for (let i = out.length - 1; i >= 0; i--) {
      if (i !== si && /učební text|bonusov/i.test(label(out[i]))) out.splice(i, 1);
    }
  }
  // Interaktivní listy s řešením hned za pracovní sešity (Vítek 29. 11. 2026: „dej nahoru“).
  const ri = out.findIndex((t) => /s\s*řešením/i.test(`${t.tabText || ''} ${t.contentHeadline || ''}`));
  if (ri > 1) out.splice(1, 0, ...out.splice(ri, 1));
  const at = out.findIndex((t) => /procvičování/i.test(`${t.tabText || ''} ${t.contentHeadline || ''}`));
  out.splice(at >= 0 ? at + 1 : out.length, 0, ...MATH_EXTRA_TABS);
  return out;
}

/** Fyzika, chemie, přírodopis: kratší texty karet (Vítek 29. 11. 2026: „zkrať ty texty“), fyzika navíc simulace. */
const SCIENCE_SHORT: Array<[RegExp, string[]]> = [
  [/lekce/i, ['Aktivizační otázky k diskuzi', 'Stovky interaktivních animací a vizuálií', 'Metodika ke každé lekci']],
  [/pracovní/i, ['Každý list na tabuli i v tabletu', 'Řešení odkryjete jedním klepnutím', 'Upravíte a vytisknete podle potřeby']],
  [/učební text/i, ['Místo klasické učebnice', 'Kdykoliv a z jakéhokoliv zařízení']],
  [/testy/i, ['Společně, nebo každý svým tempem', 'Vyhodnocení ve Vividboardu', 'Spustíte i jako soutěž']],
  [/tvorba/i, ['Editor prezentací s aktivitami', 'Šablony od Vividbooks', 'AI pomůže s testy i prezentacemi']],
];
const FYZIKA_SIMULACE: Tab = {
  id: 'fyzikalni-simulace',
  bgColor: '#d9ccff',
  tabText: 'Fyzikální simulace',
  contentHeadline: 'Fyzikální simulace a miniaplikace',
  contentRichText: '✅ Siloměr, páka, tlak, vztlaková síla, čočky a další pokusy\n✅ Elektrický obvod s ampérmetrem a voltmetrem\n✅ Ke každé simulaci úkoly',
};
const PRVOUKA_MINIHRY: Tab = {
  id: 'minihry-prvouky',
  bgColor: '#FBF5EC',
  tabText: 'Minihry',
  contentHeadline: 'Minihry prvouky',
  contentRichText: '<p>Poznávačky, ovoce a zelenina, hodiny: krátké hry k lekcím prvouky.</p>',
};
/** Chemie: aplikace jako hlavní funkce (Vítek 30. 11. 2026), texty z popisů miniaplikací. */
const CHEMIE_APPS_TABS: Tab[] = [
  { id: 'periodicka-tabulka', bgColor: '#d9ccff', tabText: 'Periodická tabulka', contentHeadline: 'Periodická tabulka prvků', contentRichText: '✅ Vlastnosti prvků a jejich skupiny na jedno klepnutí\n✅ Na tabuli i v tabletu' },
  { id: 'nazvoslovnik', bgColor: '#ffe1cc', tabText: 'Názvoslovník', contentHeadline: 'Názvoslovník', contentRichText: '✅ Oxidační čísla, název a vzorec\n✅ Úroveň po úrovni, s postupem řešení' },
  { id: 'chemicke-pokusy', bgColor: '#d6f5e6', tabText: 'Chemické pokusy', contentHeadline: 'Chemické pokusy', contentRichText: '✅ Pokusy, na které nemáte chemikálie ani laboratoř\n✅ Postup, video a vysvětlení, co se děje' },
];
function withScienceExtras(baseTabs: Tab[], subject?: string): Tab[] {
  const sub = String(subject || '');
  // Prvouka: minihry v hlavním přehledu (Vítek 29. 11. 2026), za interaktivním pracovním listem
  if (/prvouk/i.test(sub) && baseTabs.length > 0 && !baseTabs.some((t) => /minihr/i.test(`${t.tabText || ''}`))) {
    const out = [...baseTabs];
    const at = out.findIndex((t) => /interaktivní/i.test(`${t.tabText || ''}`));
    out.splice(at >= 0 ? at + 1 : out.length, 0, PRVOUKA_MINIHRY);
    return out;
  }
  if (!/fyzik|chemi|přírodopis/i.test(sub) || baseTabs.length === 0) return baseTabs;
  const out = baseTabs.map((t) => {
    const hit = SCIENCE_SHORT.find(([re]) => re.test(`${t.tabText || ''} ${t.contentHeadline || ''}`));
    return hit ? { ...t, contentRichText: hit[1].map((b) => `✅ ${b}`).join('\n') } : t;
  });
  if (/fyzik/i.test(sub)) {
    const at = out.findIndex((t) => /učební text/i.test(`${t.tabText || ''}`));
    out.splice(at >= 0 ? at + 1 : out.length, 0, FYZIKA_SIMULACE);
  }
  if (/chemi/i.test(sub)) {
    const at = out.findIndex((t) => /učební text/i.test(`${t.tabText || ''}`));
    out.splice(at >= 0 ? at + 1 : out.length, 0, ...CHEMIE_APPS_TABS.filter((x) => !out.some((t) => t.id === x.id)));
  }
  return out;
}

/**
 * Základní přístup (zdarma k sešitům od 15 ks) = učební text, pracovní listy, metodiky a miniaplikace;
 * ostatní je v rozšířeném (Eva 1. 12. 2026: základní přístup má i metodiky a všechny miniaplikace).
 */
export const isBasicAccessTab = (t: { id?: string; tabText?: string; contentHeadline?: string }) =>
  /pracovní|učební text|metodi|simulac|miniaplik|překlad/i.test(`${t.tabText || ''} ${t.contentHeadline || ''}`) ||
  CHEMIE_APPS_TABS.some((x) => x.id === t.id);

const VIVIDBOARD_HREF = '/vividboard';
/** Překlad listu do jazyka žáka — v aplikaci od 6. 12. 2026 u každého interaktivního listu, všechny předměty. */
const PREKLAD_TAB: Tab = {
  id: 'preklad-do-jazyka-zaka',
  bgColor: '#EEF0FF',
  tabText: 'Překlad do jazyka žáka',
  contentHeadline: 'Pracovní list v jazyce žáka',
  contentRichText:
    '✅ Celý list ukrajinsky, vietnamsky, rusky, anglicky a v dalších jazycích\n✅ Zadání nahlas a jedním klikem zpět česky',
  // Výřez tabletu z videa o překladu (ukrajinský list), průhledné rohy.
  contentImage: '/videa/preklad-listu-nahled.webp',
};
const METODIKY_TAB: Tab = {
  id: 'metodiky',
  bgColor: '#e3ecff',
  tabText: 'Metodiky',
  contentHeadline: 'Metodiky ke každé lekci',
  contentRichText: '✅ Metodická podpora ke každé lekci\n✅ Součást základního přístupu k sešitům',
};
const MATH_METODIKY_TAB: Tab = {
  id: 'metodiky',
  bgColor: '#e3ecff',
  tabText: 'Metodiky',
  contentHeadline: 'Metodiky pro učitele',
  contentRichText: '✅ Metodická podpora k výuce s pracovními sešity',
};
const MATH_VLASTNI_TAB: Tab = {
  id: 'vlastni-materialy',
  bgColor: '#d6f5e6',
  tabText: 'Vlastní materiály (10 MB zdarma)',
  contentHeadline: 'Vlastní interaktivní materiály',
  contentRichText: '✅ Editor prezentací s aktivitami ve Vividboardu',
  // Náhled editoru Vividboardu ze stránky /vividboard (Vítek 5. 12. 2026: „dej nějaký relevantní náhled“).
  contentImage: '/vividboard/vividboard-materialy-kazdy.webp',
  // Tablet v obrázku sedí vpravo dole (nahoře kurzory) — posun na střed panelu; stín má obrázek vlastní.
  contentImageShift: [-3.8, -7.9],
  contentImageFlat: true,
};

/**
 * Doplňky z připomínek Evy (1. 12. 2026, Vítek schválil 3. 12.): metodiky jako samostatná funkce,
 * u matematiky učebnice s doložkou a vlastní materiály, u testů tisk, u tvorby 10 MB zdarma a odkaz na Vividboard.
 */
function withAccessNotes(tabs: Tab[], math: boolean, subject?: string): Tab[] {
  if (tabs.length === 0) return tabs;
  const label = (t: Tab) => `${t.tabText || ''} ${t.contentHeadline || ''}`;
  let out = [...tabs];
  const hasTab = (re: RegExp) => out.some((t) => re.test(label(t)));
  if (math) {
    // Doložka MŠMT jen jako odznak v hlavičce, metodiky na konec seznamu (Vítek 5. 12. 2026).
    out = out.filter((t) => !/doložk/i.test(label(t)));
    if (!hasTab(/tvorba|vlastní materiál/i)) out.push(MATH_VLASTNI_TAB);
    if (!hasTab(/^\s*metodik/i)) out.push(MATH_METODIKY_TAB);
  } else if (/fyzik|chemi|přírodopis/i.test(String(subject || '')) && !hasTab(/^\s*metodik/i)) {
    out.push(METODIKY_TAB);
  }
  if (!hasTab(/překlad|jazyce žáka/i)) out.push(PREKLAD_TAB);
  // Metodiky vždy na konec seznamu, s jednotným id (vizuál = videa a webináře, viz featureAside) — Vítek 5. 12. 2026.
  const isMetodiky = (t: Tab) => /^\s*metodik/i.test(String(t.tabText || ''));
  out = [...out.filter((t) => !isMetodiky(t)), ...out.filter(isMetodiky).map((t) => ({ ...t, id: 'metodiky' }))];
  out = out.map((t) => {
    if (/testy/i.test(label(t)) && !/tisk|vytišt/i.test(String(t.contentRichText || ''))) {
      return { ...t, extraBullets: [...(t.extraBullets || []), 'Online i k vytištění'] };
    }
    if (/tvorba|vlastní materiál/i.test(label(t))) {
      return {
        ...t,
        extraBullets: [...(t.extraBullets || []), '10 MB zdarma, větší úložiště lze dokoupit'],
        contentLinkUrl: VIVIDBOARD_HREF,
        contentLinkLabel: 'Více o Vividboardu',
      };
    }
    return t;
  });
  return out;
}

/**
 * Stránka digitální učebnice mluví o funkcích, ne o tiskovinách (Vítek 28.–29. 11. 2026).
 * Karty předmětu z adminu sdílí i stránka předmětu, proto se texty upravují jen tady.
 */
export function digitalTabText<T extends { tabText?: string; contentRichText?: string }>(t: T): T {
  const text = String(t.contentRichText || '');
  if (/zakoupit jako pracovní sešit/i.test(text)) {
    return {
      ...t,
      contentRichText: [
        '✅ Každý list interaktivně na tabuli i u žáků v tabletu',
        '✅ Řešení úkolů odkryjete jedním klepnutím',
        '✅ List si upravíte a vytisknete podle potřeby',
      ].join('\n'),
    };
  }
  if (/možnost tisku/i.test(text)) {
    return { ...t, contentRichText: text.split('\n').filter((l) => !/možnost tisku/i.test(l)).join('\n') };
  }
  return t;
}

/** Zkrácený text funkce — nejvýš jeden krátký odstavec a tři odrážky (Vítek 28. 11. 2026). */
function shortLines(t: Tab): { paragraphs: string[]; bullets: string[] } {
  const lines = richTextToLines(t.contentRichText || '');
  const bullets = [...lines.bullets.slice(0, 3), ...(t.extraBullets || [])];
  const paragraphs = lines.paragraphs.slice(0, 1).map((x) => firstSentences(x, bullets.length > 0 ? 1 : 2));
  return { paragraphs, bullets };
}

/**
 * Tytéž funkce a texty jako přehled digitální licence — pro záložky „Co vše obsahuje“
 * na stránce sešitu (Vítek 29. 11. 2026: „obsah zrcadli z přehledu digitální licence“).
 */
export function digitalOverviewTabs(baseTabs: Tab[], math: boolean, subject?: string) {
  return withAccessNotes(withScienceExtras(withMathExtras(baseTabs, math), subject), math, subject).map((t, i) => {
    const { paragraphs, bullets } = shortLines(t);
    return {
      ...t,
      id: String(t.id || `funkce-${i}`),
      tabText: String(t.tabText || t.contentHeadline || '').trim(),
      contentHeadline: String(t.contentHeadline || t.tabText || '').trim(),
      contentRichText: [...paragraphs, ...bullets.map((b) => `✅ ${b}`)].join('\n'),
      // Záložka ukazuje stejný prvek z Remotionu jako přehled, po kliknutí celé namluvené video (Vítek 29. 11. 2026).
      ...(() => {
        const loop = featureVideoFor(t, math);
        const full = fullVideoFor(t, math);
        return {
          ...(loop ? {
            contentImage: undefined,
            contentLoopBleed: /vejir/.test(loop),
            contentLoop: publicAssetUrl(`${loop}${ALPHA_IN_HEVC ? '-hevc.mp4' : '.webm'}`),
            contentLoopPoster: publicAssetUrl(`${loop}.png`),
          } : full && t.contentImage ? {
            // bez smyčky prvku: obrázek pod textem a „Pustit video“ v rohu jako u ostatních
            contentImage: undefined,
            contentLoop: t.contentImage,
          } : {}),
          ...(full ? { contentVideo: publicAssetUrl(`${full.src}.mp4`), contentVideoPoster: publicAssetUrl(`${full.src}.jpg`), contentVideoLen: full.len } : {}),
        };
      })(),
      order: i,
    };
  });
}

/** Lottie animace v hero (lottie-web se stahuje až tady); dokud se nenačte, je vidět obrázek. */
function HeroAnimation({ src, poster }: { src?: string; poster?: string }) {
  const boxRef = useRef<HTMLDivElement | null>(null);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const box = boxRef.current;
    if (!box || !src || typeof window === 'undefined') return;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    let cancelled = false;
    let anim: { play: () => void; pause: () => void; destroy: () => void } | null = null;
    let io: IntersectionObserver | null = null;
    (async () => {
      try {
        const [{ default: lottie }, res] = await Promise.all([
          import('lottie-web/build/player/lottie_light'),
          fetch(src),
        ]);
        if (!res.ok || cancelled || !boxRef.current) return;
        const data = await res.json();
        if (cancelled || !boxRef.current) return;
        anim = lottie.loadAnimation({
          container: boxRef.current,
          renderer: 'svg',
          loop: true,
          autoplay: false,
          animationData: data,
          rendererSettings: { preserveAspectRatio: 'xMidYMid meet', progressiveLoad: false },
        });
        (anim as any).addEventListener?.('DOMLoaded', () => {
          if (cancelled) return;
          setReady(true);
          anim?.play();
        });
        io = new IntersectionObserver((entries) => {
          const on = entries.some((e) => e.isIntersecting);
          if (on) anim?.play(); else anim?.pause();
        });
        io.observe(boxRef.current);
      } catch {
        /* animace je jen bonus — zůstane obrázek */
      }
    })();
    return () => {
      cancelled = true;
      io?.disconnect();
      anim?.destroy();
    };
  }, [src]);

  return (
    <div className="relative aspect-[1080/900] w-full overflow-hidden rounded-[24px]">
      {poster && (
        <img
          src={poster}
          alt=""
          className="absolute inset-0 h-full w-full object-contain transition-opacity duration-300"
          style={{ opacity: ready ? 0 : 1 }}
        />
      )}
      <div ref={boxRef} aria-hidden className="absolute inset-0 transition-opacity duration-300" style={{ opacity: ready ? 1 : 0 }} />
    </div>
  );
}

export function DigitalLicensePresentation({
  subjectLabel,
  title,
  description,
  heroImage,
  heroAnimation,
  heroBg,
  heroNode,
  tabs: baseTabs,
  showRvp,
  showDolozka,
  onTry,
  onBuy,
  onVideo,
  afterFeatures,
  featureVideos = false,
  tryLabel = 'Vyzkoušet zdarma na 14 dní',
  buyLabel = 'Ceník a objednávka',
  ctaNote = 'Zkušební přístup na 14 dní je zdarma a bez závazků. Cenu pro školu spočítáme podle počtu žáků.',
  highlight,
  accessToggle = false,
  featureAside,
}: {
  subjectLabel: string;
  title: string;
  description?: string;
  heroImage?: string;
  /** Lottie JSON (např. /hero/simulace-hero.json) — místo statického obrázku. */
  heroAnimation?: string;
  /** Světlý podklad hera (barva předmětu); výchozí šedá webu. */
  heroBg?: string;
  /** Vlastní obsah hera (např. tablet s obrazovkou aplikace) — má přednost před animací i obrázkem. */
  heroNode?: React.ReactNode;
  tabs: Tab[];
  showRvp?: boolean;
  showDolozka?: boolean;
  onTry: () => void;
  onBuy: () => void;
  onVideo?: () => void;
  /** Blok hned za funkcemi (např. miniaplikace k předmětu). */
  afterFeatures?: React.ReactNode;
  /** Matematika: vybrané funkce ukážou smyčku z namluveného videa místo obrázku. */
  featureVideos?: boolean;
  /** Texty tlačítek a mezikroku (1. stupeň: aplikace zdarma k sešitům, bez ceníku). */
  tryLabel?: string;
  buyLabel?: string;
  ctaNote?: string;
  /** Fyzika, chemie, přírodopis: přepínač základní / rozšířený přístup nad funkcemi (Vítek 29. 11. 2026). */
  accessToggle?: boolean;
  /** Zvýrazněný štítek v úvodu (např. „Zdarma od 15 ks sešitů“ u bezplatných učebnic). */
  highlight?: string;
  /** Vlastní obsah místo obrázku u funkce podle id (např. metodiky = videa a webináře). */
  featureAside?: Record<string, React.ReactNode>;
}) {
  const [playing, setPlaying] = React.useState<{ src: string; title: string } | null>(null);
  React.useEffect(() => {
    if (!playing) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setPlaying(null);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [playing]);
  const [level, setLevel] = React.useState<'zakladni' | 'rozsireny'>('rozsireny');
  const allTabs = React.useMemo(() => withAccessNotes(withScienceExtras(withMathExtras(baseTabs, featureVideos), subjectLabel), featureVideos, subjectLabel), [baseTabs, featureVideos, subjectLabel]);
  const tabs = React.useMemo(() => (accessToggle && level === 'zakladni' ? allTabs.filter(isBasicAccessTab) : allTabs), [allTabs, accessToggle, level]);
  return (
    <div className="max-w-[1240px] mx-auto px-3 sm:px-4 lg:pl-3 lg:pr-6 pt-3 sm:pt-4">
      {/* Hero — stejný jazyk jako bloky funkcí: barevný panel s animací vlevo, text vpravo */}
      <section className="grid items-center gap-6 lg:grid-cols-2 lg:gap-12">
        <div
          className="flex min-h-[300px] items-center justify-center overflow-hidden rounded-[32px] p-6 sm:p-10"
          style={{ background: heroBg || '#f8f9fc' }}
        >
          {heroNode ? (
            heroNode
          ) : heroAnimation ? (
            <HeroAnimation src={heroAnimation} poster={heroImage} />
          ) : heroImage ? (
            <img
              src={heroImage}
              alt=""
              className="max-h-[380px] w-full object-contain drop-shadow-[0_18px_36px_rgba(0,17,97,0.18)]"
            />
          ) : null}
        </div>
        <div className="px-1 text-[#001161] lg:px-4">
          <div className="mb-4 flex flex-wrap items-center gap-2">
            <span className={`${FF} rounded-[8px] bg-[#eef0f6] px-3 py-1 text-[12px] font-bold uppercase tracking-[0.14em] text-[#001161]`}>
              {subjectLabel}
            </span>
            {highlight && (
              <span className={`${FF} rounded-[8px] bg-[#05ba84] px-3 py-1 text-[12px] font-bold uppercase tracking-[0.1em] text-white`}>
                {highlight}
              </span>
            )}
            {showRvp && <ProductComplianceBadge>{'Revidované RVP ZV'}</ProductComplianceBadge>}
            {showDolozka && <ProductComplianceBadge>{'Doložka MŠMT'}</ProductComplianceBadge>}
          </div>
          <h1 className="mb-4 font-['Cooper_Light',serif] text-[34px] leading-[1.08] tracking-[-0.01em] md:text-[46px]">{title}</h1>
          {description && (
            <p className={`${FF} mb-7 text-[16px] leading-relaxed text-[#001161]/70`}>{firstSentences(description, 1)}</p>
          )}
          <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap">
            <button
              type="button"
              onClick={onTry}
              className={`${FF} flex cursor-pointer items-center justify-center whitespace-nowrap rounded-[14px] bg-[#7C3AED] px-5 py-3.5 text-[15px] font-bold text-white transition-all hover:bg-[#6D28D9] active:scale-[0.98]`}
            >
              {tryLabel}
            </button>
            <button
              type="button"
              onClick={onBuy}
              className={`${FF} flex cursor-pointer items-center justify-center gap-2 whitespace-nowrap rounded-[14px] border-2 border-[#001161] bg-white px-5 py-3.5 text-[15px] font-bold text-[#001161] transition-all hover:bg-[#001161] hover:text-white active:scale-[0.98]`}
            >
              {buyLabel}
              <ChevronDown className="h-4 w-4 shrink-0" />
            </button>
          </div>
          {onVideo && (
            <button
              type="button"
              onClick={onVideo}
              className={`${FF} mt-4 inline-flex cursor-pointer items-center gap-2 text-[14px] font-bold text-[#001161]/70 underline-offset-4 hover:text-[#001161] hover:underline`}
            >
              <Play className="h-4 w-4" />
              {'Podívat se na ukázku videa'}
            </button>
          )}
        </div>
      </section>

      {/* Rozcestník funkcí + přepínač základní / rozšířený přístup v jednom panelu (Vítek 29. 11. 2026: „čistší a hezčí“) */}
      {tabs.length > 0 && (
        <div className={`${FF} mt-6 rounded-[24px] bg-[#f8f9fc] p-4 sm:p-5 lg:mt-8`}>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="text-[12px] font-bold uppercase tracking-[0.14em] text-[#001161]/45">{'Co v ní najdete'}</span>
            {accessToggle && (
              <div className="flex w-full rounded-[14px] bg-white p-1 ring-1 ring-[#001161]/8 sm:inline-flex sm:w-auto" role="group" aria-label="Typ přístupu">
                {([
                  ['zakladni', 'Základní', 'zdarma od 15 ks sešitů'],
                  ['rozsireny', 'Rozšířený', 'od 290 Kč měsíčně'],
                ] as const).map(([id, title, note]) => {
                  const on = level === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      aria-pressed={on}
                      onClick={() => setLevel(id)}
                      className={`flex-1 cursor-pointer rounded-[10px] px-5 py-[18px] text-left text-[14px] leading-tight transition-colors sm:flex-none ${
                        on ? (id === 'zakladni' ? 'bg-[#05ba84] text-white' : 'bg-[#001161] text-white') : 'text-[#001161]/70 hover:text-[#001161]'
                      }`}
                    >
                      <span className="font-bold">{title}</span>
                      <span className={`ml-1.5 font-normal ${on ? 'text-white/80' : 'text-[#001161]/45'}`}>{note}</span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            {tabs.map((t, i) => (
              <a
                key={t.id || i}
                href={`#funkce-${i}`}
                className="inline-flex items-center gap-2 rounded-[10px] bg-white px-3.5 py-2 text-[13px] font-semibold text-[#001161]/85 no-underline ring-1 ring-[#001161]/6 transition-all hover:text-[#001161] hover:ring-[#001161]/20"
              >
                <span className="h-2.5 w-2.5 rounded-[3px]" style={{ background: t.bgColor || '#dee4f1' }} aria-hidden />
                {String(t.contentHeadline || t.tabText || '').trim()}
              </a>
            ))}
          </div>
        </div>
      )}

      {/* Funkce jedna po druhé */}
      {tabs.map((t, i) => {
        // Méně textu (Vítek 28. 11. 2026): nejvýš jeden krátký odstavec a tři odrážky na funkci.
        const { paragraphs, bullets } = shortLines(t);
        const imageRight = i % 2 === 1;
        const fullVideo = fullVideoFor(t, featureVideos);
        const video = featureVideoFor(t, featureVideos);
        return (
          <section
            key={t.id || i}
            id={`funkce-${i}`}
            className="mt-6 grid scroll-mt-[88px] items-center gap-6 lg:mt-12 lg:grid-cols-2 lg:gap-12"
          >
            {featureAside?.[String(t.id)] ? (
              <div className={`min-w-0 ${imageRight ? 'lg:order-2' : ''}`}>{featureAside[String(t.id)]}</div>
            ) : (
              <FeaturePanel t={t} video={video} imageRight={imageRight} />
            )}
            <div className={`px-1 lg:px-4 ${imageRight ? 'lg:order-1' : ''}`}>
              <p className={`${FF} mb-3 text-[12px] font-bold uppercase tracking-[0.15em] text-[#001161]/40`}>
                {`${String(i + 1).padStart(2, '0')} · ${String(t.tabText || '').trim()}`}
              </p>
              <h2 className="mb-5 font-['Cooper_Light',serif] text-[30px] leading-tight text-[#001161] md:text-[38px]">
                {String(t.contentHeadline || t.tabText || '').trim()}
              </h2>
              {paragraphs.map((p, j) => (
                <p key={j} className={`${FF} mb-3 text-[16px] leading-relaxed text-[#001161]/70`}>{p}</p>
              ))}
              {bullets.length > 0 && (
                <ul className="flex flex-col gap-3">
                  {bullets.map((b, j) => (
                    <li key={j} className="flex items-start gap-3">
                      <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-[8px] bg-[#05ba84]/12">
                        <Check className="h-4 w-4 text-[#05ba84]" />
                      </span>
                      <span className={`${FF} text-[16px] leading-relaxed text-[#001161]/80`}>{b}</span>
                    </li>
                  ))}
                </ul>
              )}
              {t.contentLinkUrl && t.contentLinkLabel && (
                <Link to={t.contentLinkUrl} className={`${FF} mt-4 inline-block text-[15px] font-bold text-[#5b4fd8] no-underline hover:underline`}>
                  {`${t.contentLinkLabel} \u2192`}
                </Link>
              )}
              {fullVideo && (
                <button
                  type="button"
                  onClick={() => setPlaying({ src: fullVideo.src, title: String(t.contentHeadline || t.tabText || '').trim() })}
                  className={`${FF} group mt-6 inline-flex cursor-pointer items-center gap-3 rounded-[14px] bg-[#7C3AED] py-2 pl-2 pr-5 text-[15px] font-bold text-white transition-all hover:bg-[#6D28D9] active:scale-[0.98]`}
                >
                  <span className="flex h-9 w-9 items-center justify-center rounded-[10px] bg-white text-[#7C3AED]">
                    <Play className="ml-0.5 h-4 w-4 fill-current" />
                  </span>
                  {'Pustit video'}
                  <span className="font-semibold text-white/75">{fullVideo.len}</span>
                </button>
              )}
            </div>
          </section>
        );
      })}

      {afterFeatures}

      {/* Portál do body: předek stránky má transform (animace), takže fixed vrstva by se jinak ukázala mimo obrazovku. */}
      {playing && typeof document !== 'undefined' && createPortal(
        <div
          role="dialog"
          aria-modal="true"
          aria-label={playing.title}
          className="fixed inset-0 z-[100] flex items-center justify-center bg-[#001161]/70 p-4"
          onClick={() => setPlaying(null)}
        >
          <div className="relative w-full max-w-[960px]" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              onClick={() => setPlaying(null)}
              aria-label="Zavřít video"
              className={`${FF} absolute -top-10 right-0 cursor-pointer text-[15px] font-bold text-white`}
            >
              {'Zavřít ✕'}
            </button>
            <video
              src={publicAssetUrl(`${playing.src}.mp4`)}
              poster={publicAssetUrl(`${playing.src}.jpg`)}
              controls
              autoPlay
              playsInline
              className="w-full rounded-[16px] bg-black"
            />
          </div>
        </div>
      , document.body)}

      {/* Mezikrok k nákupu */}
      {tabs.length > 0 && (
        <div className="mt-6 flex flex-col items-center gap-3 rounded-[32px] bg-[#f8f9fc] px-6 py-10 text-center lg:mt-12">
          <p className="font-['Cooper_Light',serif] text-[26px] leading-tight text-[#001161] md:text-[32px]">
            {'Vyzkoušejte si to ve třídě'}
          </p>
          <p className={`${FF} max-w-[560px] text-[15px] leading-relaxed text-[#001161]/65`}>
            {ctaNote}
          </p>
          <div className="mt-2 flex flex-col gap-3 sm:flex-row">
            <button
              type="button"
              onClick={onTry}
              className={`${FF} cursor-pointer rounded-[14px] bg-[#7C3AED] px-6 py-3.5 text-[15px] font-bold text-white transition-all hover:bg-[#6D28D9] active:scale-[0.98]`}
            >
              {'Vyzkoušet zdarma'}
            </button>
            <button
              type="button"
              onClick={onBuy}
              className={`${FF} cursor-pointer rounded-[14px] border-2 border-[#001161] px-6 py-3.5 text-[15px] font-bold text-[#001161] transition-all hover:bg-[#001161] hover:text-white active:scale-[0.98]`}
            >
              {buyLabel}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
