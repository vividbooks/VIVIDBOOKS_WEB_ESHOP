import React, { useState } from 'react';
import { HERO_LOOP_RATE } from '../config/heroLoop';
import { motion } from 'motion/react';
import { Link, Navigate, useNavigate, useParams } from 'react-router';
import { DigitalLicensePresentation } from './DigitalLicensePresentation';
import { TabletMockup } from './DeviceMockups';
import { SeriesCards } from './SeriesCards';
import { useProducts } from '../contexts/ProductsContext';
import { publicAssetUrl } from '../utils/publicAssetUrl';
import { ArrowRight, Clock, ExternalLink, Sparkles } from 'lucide-react';
import { SEOHead } from './SEOHead';
import { HeroAplikaceVideoBackground } from './HeroAplikaceVideoSlide';
import { SubjectTabsSection, type SubjectExtraTab } from './SubjectTabsSection';
import { subjectAppGroups } from './SubjectMiniApps';
import { APP_ENTRY_PATH, APP_PREVIEW_URL } from '../config/publicUrls';
import { APP_ENTRY_RESET_PARAM } from '@/lib/appEntryChoice';
import { formatTypography } from '../utils/formatTypography';

/**
 * Stránka Nová aplikace — ve stejném vizuálním jazyce jako stránky sešitů a předmětů:
 * nadpisy Cooper Light, tmavě modrá + fialová, zaoblené karty na světlém podkladu.
 */

const FF = "'Fenomen Sans', sans-serif";
const COOPER = "'Cooper Light', serif";

/**
 * Tahle stránka je celá o nové aplikaci, takže se rozcestník musí zeptat i toho, kdo si
 * dřív vybral původní aplikaci — jinak by tlačítko slibovalo novou a otevřelo starou.
 */
const APP_ENTRY_CHOOSE_URL = `${APP_ENTRY_PATH}?${APP_ENTRY_RESET_PARAM}=1`;

const NEWS: { kicker: string; title: string; text: string }[] = [
  {
    kicker: 'Účet a přihlášení',
    title: 'Jeden účet, jedno přihlášení',
    text:
      'Konec přepínání a dvojího přihlašování. Knihovna, vaše materiály i vividboardy jsou nově pod jedním účtem Vividbooks. Přihlásíte se kódem školy, e-mailem, přes Google nebo Microsoft — a kód školy si pak už nemusíte pamatovat.',
  },
  {
    kicker: 'Vividbooks AI',
    title: 'Umělá inteligence napříč celou aplikací',
    text:
      'Asistent vám pomůže s přípravou přímo u lekce. Vytvoří test nebo otázky, zjednoduší náročný text pro slabší žáky, navrhne aktivitu — a pamatuje si, na čem jste pracovali.',
  },
  {
    kicker: 'Dokumenty',
    title: 'Nové jednotné zobrazení materiálů',
    text:
      'Lekce, učební texty i metodiky jsou teď přehlednější. Čtenářský mód zvětší text pro celou třídu, materiál si zkopírujete a upravíte, sdílíte odkazem nebo vytisknete.',
  },
  {
    kicker: 'Pracovní listy',
    title: 'Nový editor pracovních listů',
    text:
      'Sestavte pracovní list z hotových bloků — texty, obrázky, tabulky i otázky. Nemusíte začínat od nuly: vezměte připravený list, upravte si ho a vytiskněte, klidně i se správným řešením.',
  },
  {
    kicker: 'Nekonečná nástěnka',
    title: 'Nekonečná nástěnka — plátno bez hranic',
    text:
      'Volná plocha bez hranic. Rozmístíte text, kresby, obrázky i názorné matematické pomůcky — počítadla, číselné osy, domina, desítkové rámečky. Jako stvořené pro společný výklad na prvním stupni.',
  },
  {
    kicker: 'Vividboard',
    title: 'Promítání bez studentů a soutěžní módy',
    text:
      'Promítání bez studentů zvládne výklad i vyvolávání žáků i tam, kde jsou telefony zakázané — žáci nepotřebují vůbec nic. Soutěžní režimy (soutěž, týmy, duely) výuku oživí a editor vividboardu je výrazně intuitivnější.',
  },
  {
    kicker: 'Početník',
    title: 'Početník — chytré procvičování matematiky',
    text:
      'Procvičování matematiky, které se přizpůsobí každému žákovi: slabší podrží, rychlejší popožene — a herní styl děti baví. Zadáte ho ve třídě, na doma i jako součást pracovního listu.',
  },
  {
    kicker: 'Výsledky žáků',
    title: 'Přehled výsledků z testů a procvičování',
    text:
      'Výsledky testů, procvičování i vividboardů máte na jednom místě — po žácích i po úlohách. Správu tříd a úkolů postupně rozšiřujeme.',
  },
];

const NEWS_TAB_COLORS = ['#fee0ad', '#89f2ce', '#dee4f1', '#ffbe7a', '#ffc5b6'] as const;

/** Náhledy novinek: public/aplikace/news-XX-….png */
const NEWS_IMAGES: Partial<Record<number, string>> = {
  0: '/aplikace/news-01-knihovna.png',
  1: '/aplikace/news-02-ai.png',
  2: '/aplikace/news-03-dokumenty.png',
  3: '/aplikace/news-04-pracovni-listy.png',
  4: '/aplikace/news-05-nastenka.png',
  5: '/aplikace/news-06-vividboard.png',
  6: '/aplikace/news-07-pocetnik.png',
  7: '/aplikace/news-08-moje-tridy.png',
};

const NEWS_TABS: SubjectExtraTab[] = NEWS.map((item, idx) => ({
  id: `aplikace-news-${idx + 1}`,
  tabText: item.kicker,
  contentHeadline: item.title,
  contentRichText: item.text,
  bgColor: NEWS_TAB_COLORS[idx % NEWS_TAB_COLORS.length],
  ...(NEWS_IMAGES[idx] ? { contentImage: NEWS_IMAGES[idx], contentImageFit: 'contain' as const } : {}),
  order: idx + 1,
}));

type Topic = {
  /** Slug článku v Novinkách, na který dlaždice vede. */
  slug: string;
  image: string;
  title: string;
  bullets: [string, string, string];
};

const TOPICS: Topic[] = [
  {
    slug: 'nova-aplikace-vividbooks-jeden-ucet-a-nova-knihovna',
    image: '/aplikace/tema-01-nova-aplikace.webp',
    title: 'Nová aplikace a knihovna pod jedním účtem',
    bullets: [
      'Jeden účet pro knihovnu i Vividboard, bez přepínání',
      'Čtenářský mód a ovládání zoomu pro interaktivní tabuli',
      'Kódy stránek: z papírového sešitu skočíte přímo do aplikace',
    ],
  },
  {
    slug: 'vividbooks-ai-asistent-ktery-zna-nase-ucebnice',
    image: '/aplikace/tema-02-umela-inteligence.webp',
    title: 'Vividbooks AI napříč celou aplikací',
    bullets: [
      'Z chatu rovnou test nebo interaktivní board',
      'Umí pracovat i s vaším vlastním PDF',
      'Formativní hodnocení testů, které si můžete doladit',
    ],
  },
  {
    slug: 'novy-editor-pracovnich-listu',
    image: '/aplikace/tema-03-pracovni-listy.webp',
    title: 'Nový editor pracovních listů',
    bullets: [
      'Texty, obrázky, volný prostor i hotové aktivity',
      'Otázky systém chápe jako otázky — list převedete na board',
      'Sady příkladů vygeneruje Početník podle ročníku a úrovní',
    ],
  },
  {
    slug: 'novy-vividboard-aktivity-a-soutezni-rezimy',
    image: '/aplikace/tema-04-vividboard.webp',
    title: 'Nový Vividboard a soutěžní režimy',
    bullets: [
      'Klávesnice na příklady, videokvíz, poznávačka, kartičky',
      'Soutěž, týmy i duely — nebo promítání zcela bez telefonů',
      'Obsah ze starého Vividboardu si jednorázově přenesete',
    ],
  },
  {
    slug: 'pocetnik-adaptivni-procvicovani-matematiky',
    image: '/aplikace/tema-05-pocetnik.webp',
    title: 'Početník: adaptivní procvičování matematiky',
    bullets: [
      'Tři režimy: procvičovat hned, zadat ve výuce, vytisknout sadu',
      'Úroveň se mění podle odpovědí, ne podle pořadí úloh',
      'Ve vyhodnocení vidíte úspěšnost po jednotlivých úrovních',
    ],
  },
];

/* ── Stavební prvky ───────────────────────────────────────────── */

function PrimaryButton({ children, className = '' }: { children: React.ReactNode; className?: string }) {
  return (
    <Link
      to={APP_ENTRY_CHOOSE_URL}
      target="_blank"
      rel="noopener noreferrer"
      className={`inline-flex items-center justify-center gap-2 rounded-[14px] bg-[#5b4fd8] px-6 py-[15px] text-[15px] font-bold text-white no-underline shadow-[0_6px_20px_rgba(91,79,216,0.35)] transition-all hover:scale-[1.02] hover:bg-[#4c40c7] active:scale-[0.98] ${className}`}
      style={{ fontFamily: FF }}
    >
      {children}
    </Link>
  );
}

function PreviewButton() {
  return (
    <a
      href={APP_PREVIEW_URL}
      target="_blank"
      rel="noopener noreferrer"
      className="inline-flex items-center justify-center gap-2 rounded-[14px] border border-[#001161]/12 bg-white px-6 py-[15px] text-[15px] font-bold text-[#001161] no-underline transition-colors hover:bg-[#f5f7fb]"
      style={{ fontFamily: FF }}
    >
      <Sparkles className="h-4 w-4 text-[#5b4fd8]" />
      {'Vyzkoušet bez přihlášení'}
    </a>
  );
}

function SectionTitle({ title, lead, center = false }: { title: string; lead?: string; center?: boolean }) {
  return (
    <div className={`mb-8 ${center ? 'text-center' : ''}`}>
      <h2 className="text-[30px] leading-tight text-[#001161] md:text-[40px]" style={{ fontFamily: COOPER }}>
        {formatTypography(title)}
      </h2>
      {lead ? (
        <p
          className={`mt-2 max-w-[640px] text-[15px] leading-relaxed text-[#001161]/60 ${center ? 'mx-auto' : ''}`}
          style={{ fontFamily: FF }}
        >
          {formatTypography(lead)}
        </p>
      ) : null}
    </div>
  );
}

function TopicTile({ topic, wide = false }: { topic: Topic; wide?: boolean }) {
  return (
    <Link
      to={`/novinky/${topic.slug}`}
      className={`group flex flex-col overflow-hidden rounded-[24px] bg-white no-underline ring-1 ring-[#001161]/6 transition-transform hover:-translate-y-1 ${
        wide ? 'md:col-span-2 md:flex-row' : ''
      }`}
    >
      <div className={`bg-[#eef1f7] ${wide ? 'md:w-1/2' : ''}`}>
        <img
          src={topic.image}
          alt={topic.title}
          loading="lazy"
          className={`w-full aspect-[1240/820] object-cover ${wide ? 'md:h-full md:aspect-auto' : ''}`}
        />
      </div>
      <div className={`flex flex-1 flex-col p-6 md:p-7 ${wide ? 'md:w-1/2 md:justify-center' : ''}`}>
        <h3 className="text-[22px] leading-[1.2] text-[#001161] md:text-[26px]" style={{ fontFamily: COOPER }}>
          {formatTypography(topic.title)}
        </h3>
        <ul className="mt-4 space-y-2">
          {topic.bullets.map((bullet) => (
            <li key={bullet} className="flex gap-2.5 text-[14.5px] leading-snug text-[#001161]/70" style={{ fontFamily: FF }}>
              <span aria-hidden className="mt-[7px] size-[6px] shrink-0 rounded-full bg-[#5b4fd8]" />
              {formatTypography(bullet)}
            </li>
          ))}
        </ul>
        <span
          className="mt-6 inline-flex items-center gap-1.5 text-[14.5px] font-bold text-[#5b4fd8] group-hover:underline"
          style={{ fontFamily: FF }}
        >
          {'Číst celý článek'}
          <ArrowRight className="h-4 w-4" />
        </span>
      </div>
    </Link>
  );
}

/** Aplikace k předmětům: přepínač předmětů nahoře, karty aplikací pod ním. */
function SubjectAppsSection() {
  const groups = subjectAppGroups().filter((g) => g.apps.length > 0);
  const [active, setActive] = useState(groups[0]?.subject ?? '');
  const current = groups.find((g) => g.subject === active) ?? groups[0];
  if (!current) return null;
  return (
    <section className="px-5 py-16 sm:px-8 md:px-12 md:py-20">
      <div className="mx-auto max-w-[1180px]">
        <SectionTitle
          title="Aplikace k předmětům"
          lead="Simulace, rýsování, periodická tabulka a další miniaplikace najdete v knihovně u každého předmětu. Pustíte je na tabuli i žákům do tabletu."
        />
        <div className="mb-6 flex flex-wrap gap-2" role="tablist" aria-label="Předmět">
          {groups.map((g) => (
            <button
              key={g.subject}
              type="button"
              role="tab"
              aria-selected={g.subject === current.subject}
              onClick={() => setActive(g.subject)}
              className={`cursor-pointer rounded-[12px] px-4 py-2 text-[14px] font-bold transition-colors ${
                g.subject === current.subject ? 'bg-[#001161] text-white' : 'bg-[#eef0f6] text-[#001161]/70 hover:text-[#001161]'
              }`}
              style={{ fontFamily: FF }}
            >
              {g.subject}
            </button>
          ))}
        </div>
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {current.apps.map((app) => (
            <li key={app.name} className="flex gap-4 rounded-[20px] bg-[#f8f9fc] p-4 ring-1 ring-[#001161]/6">
              <img
                src={app.icon}
                alt=""
                loading="lazy"
                className={`h-14 w-14 shrink-0 rounded-[14px] shadow-sm ${app.iconContain ? 'bg-white object-contain p-2.5' : 'object-cover'}`}
              />
              <div className="min-w-0" style={{ fontFamily: FF }}>
                <p className="flex flex-wrap items-baseline gap-x-2">
                  <span className="text-[16px] font-bold text-[#001161]">{app.name}</span>
                  <span className="text-[12px] font-bold text-[#001161]/40">{app.stage}</span>
                </p>
                <p className="mt-1 text-[13px] leading-snug text-[#001161]/62">{formatTypography(app.body)}</p>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

/* ── Stránka ──────────────────────────────────────────────────── */

/* ── Extra funkce (doplněk k digitálním učebnicím) ─────────────── */

/** Cena doplňku dohromady (Vítek 28. 11. 2026). */
export const EXTRA_PRICE_LABEL = '149 Kč měsíčně';

/** Barva okraje neprůhledných náhledů (změřeno z obrázků). */
const NEWS_IMAGE_BG: Partial<Record<number, string>> = { 4: '#373857', 5: '#e9edf6' };

/** Strany, na kterých je náhled oříznutý — tam vychází z hrany panelu (Vítek 28. 11. 2026). */
const NEWS_IMAGE_ANCHOR: Partial<Record<number, string>> = { 1: 'bottom', 2: 'bottom', 3: 'right bottom', 4: 'bottom', 7: 'right bottom' };

const li = (items: readonly string[]) => items.map((b) => `✅ ${b}`).join('\n');
const newsTab = (idx: number, extraBullets: readonly string[] = []) => ({
  id: `extra-news-${idx}`,
  tabText: NEWS[idx].kicker,
  contentHeadline: NEWS[idx].title,
  contentRichText: `${NEWS[idx].text}${extraBullets.length ? `\n${li(extraBullets)}` : ''}`,
  // Panel v barvě podkladu obrázku — neprůhledné snímky by jinak měly dvojité pozadí.
  bgColor: NEWS_IMAGE_BG[idx] ?? NEWS_TAB_COLORS[idx % NEWS_TAB_COLORS.length],
  contentImage: NEWS_IMAGES[idx],
  contentImageFlat: idx in NEWS_IMAGE_BG,
  contentImageAnchor: NEWS_IMAGE_ANCHOR[idx],
});

export type ExtraFunkce = {
  slug: string;
  title: string;
  /** Krátký popis na kartě rozcestníku. */
  card: string;
  image: string;
  /** Smyčka ze záznamu aplikace do hero (cesta v public/ bez přípony; vznikne .mp4 + .jpg). */
  heroVideo?: string;
  bg: string;
  lead: string;
  /** Zvýrazněný štítek v hlavičce (např. kdy funkci spouštíme). */
  soon?: string;
  tabs: { id: string; tabText: string; contentHeadline: string; contentRichText: string; bgColor: string; contentImage?: string; contentImageFlat?: boolean; contentImageAnchor?: string }[];
  /** Článek v Novinkách s podrobnostmi. */
  article?: Topic;
  /** Původní stránka webu k funkci. */
  more?: { label: string; to: string };
};

/** Texty jsou převzaté ze stávajícího webu (novinky nové aplikace, stránka Vividboard) — nic nového se netvrdí. */
export const EXTRA_FUNKCE: ExtraFunkce[] = [
  {
    slug: 'vividboard',
    title: 'Vividboard – tvorba vlastních materiálů',
    card: 'Vlastní interaktivní lekce, kvízy, testy, pracovní listy a nástěnky',
    image: '/aplikace/tema-04-vividboard.webp',
    bg: '#fee0ad',
    lead: NEWS[5].text,
    tabs: [
      { id: 'vb-1', tabText: 'Editor', contentHeadline: 'Vytvořte si vlastní online interaktivní učební materiál', contentRichText: 'Využijte náš jednoduchý editor k vytvoření informačních a obsahových obrazovek. Ve Vividboardu vytvoříte nejen informační prezentace, ale i interaktivní aktivity.', bgColor: '#dee4f1', contentImage: '/vividboard/krok-1-editor.png', contentImageFlat: true, contentImageAnchor: 'right' },
      { id: 'vb-2', tabText: 'Promítání a sdílení', contentHeadline: 'Přehrávejte ho nebo sdílejte', contentRichText: `Vytvořený obsah můžete promítat, zapojit studenty přes jejich zařízení, poslat studentům na později nebo vytvořit soutěž.\n${li(TOPICS[3].bullets)}`, bgColor: '#4f5971', contentImage: '/vividboard/krok-2-responzivni.webp', contentImageFlat: true, contentImageAnchor: 'left' },
      { id: 'vb-3', tabText: 'Výsledky', contentHeadline: 'Analyzujte výsledky', contentRichText: 'Zajímá vás celkový přehled úspěšnosti studentů? V sekci analýza získáte přehled o tom, jak je téma problematické a jak mu studenti rozumí.', bgColor: '#dee5f0', contentImage: '/vividboard/krok-3-prehled.webp', contentImageFlat: true, contentImageAnchor: 'right bottom' },
      // Vividboard a tvorba vlastních materiálů je jedno a totéž (Vítek 28. 11. 2026) — pracovní listy, nástěnka a dokumenty patří sem.
      newsTab(3, TOPICS[2].bullets), newsTab(4), newsTab(2),
    ],
    article: TOPICS[3],
    more: { label: 'Celá stránka o Vividboardu', to: '/vividboard' },
  },
  {
    slug: 'moje-trida',
    title: 'Moje třída',
    card: 'Výsledky mojí třídy z testů, procvičování i vividboardů. Chystáme na začátek roku 2027.',
    image: '/aplikace/news-08-moje-tridy.png',
    bg: '#dee4f1',
    // Vítek 5. 12. 2026: Moje třídu chystáme na začátek roku 2027 — musí to být vidět.
    soon: 'Chystáme na začátek roku 2027',
    lead: 'Výsledky testů, procvičování i vividboardů budete mít na jednom místě — po žácích i po úlohách.',
    // Texty podle toho, co v aplikaci opravdu je (větev production, 28. 11. 2026); správa tříd běží zatím v pilotu.
    tabs: [
      { id: 'mt-1', tabText: 'Výsledky', contentHeadline: 'Přehled výsledků z testů a procvičování', contentRichText: `Každá hodina, kterou pustíte živě nebo nasdílíte, se uloží do přehledu.\n${li(['Název, typ (živě / sdílení), třída, datum, průměr a počet žáků', 'Filtr podle měsíce a předmětu', 'Jedním kliknutím detail celé relace'])}`, bgColor: '#dee4f1', contentImage: '/aplikace/funkce-trida-vysledky.jpg', contentImageAnchor: 'right bottom' },
      { id: 'mt-2', tabText: 'Detail hodiny', contentHeadline: 'Po žácích i po otázkách', contentRichText: `U každé otázky vidíte, kolik žáků zvolilo kterou odpověď, a u každého žáka jeho odpověď vedle správné.\n${li(['Řazení otázek podle pořadí, nejsnazší a nejtěžší', 'Stažení výsledků jako CSV nebo PDF, sdílecí odkaz i sdílení se žákem', 'AI doporučení a formativní hodnocení, které si můžete doladit'])}`, bgColor: '#89f2ce', contentImage: '/aplikace/funkce-trida-relace.jpg', contentImageAnchor: 'bottom' },
      { id: 'mt-3', tabText: 'Třídy a úkoly · připravujeme', contentHeadline: 'Zadání testu nebo procvičování celé třídě', contentRichText: `Chystáme na začátek roku 2027.\n${li(['Test z knihovny, procvičování nebo vlastní práce', 'Teď v hodině přes QR kód, nebo na doma s termínem', 'Úkoly a testy třídy přehledně pod sebou'])}`, bgColor: '#fee0ad', contentImage: '/aplikace/funkce-trida-ukoly.jpg', contentImageAnchor: 'right' },
      { id: 'mt-4', tabText: 'Profil žáka · připravujeme', contentHeadline: 'Vývoj výsledků každého žáka', contentRichText: `Chystáme na začátek roku 2027.\n${li(['Vývoj výsledků a průměr za období', 'Hodnocení od učitele a formativní hodnocení', 'Samostatné procvičování žáků za posledních 14 dní'])}`, bgColor: '#dee4f1', contentImage: '/aplikace/news-08-moje-tridy.png', contentImageAnchor: 'right bottom' },
    ],
  },
  {
    slug: 'ai-asistent',
    title: 'AI asistent',
    card: 'Asistent, který zná naše učebnice a pomůže s přípravou',
    image: '/aplikace/funkce-ai-hero.jpg',
    heroVideo: 'aplikace/funkce-ai-hero',
    bg: '#89f2ce',
    lead: 'Asistent, který zná materiály Vividbooks: připraví test, procvičování, pracovní list i celou hodinu a u odpovědí uvádí zdroje.',
    // Jen to, co aplikace opravdu umí (ověřeno v kódu vividbooks-ultra a v aplikaci 29. 11. 2026).
    // Vizuály = skutečné prvky aplikace vyříznuté ze skutečných konverzací v historii chatu, jako prvky na stránce matematiky.
    // contentImageAnchor ' ' = volný prvek uprostřed panelu (vypne automatické hledání oříznuté hrany, které stín prvku plete).
    tabs: [
      { id: 'ai-1', tabText: 'Začátek', contentHeadline: 'Stačí napsat, co potřebujete', contentRichText: 'Na úvodní stránce knihovny vám asistent nabídne, čím začít, a doptá se jen na to podstatné.', bgColor: '#dee4f1', contentImage: '/aplikace/funkce-ai-start-karty.webp', contentImageAnchor: ' ' },
      { id: 'ai-2', tabText: 'Test a procvičování', contentHeadline: 'Test i procvičování jako Vividboard', contentRichText: 'Napíšete téma a ročník, asistent připraví aktivity z materiálů knihovny a vy je rovnou otevřete v boardu.', bgColor: '#89f2ce', contentImage: '/aplikace/funkce-ai-aktivity.webp', contentImageAnchor: 'bottom' },
      { id: 'ai-3', tabText: 'Pracovní list', contentHeadline: 'Pracovní list na míru', contentRichText: 'Hotový list uvidíte rovnou v chatu a jedním kliknutím ho otevřete v editoru.', bgColor: '#fee0ad', contentImage: '/aplikace/funkce-ai-list-karta.webp', contentImageAnchor: ' ' },
      { id: 'ai-4', tabText: 'Zdroje', contentHeadline: 'Odpovídá z ověřených materiálů', contentRichText: 'U odpovědí vidíte lekce, učební texty a boardy Vividbooks, ze kterých asistent vychází.', bgColor: '#ffc5b6', contentImage: '/aplikace/funkce-ai-zdroje-karty.webp', contentImageAnchor: ' ' },
      { id: 'ai-5', tabText: 'Celá hodina', contentHeadline: 'Od odpovědi k celé hodině', contentRichText: 'Z každé odpovědi pokračujete dál: pracovní list, test, procvičování nebo příprava celé hodiny.', bgColor: '#d9ccff', contentImage: '/aplikace/funkce-ai-pokracovani.webp', contentImageAnchor: ' ' },
    ],
  },
];

function ExtraFunkcePicker() {
  return (
    <section id="extra-funkce" className="mt-10 scroll-mt-[88px] lg:mt-16">
      <h2 className="font-['Cooper_Light',serif] text-[30px] leading-tight text-[#001161] md:text-[38px]">
        {formatTypography('K tomu všemu extra funkce')}
      </h2>
      <p className="mt-3 mb-6 max-w-[60ch] text-[16px] leading-relaxed text-[#001161]/70" style={{ fontFamily: FF }}>
        {formatTypography(`Vividboard pro tvorbu vlastních materiálů, Moje třída a AI asistent. Celý doplněk dohromady za ${EXTRA_PRICE_LABEL}.`)}
      </p>
      <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
        {EXTRA_FUNKCE.map((f) => (
          <Link
            key={f.slug}
            // Vividboard má svou původní stránku webu (Vítek 28. 11. 2026) — karta vede rovnou na ni.
            to={f.slug === 'vividboard' ? '/vividboard' : `/aplikace/${f.slug}`}
            className="group flex flex-col overflow-hidden rounded-[20px] bg-[#f8f9fc] no-underline transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_12px_32px_-12px_rgba(0,17,97,0.25)]"
          >
            <div className="p-4 pb-0">
              <span className="inline-flex rounded-[10px] bg-white px-3 py-1 text-[12px] font-bold text-[#001161]/75" style={{ fontFamily: FF }}>
                {'Extra funkce'}
              </span>
            </div>
            <div className="mx-4 mt-3 overflow-hidden rounded-[14px]" style={{ background: f.bg }}>
              <img src={f.image} alt="" loading="lazy" className="aspect-[1240/820] w-full object-cover" />
            </div>
            <div className="p-4 lg:p-5" style={{ fontFamily: FF }}>
              <p className="text-[20px] font-bold leading-tight text-[#001161]">{f.title}</p>
              <p className="mt-1.5 text-[15px] leading-snug text-[#001161]/70">{formatTypography(f.card)}</p>
            </div>
          </Link>
        ))}
      </div>
    </section>
  );
}

/** Původní obsah stránky Nová aplikace (novinky, aplikace k předmětům, pět témat) — pod Tvorbou vlastních materiálů. */
function OriginalAplikaceSections() {
  return (
    <div className="mt-10 lg:mt-16">
      <section id="novinky">
        <SectionTitle
          title="Co je v aplikaci nového"
          lead="Vyberte novinku v menu vlevo — u každé uvidíte, co se mění a v čem vám aplikace usnadní práci."
        />
        <div className="-mx-3 sm:-mx-4 lg:-ml-3 lg:-mr-6">
          <SubjectTabsSection subject="Fyzika" displayName="Fyzika" light staticTabs={NEWS_TABS} hideSectionHeading />
        </div>
      </section>
      <div className="-mx-3 sm:-mx-4 lg:-ml-3 lg:-mr-6">
        <SubjectAppsSection />
      </div>
      <section id="temata" className="rounded-[32px] bg-[#f8f9fc] px-5 py-12 sm:px-8 md:px-10 md:py-14">
        <SectionTitle
          title="Pět témat podrobně"
          lead="Ke každé novince máme článek s ukázkami a záznamem miniwebináře, kde ji ukazujeme naživo."
        />
        <div className="grid gap-6 md:grid-cols-2 md:gap-7">
          {TOPICS.map((topic, idx) => (
            <TopicTile key={topic.slug} topic={topic} wide={TOPICS.length % 2 === 1 && idx === TOPICS.length - 1} />
          ))}
        </div>
      </section>
    </div>
  );
}

/** Stránka jedné extra funkce — stejná stavba jako stránka digitální učebnice předmětu. */
export function ExtraFunkcePage() {
  const navigate = useNavigate();
  const { funkce } = useParams();
  const f = EXTRA_FUNKCE.find((x) => x.slug === funkce);
  if (funkce === 'tvorba-materialu' || funkce === 'vividboard') return <Navigate to="/vividboard" replace />;
  if (!f) return <Navigate to="/aplikace" replace />;
  return (
    <motion.div
      key={f.slug}
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35 }}
      className="min-h-screen bg-white pb-16"
    >
      <SEOHead title={`${f.title} | Vividbooks`} path={`/aplikace/${f.slug}`} description={f.lead} />
      <DigitalLicensePresentation
        subjectLabel="Extra funkce"
        title={f.title}
        description={f.lead}
        heroImage={f.image}
        heroBg={f.bg}
        heroNode={f.heroVideo ? (
          <TabletMockup className="w-full max-w-[520px]">
            <video
              src={publicAssetUrl(`${f.heroVideo}.mp4`)}
              poster={publicAssetUrl(`${f.heroVideo}.jpg`)}
              className="h-full w-full object-cover object-top"
              autoPlay
              muted
              loop
              playsInline
              preload="metadata"
              aria-label={`Ukázka: ${f.title} v aplikaci`}
            />
          </TabletMockup>
        ) : undefined}
        tabs={f.tabs}
        highlight={f.soon}
        onTry={() => navigate('/vyzkousejte')}
        onBuy={() => navigate('/aplikace#extra-funkce')}
        buyLabel="Všechny extra funkce"
        ctaNote={`Vividboard pro tvorbu vlastních materiálů, Moje třída a AI asistent jsou jeden doplněk k digitálním učebnicím — dohromady za ${EXTRA_PRICE_LABEL}.`}
        afterFeatures={
          <>
            {(f.article || f.more) && (
              <div className="mt-6 grid gap-6 md:grid-cols-2 lg:mt-12">
                {f.article && <TopicTile topic={f.article} wide />}
              </div>
            )}
            {f.more && (
              <Link
                to={f.more.to}
                className="mt-5 inline-flex items-center gap-1.5 text-[15px] font-bold text-[#5b4fd8] no-underline hover:underline"
                style={{ fontFamily: FF }}
              >
                {f.more.label}
                <ArrowRight className="h-4 w-4" />
              </Link>
            )}
            {f.slug === 'vividboard' && <OriginalAplikaceSections />}
          </>
        }
      />
    </motion.div>
  );
}

/** Předměty s veřejnou digitální učebnicí — karta vede na stránku digitální učebnice předmětu. */
const DIGITAL_SUBJECTS: { group: string; title: string; category: string }[] = [
  { group: 'Matematika 2. stupeň', title: 'Matematika 2. stupeň', category: 'Matematika 2. stupeň' },
  { group: 'Fyzika', title: 'Fyzika', category: 'Fyzika' },
  { group: 'Přírodopis', title: 'Přírodopis', category: 'Přírodopis' },
  { group: 'Chemie', title: 'Chemie', category: 'Chemie' },
  { group: 'Matematika 1. stupeň', title: 'Matematika 1. stupeň', category: 'Matematika 1. stupeň' },
  { group: 'Český jazyk', title: 'Český jazyk', category: 'Český jazyk' },
  { group: 'Prvouka', title: 'Prvouka', category: 'Prvouka' },
];

function DigitalSubjectPicker() {
  const navigate = useNavigate();
  const { products } = useProducts();
  const items = DIGITAL_SUBJECTS.map((s) => ({
    ...s,
    product: products.find((p: any) => p.type === 'online' && !p.unpublished && !p.hideFromCatalog && p.category === s.category),
  })).filter((s) => s.product);
  if (items.length === 0) return null;
  return (
    <section id="predmety" className="mt-8 scroll-mt-[88px] lg:mt-12">
      <h2 className="font-['Cooper_Light',serif] text-[30px] leading-tight text-[#001161] md:text-[38px]">
        {formatTypography('Každý předmět to má jinak')}
      </h2>
      <p className="mt-3 mb-6 max-w-[60ch] text-[16px] leading-relaxed text-[#001161]/70" style={{ fontFamily: FF }}>
        {formatTypography('Klikněte na předmět, který vás zajímá, a podívejte se na jeho digitální učebnici.')}
      </p>
      <div className="-mx-3 flex gap-3 overflow-x-auto px-3 pb-2 snap-x snap-mandatory md:mx-0 md:grid md:grid-cols-2 md:gap-5 md:overflow-visible md:px-0 md:pb-0 xl:grid-cols-4" style={{ scrollbarWidth: 'none' }}>
        {items.map((s) => (
          <SeriesCards
            key={s.group}
            mainGroup={s.group}
            books={[]}
            digitalProduct={s.product as any}
            navigate={navigate}
            onlyDigital
            digitalTitle={s.title}
          />
        ))}
      </div>
    </section>
  );
}

export function AplikacePage() {
  const navigate = useNavigate();
  return (
    <motion.div
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35 }}
      className="min-h-screen bg-white pb-16"
    >
      <SEOHead
        title="Digitální učebnice Vividbooks"
        path="/aplikace"
        description="Digitální učebnice Vividbooks: knihovna, lekce, procvičování, vividboard i umělá inteligence na jednom místě, pod jedním přihlášením. Vyberte předmět a podívejte se, co jeho digitální učebnice umí."
      />

      {/* Stejná stavba jako stránka digitální učebnice předmětu; pod úvodem místo funkcí výběr předmětu. */}
      <DigitalLicensePresentation
        subjectLabel="Digitální učebnice"
        title="Všechno pro výuku na jednom místě"
        description="Digitální učebnici můžete používat místo tištěné, nebo jako doplněk ke klasickým sešitům a učebnicím — záleží na vás. Tak jako tak v ní najdete spoustu funkcí, které vám usnadní život."
        heroBg="#f8f9fc"
        heroNode={
          <video
            src={publicAssetUrl('aplikace/uvod-smycka.mp4')}
            poster={publicAssetUrl('aplikace/uvod-smycka.jpg')}
            // zpomaleně (Vítek 28. 11. 2026: „klidně hodně zpomal“), dokud nebudou smyčky přerenderované pomaleji
            onLoadedMetadata={(e) => { e.currentTarget.playbackRate = HERO_LOOP_RATE; }}
            onPlay={(e) => { e.currentTarget.playbackRate = HERO_LOOP_RATE; }}
            className="-m-6 w-[calc(100%+3rem)] max-w-none sm:-m-10 sm:w-[calc(100%+5rem)]"
            autoPlay
            muted
            loop
            playsInline
            preload="metadata"
            aria-label="Ukázka aplikace Vividbooks"
          />
        }
        tabs={[]}
        onTry={() => navigate('/vyzkousejte')}
        onBuy={() => document.getElementById('predmety')?.scrollIntoView({ behavior: 'smooth', block: 'start' })}
        buyLabel="Vybrat předmět"
        afterFeatures={
          <>
            <DigitalSubjectPicker />
            <ExtraFunkcePicker />
            {/* Přechod z původní aplikace */}
            <div className="mt-8 flex flex-col gap-4 rounded-[24px] bg-[#f5f3ff] p-5 sm:flex-row sm:items-center sm:p-6 lg:mt-12">
              <span className="grid size-12 shrink-0 place-items-center rounded-[14px] bg-white text-[#5b4fd8] shadow-[0_4px_12px_rgba(91,79,216,0.15)]">
                <Clock className="h-6 w-6" />
              </span>
              <div className="min-w-0 flex-1" style={{ fontFamily: FF }}>
                <p className="text-[16px] font-bold text-[#001161]">{formatTypography('Původní aplikace běží do 1. ledna')}</p>
                <p className="mt-0.5 text-[14px] leading-snug text-[#001161]/65">
                  {formatTypography('Přihlásíte se stejně jako dosud. Vaše vividboardy si do nové aplikace jednorázově přenesete.')}
                </p>
              </div>
              <Link
                to="/novinky/nova-aplikace-vividbooks-jeden-ucet-a-nova-knihovna"
                className="inline-flex shrink-0 items-center gap-1.5 text-[14px] font-bold text-[#5b4fd8] no-underline hover:underline"
                style={{ fontFamily: FF }}
              >
                {'Více o nové aplikaci'}
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </>
        }
      />
    </motion.div>
  );
}
