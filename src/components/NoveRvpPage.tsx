import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router';
import { SEOHead, faqJsonLd, breadcrumbJsonLd } from './SEOHead';
import { TrialRegistrationForm } from './TrialPage';
import { DvppVideoCard } from './DvppVideoCard';
import { useDvppVideos } from '../contexts/DvppVideosContext';
import { useProducts } from '../contexts/ProductsContext';
import { RVP_CHANGE, RVP_METHOD } from '../data/noveRvp';
import { RVP_SAMPLE_PAGES, sampleSlugFromUrl } from '../data/rvpSamplePages';
import imgVitekSkop from '../assets/team/vitek-skop.png';
import {
  FYZIKA_CHEMIE_PRINCIPLES,
  MATEMATIKA_1_STUPEN_PRINCIPLES,
  MATEMATIKA_2_STUPEN_PRINCIPLES,
  PRIRODOPIS_PRINCIPLES,
  PRVOUKA_PRINCIPLES,
  type SubjectMethodPrinciple,
} from '../data/subjectMethodPrinciples';

/**
 * Sekce „Nové RVP“ na vividbooks.com (/nove-rvp).
 * Sdělení: revize mění hlavně způsob výuky a tak učíme od začátku.
 *
 * Pravidla pro texty (rešerše 28. 11. 2026):
 *  - povinný náběh je 1. 9. 2028 (1. a 6. ročník), všechny ročníky 1. 9. 2032;
 *  - na jaro 2027 MŠMT chystá další úpravu RVP → netvrdit „plně v souladu“;
 *  - „méně vysvětlovat, více se ptát“ je naše věta, ne citát z RVP;
 *  - znění výstupů (OVU) jsou doslovná, z dat NPI použitých v Moje ŠVP.
 * Harmonogram aktualizovat vždy i s datem STATUS_UPDATED.
 */

const FF = "'Fenomen Sans', sans-serif";
const COOPER = "'Cooper Light', serif";
const ORANGE = '#E8942A';

export const NOVE_RVP_PATH = '/nove-rvp';

const STATUS_UPDATED = '28. 11. 2026';

function scrollToId(id: string) {
  document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

/* ── Po předmětech ───────────────────────────────────────────────── */
interface SubjectTab {
  id: string;
  label: string;
  /** Stránka předmětu; u titulů, které ještě nejsou v katalogu, chybí. */
  href?: string;
  /** Co se v oboru mění (NPI: Klíčové změny a inovace, 11/2025). */
  change: string;
  ovuCode: string;
  ovuText: string;
  ovuNote: string;
  principles: SubjectMethodPrinciple[];
  /** Listovací ukázka tištěného sešitu (stejný odkaz jako v detailu produktu). */
  sampleUrl: string;
  sampleLabel: string;
  productId?: string;
  /** Stejný předmět jako pracovní učebnice (Učebnice / portfolio). */
  textbookUrl?: string;
  textbookLabel?: string;
  /** Jak je složená lekce — podle metodických podkladů předmětu. */
  lesson: string[];
}

const PRINCIP_DEJEPIS: SubjectMethodPrinciple = {
  visualId: 0,
  title: 'Otázka místo výčtu letopočtů',
  body: 'Každá lekce stojí na jedné klíčové otázce. Odpověď žáci hledají v pramenech a dobových fotografiích, ne v hotovém výkladu.',
};

const PRINCIP_ZEMEPIS: SubjectMethodPrinciple = {
  visualId: 0,
  title: 'Mapa je pracovní nástroj',
  body: 'Žáci z mapy a atlasu sami vyčtou, proč místo vypadá tak, jak vypadá. Regiony poznávají na příbězích míst, ne na výčtech.',
};

const SUBJECTS: SubjectTab[] = [
  {
    id: 'fyzika',
    label: 'Fyzika',
    href: '/predmet/fyzika',
    change: RVP_CHANGE['fyzika'],
    ...RVP_METHOD['fyzika'],
    principles: FYZIKA_CHEMIE_PRINCIPLES,
    sampleUrl: 'https://nove.vividbooks.com/ukazka/fyzika-6-krok-za-krokem',
    sampleLabel: 'Fyzika – Pracovní sešit krok za krokem pro 6. ročník',
    textbookUrl: 'https://nove.vividbooks.com/ukazka/moje-fyzika-6',
    textbookLabel: 'Moje Fyzika – Učebnice / portfolio pro 6. ročník',
  },
  {
    id: 'matematika-2',
    label: 'Matematika',
    href: '/predmet/matematika-2-stupen',
    change: RVP_CHANGE['matematika-2'],
    ...RVP_METHOD['matematika-2'],
    principles: MATEMATIKA_2_STUPEN_PRINCIPLES,
    sampleUrl: 'https://nove.vividbooks.com/ukazka/matematika-6-1-krok-za-krokem',
    sampleLabel: 'Matematika – Krok za krokem pro 6. ročník, 1. díl',
    productId: '64135780db7f1b538a727a8b',
    textbookUrl: 'https://nove.vividbooks.com/ukazka/moje-matematika-6',
    textbookLabel: 'Moje Matematika – Učebnice / portfolio pro 6. ročník, 1. díl',
  },
  {
    id: 'dejepis',
    label: 'Dějepis',
    change: RVP_CHANGE['dejepis'],
    ...RVP_METHOD['dejepis'],
    principles: [PRINCIP_DEJEPIS],
    sampleUrl: 'https://nove.vividbooks.com/ukazka/dejepis-6-krok-za-krokem',
    sampleLabel: 'Dějepis – Pracovní sešit krok za krokem pro 6. ročník',
    textbookUrl: 'https://nove.vividbooks.com/ukazka/muj-dejepis-6',
    textbookLabel: 'Můj Dějepis – Učebnice / portfolio pro 6. ročník',
  },
  {
    id: 'zemepis',
    label: 'Zeměpis',
    change: RVP_CHANGE['zemepis'],
    ...RVP_METHOD['zemepis'],
    principles: [PRINCIP_ZEMEPIS],
    sampleUrl: 'https://nove.vividbooks.com/ukazka/zemepis-regionalni-6',
    sampleLabel: 'Zeměpis regionální – Pracovní sešit pro 6. ročník',
    textbookUrl: 'https://nove.vividbooks.com/ukazka/muj-zemepis-6',
    textbookLabel: 'Můj Zeměpis – Učebnice / portfolio pro 6. ročník',
  },
  {
    id: 'chemie',
    label: 'Chemie',
    href: '/predmet/chemie',
    change: RVP_CHANGE['chemie'],
    ...RVP_METHOD['chemie'],
    principles: FYZIKA_CHEMIE_PRINCIPLES,
    sampleUrl: 'https://nove.vividbooks.com/ukazka/chemie-8-krok-za-krokem',
    sampleLabel: 'Chemie – Pracovní sešit krok za krokem, 1. díl (8. ročník)',
    textbookUrl: 'https://nove.vividbooks.com/ukazka/chemie-rvp-2025-8',
    textbookLabel: 'Moje Chemie – Učebnice / portfolio, 1. díl (8. ročník)',
  },
  {
    id: 'prirodopis',
    label: 'Přírodopis',
    href: '/predmet/prirodopis',
    change: RVP_CHANGE['prirodopis'],
    ...RVP_METHOD['prirodopis'],
    principles: PRIRODOPIS_PRINCIPLES,
    sampleUrl: 'https://nove.vividbooks.com/ukazka/prirodopis-6',
    sampleLabel: 'Přírodopis – Pracovní sešit pro 6. ročník',
    productId: '652fe03f69fc6e1aad04f35d',
    textbookUrl: 'https://nove.vividbooks.com/ukazka/muj-prirodopis-6',
    textbookLabel: 'Můj Přírodopis – Učebnice / portfolio pro 6. ročník',
  },
  {
    id: 'matematika-1',
    label: 'Matematika 1. stupeň',
    href: '/predmet/matematika-1-stupen',
    change: RVP_CHANGE['matematika-1'],
    ...RVP_METHOD['matematika-1'],
    principles: MATEMATIKA_1_STUPEN_PRINCIPLES,
    sampleUrl: 'https://nove.vividbooks.com/ukazka/matematika-1-1',
    sampleLabel: 'Matematika 1. ročník, 1. díl',
    productId: '6772863ca77c64039e9a74db',
  },
  {
    id: 'prvouka',
    label: 'Prvouka',
    href: '/predmet/prvouka',
    change: RVP_CHANGE['prvouka'],
    ...RVP_METHOD['prvouka'],
    principles: PRVOUKA_PRINCIPLES,
    sampleUrl: 'https://nove.vividbooks.com/ukazka/prvouka-1-1',
    sampleLabel: 'Prvouka 1. ročník, 1. díl',
    productId: '67152e3886dc60b7c0e2360f',
  },
];

/* ── Harmonogram: časová osa podle návrhu revizervp.cz (24. 11. 2026).
   Termíny: opatření MŠMT čj. MSMT-4291/2026-2 a MSMT-13279/2026-4, dopis ministra z 9. 6. 2026. ── */
const TIMELINE: { date: string; text: React.ReactNode; kind?: 'now' | 'must' }[] = [
  { date: 'IX/2025', text: 'Školy mohou podle nového RVP učit dobrovolně' },
  { date: '26. 2. 2026', text: 'Ministr odkládá povinný start o rok' },
  { date: '1. 9. 2026', text: 'Účinná úprava RVP: angličtina nemusí začínat v 1. třídě' },
  { date: 'zima 2026/27', text: 'Čeká se na nové modelové ŠVP s doporučeným učivem', kind: 'now' },
  { date: 'jaro 2027', text: 'Druhá úprava: doporučené učivo přímo v RVP' },
  { date: '1. 9. 2028', text: <><b>Povinně 1. a 6. ročník</b>, každý další rok přibude ročník</>, kind: 'must' },
  { date: '1. 9. 2032', text: <b>Nové RVP ve všech ročnících</b>, kind: 'must' },
];

const HOT = '#E0573A';
const TL_ACCENT = '#4A5370';

/* ── Otázky ──────────────────────────────────────────────────────── */
const FAQ: { q: string; a: string }[] = [
  {
    q: 'Od kdy musíme podle nového RVP učit?',
    a: 'Povinně od 1. 9. 2028 v 1. a 6. ročníku. Každý další rok přibude jeden ročník na každém stupni a od 1. 9. 2032 učí podle nového RVP celá škola. Dobrovolně můžete začít kdykoli dřív.',
  },
  {
    q: 'Nemáme počkat, až se RVP zase změní?',
    a: 'Na jaro 2027 ministerstvo ohlásilo doplnění doporučeného učiva. Výsledky učení zůstávají závazné a způsob výuky, o který revizi jde, se nemění. Hodina, ve které žáci sami přemýšlejí a zkoušejí, bude dobrou hodinou i v roce 2028.',
  },
  {
    q: 'Co když se RVP změní a my už máme vaše materiály?',
    a: 'Online část upravujeme průběžně, takže změny v ní uvidíte bez dalšího nákupu. V Moje ŠVP pracujeme s oficiálním zněním výsledků učení a po úpravě RVP ho aktualizujeme.',
  },
  {
    q: 'Pomůžete nám se ŠVP?',
    a: 'Ano. V Moje ŠVP najdete hotový plán pro předmět a ročník podle RVP ZV 2025. Každé téma je napojené na konkrétní stránky sešitu, metodiku a testy. Plán si upravíte a škola ho může zveřejnit jako vlastní stránku.',
  },
  {
    q: 'Musíme přejít s celou školou najednou?',
    a: 'Ne. Můžete začít jedním předmětem a jedním ročníkem, třeba jen v 6. třídě, a přidávat postupně tak, jak nabíhá povinnost.',
  },
  {
    q: 'Mají vaše materiály doložku MŠMT?',
    a: 'Doložku uvádíme u každého předmětu na jeho stránce. Doložky podle nového RVP uděluje ministerstvo od srpna 2026 jen na tři roky, protože se RVP ještě upravuje.',
  },
];

/* ── Stavební prvky ──────────────────────────────────────────────── */
function Eyebrow({ children }: { children: React.ReactNode }) {
  return <p className="text-[12px] font-extrabold uppercase tracking-[0.12em] text-[#001161]/55">{children}</p>;
}

function H2({ children }: { children: React.ReactNode }) {
  return (
    <h2 className="text-[30px] leading-[1.1] md:text-[42px] text-balance" style={{ fontFamily: COOPER }}>
      {children}
    </h2>
  );
}

function CtaButton({
  children,
  onClick,
  href,
  ghost = false,
}: {
  children: React.ReactNode;
  onClick?: () => void;
  href?: string;
  ghost?: boolean;
}) {
  const cls = ghost
    ? 'inline-flex items-center justify-center rounded-2xl border-2 border-[#001161]/70 px-6 py-3.5 text-[16px] font-bold text-[#001161] transition hover:bg-[#001161]/5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#001161]'
    : 'inline-flex items-center justify-center rounded-2xl px-6 py-3.5 text-[16px] font-bold text-white transition hover:brightness-95 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#001161]';
  const style = ghost ? undefined : { background: ORANGE };
  if (href) {
    return (
      <a href={href} target="_blank" rel="noopener noreferrer" className={cls} style={style}>
        {children}
      </a>
    );
  }
  return (
    <button type="button" onClick={onClick} className={cls} style={style}>
      {children}
    </button>
  );
}

/* Obálky do vějířů u „Pracovní učebnice, nebo portfolio?“ — podle názvu v katalogu. */
type FanCover = { name: string; image: string };
/** `image` je záloha pro případ, že titul v načteném katalogu není (nevydané tituly). */
const FAN_WORKBOOKS: FanCover[] = [
  { name: 'Fyzika – Pracovní sešit krok za krokem pro 6. ročník', image: 'https://qypiuvqglsmxdsnyazih.supabase.co/storage/v1/object/public/platform-admin/covers/tiskoviny-20261111/fyzika-6-kzk.jpg' },
  { name: 'Dějepis – Pracovní sešit krok za krokem pro 6. ročník', image: 'https://iekkundgizzdbmkzatdl.supabase.co/storage/v1/object/public/make-93a20b6f-images/1795419967476-znzuc1c8cfm.png' },
  { name: 'Zeměpis regionální – Pracovní sešit pro 6. ročník', image: 'https://iekkundgizzdbmkzatdl.supabase.co/storage/v1/object/public/make-93a20b6f-images/1796061398572-khedo4o6ugk.jpg' },
];
const FAN_TEXTBOOKS: FanCover[] = [
  { name: 'Moje Fyzika – Učebnice / portfolio pro 6. ročník', image: 'https://qypiuvqglsmxdsnyazih.supabase.co/storage/v1/object/public/platform-admin/covers/tiskoviny-20261111/fyzika-6-portfolio.jpg' },
  { name: 'Můj Dějepis – Učebnice / portfolio pro 6. ročník', image: 'https://iekkundgizzdbmkzatdl.supabase.co/storage/v1/object/public/make-93a20b6f-images/1795638018822-7a67p9qdlfx.png' },
  { name: 'Můj Zeměpis – Učebnice / portfolio pro 6. ročník', image: 'https://iekkundgizzdbmkzatdl.supabase.co/storage/v1/object/public/make-93a20b6f-images/1794296329974-9vio50nnlse.jpg' },
];

/** Matematika má vlastní vějíře — obálky ostatních předmětů k ní nesedí (František Cáb 3. 12. 2026). */
const FAN_WORKBOOKS_MATH: FanCover[] = [
  { name: 'Matematika – Pracovní sešit pro všechny pro 6. ročník – 1. díl', image: 'https://iekkundgizzdbmkzatdl.supabase.co/storage/v1/object/public/make-93a20b6f-images/1773602895384-y8piutnhyoh.png' },
  { name: 'Matematika – Pracovní sešit krok za krokem pro 6. ročník – 1. díl', image: 'https://iekkundgizzdbmkzatdl.supabase.co/storage/v1/object/public/make-93a20b6f-images/1773602678011-l8qqqpozd2e.png' },
  { name: 'Matematika – Pracovní sešit krok za krokem pro 6. ročník – 2. díl', image: 'https://iekkundgizzdbmkzatdl.supabase.co/storage/v1/object/public/make-93a20b6f-images/1773602692548-4x43oehi9im.webp' },
];
const FAN_TEXTBOOKS_MATH: FanCover[] = [
  { name: 'Moje Matematika – Učebnice / portfolio pro 7. ročník – 1. díl', image: 'https://iekkundgizzdbmkzatdl.supabase.co/storage/v1/object/public/make-93a20b6f-images/1794832905329-j1rl0z5733r.jpg' },
  { name: 'Moje Matematika – Učebnice / portfolio pro 6. ročník – 1. díl', image: 'https://iekkundgizzdbmkzatdl.supabase.co/storage/v1/object/public/make-93a20b6f-images/1794832770524-6l70zxjjb6f.jpg' },
  { name: 'Moje Matematika – Učebnice / portfolio pro 8. ročník – 1. díl', image: 'https://iekkundgizzdbmkzatdl.supabase.co/storage/v1/object/public/make-93a20b6f-images/1794832905830-n345y6xgyea.jpg' },
];

/* Široký vějíř v úvodu stránky: zleva doprava, prostřední obálka je vpředu. */
const FAN_HERO: FanCover[] = [
  { name: 'Prvouka 1. ročník / 1. díl', image: 'https://iekkundgizzdbmkzatdl.supabase.co/storage/v1/object/public/make-93a20b6f-images/1773603917284-gkt509tga48.png' },
  { name: 'Přírodopis – Pracovní sešit pro 6. ročník', image: 'https://iekkundgizzdbmkzatdl.supabase.co/storage/v1/object/public/make-93a20b6f-images/1773603212736-omtxsa1ce8c.webp' },
  { name: 'Dějepis – Pracovní sešit krok za krokem pro 6. ročník', image: 'https://iekkundgizzdbmkzatdl.supabase.co/storage/v1/object/public/make-93a20b6f-images/1795419967476-znzuc1c8cfm.png' },
  { name: 'Fyzika – Pracovní sešit krok za krokem pro 6. ročník', image: 'https://qypiuvqglsmxdsnyazih.supabase.co/storage/v1/object/public/platform-admin/covers/tiskoviny-20261111/fyzika-6-kzk.jpg' },
  { name: 'Zeměpis regionální – Pracovní sešit pro 6. ročník', image: 'https://iekkundgizzdbmkzatdl.supabase.co/storage/v1/object/public/make-93a20b6f-images/1796061398572-khedo4o6ugk.jpg' },
  { name: 'Matematika – Pracovní sešit krok za krokem pro 6. ročník – 2. díl', image: 'https://iekkundgizzdbmkzatdl.supabase.co/storage/v1/object/public/make-93a20b6f-images/1773602692548-4x43oehi9im.webp' },
  { name: 'Chemie – Pracovní sešit krok za krokem – 1. díl (8. ročník)', image: 'https://qypiuvqglsmxdsnyazih.supabase.co/storage/v1/object/public/platform-admin/covers/tiskoviny-20261111/chemie-kzk-1.jpg' },
];

/** Vějíř libovolného počtu obálek otočených kolem společného bodu dole. */
function WideCoverFan({ covers, className = '' }: { covers: FanCover[]; className?: string }) {
  const mid = (covers.length - 1) / 2;
  return (
    <div className={`relative aspect-[16/11] shrink-0 ${className}`} aria-hidden>
      {covers.map((c, i) => {
        const d = i - mid;
        return (
          <img
            key={c.name}
            src={c.image}
            alt=""
            className="absolute bottom-[8%] left-[36%] w-[28%] origin-bottom rounded-[6px] shadow-md"
            style={{ transform: `translateX(${d * 34}%) rotate(${d * 9}deg) translateY(${Math.abs(d) * 4}%)`, zIndex: 10 - Math.round(Math.abs(d)) }}
          />
        );
      })}
    </div>
  );
}

/** Vějíř tří obálek: stejné rozložení jako v kartách řad (první vpředu, další dvě pootočené). */
function CoverFan({ covers, className = 'w-[190px] md:w-[220px]' }: { covers: FanCover[]; className?: string }) {
  if (covers.length === 0) return null;
  const pos = [
    'z-[3] shadow-lg group-hover/fan:-translate-y-1',
    'z-[1] shadow-md -rotate-[14deg] -translate-x-[18%] group-hover/fan:-rotate-[18deg] group-hover/fan:-translate-x-[24%]',
    'z-[2] shadow-md rotate-[14deg] translate-x-[18%] group-hover/fan:rotate-[18deg] group-hover/fan:translate-x-[24%]',
  ];
  const order = covers.length === 2 ? [0, 2] : [0, 1, 2];
  return (
    <div className={`relative aspect-square shrink-0 ${className}`} aria-hidden>
      {covers.slice(0, 3).map((c, i) => (
        <img
          key={c.name}
          src={c.image}
          alt=""
          loading="lazy"
          className={`absolute bottom-[10%] left-[24%] w-[52%] origin-bottom rounded-[6px] transition-transform duration-300 ${pos[order[i]]}`}
        />
      ))}
    </div>
  );
}

const SECTION = 'px-4 py-12 md:px-8 md:py-16';
const INNER = 'mx-auto flex max-w-6xl flex-col gap-6';

export function NoveRvpPage() {
  const navigate = useNavigate();
  const [subjectId, setSubjectId] = useState(SUBJECTS[0].id);
  const subject = SUBJECTS.find((s) => s.id === subjectId) ?? SUBJECTS[0];
  const [form, setForm] = useState<'sesit' | 'ucebnice'>('sesit');
  const showTextbook = form === 'ucebnice' && Boolean(subject.textbookUrl);
  const sampleUrl = showTextbook ? subject.textbookUrl! : subject.sampleUrl;
  const sampleLabel = showTextbook ? subject.textbookLabel! : subject.sampleLabel;
  /** Ukázková stránka se značkami (stejná data jako záložka Nové RVP v detailu sešitu); jinak listovací ukázka. */
  const samplePage = RVP_SAMPLE_PAGES[sampleSlugFromUrl(sampleUrl) ?? ''];
  const { videos } = useDvppVideos();
  const { products } = useProducts();
  const fanCovers = (list: FanCover[]): FanCover[] =>
    list.map((c) => ({
      name: c.name,
      image: (products as { name: string; image?: string }[]).find((p) => p.name === c.name)?.image || c.image,
    }));
  const formToggle = subject.textbookUrl ? (
    <div className="flex gap-1 rounded-xl bg-[#E8EBF4] p-1 text-[13px] font-bold">
      {([
        ['sesit', 'Pracovní sešit'],
        ['ucebnice', 'Učebnice / portfolio'],
      ] as const).map(([key, label]) => (
        <button
          key={key}
          type="button"
          aria-pressed={form === key}
          onClick={() => setForm(key)}
          className={`rounded-lg px-3 py-1.5 transition ${form === key ? 'bg-white shadow-sm' : 'text-[#001161]/65 hover:text-[#001161]'}`}
        >
          {label}
        </button>
      ))}
    </div>
  ) : null;
  const rvpVideos = useMemo(() => {
    const seen = new Set<string>();
    return videos
      .filter((v) => /\bRVP\b|ŠVP/i.test(v.name))
      // Stejný webinář bývá v CMS víckrát (opakované vysílání) — na stránce stačí jednou.
      .filter((v) => {
        const key = v.name.replace(/\s+/g, ' ').trim().toLowerCase();
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      })
      .slice(0, 6);
  }, [videos]);
  const goTrial = () => scrollToId('ukazka');

  return (
    <div className="w-full bg-white text-[#001161]" style={{ fontFamily: FF }}>
      <SEOHead
        title="Nové RVP: jak ho naše materiály naplňují"
        path={NOVE_RVP_PATH}
        description="Revize RVP mění hlavně to, jak se učí. Materiály Vividbooks stojí na otázkách a objevování. Co platí k 1. 9. 2028, přehled po předmětech a Moje ŠVP."
        jsonLd={[
          breadcrumbJsonLd([
            { name: 'Katalog', url: '/' },
            { name: 'Nové RVP', url: NOVE_RVP_PATH },
          ]),
          faqJsonLd(FAQ.map(({ q, a }) => ({ question: q, answer: a }))),
        ]}
      />

      {/* 1 Úvod */}
      <section className="px-4 pb-12 pt-10 md:px-8 md:pb-16 md:pt-14">
        <div className="mx-auto grid max-w-6xl items-center gap-8 lg:grid-cols-[1fr_auto] lg:gap-14">
          <div className="flex flex-col gap-6">
          <Eyebrow>Nové RVP</Eyebrow>
          <h1 className="max-w-3xl text-[32px] leading-[1.1] md:text-[44px] text-balance" style={{ fontFamily: COOPER }}>
            Nové RVP: co se mění a jak vám s tím pomůžeme
          </h1>
          <p className="max-w-2xl text-[19px] leading-relaxed text-[#001161]/75">
            Revize chce méně výkladu a víc vlastní práce žáků. Tak jsou naše sešity i aplikace postavené, takže kvůli ní
            nemusíte měnit, jak učíte.
          </p>
          <div className="flex flex-wrap gap-3">
            <CtaButton onClick={goTrial}>Chci ukázku pro svůj ročník</CtaButton>
            <CtaButton ghost onClick={() => scrollToId('svp')}>Pomoc se ŠVP</CtaButton>
          </div>
          </div>
          <div className="group/fan hidden justify-center lg:flex">
            <WideCoverFan covers={fanCovers(FAN_HERO)} className="w-[360px] xl:w-[460px]" />
          </div>
        </div>
      </section>

      {/* 2 ŠVP */}
      <section id="svp" className={`scroll-mt-6 bg-[#F3F4FA] ${SECTION}`}>
        <div className={`${INNER} items-center text-center`}>
          <Eyebrow>Moje ŠVP</Eyebrow>
          <H2>ŠVP uděláme za vás</H2>
          <p className="max-w-2xl text-[18px] leading-relaxed text-[#001161]/75">
            V Moje ŠVP na vás čeká hotový plán pro každý předmět a ročník podle RVP ZV 2025: rozvržení učiva, ŠVP, tematický
            plán i systém hodnocení. U našich předmětů je každé téma napojené na konkrétní lekce a sešity.
          </p>
          <div className="w-full max-w-[690px] overflow-hidden rounded-3xl border border-[#001161]/15 bg-white shadow-[0_18px_48px_-24px_rgba(0,17,97,0.4)]">
            <div className="flex items-center gap-1.5 border-b border-[#001161]/10 bg-[#F3F4FA] px-4 py-2.5" aria-hidden>
              <span className="h-2.5 w-2.5 rounded-full bg-[#001161]/20" />
              <span className="h-2.5 w-2.5 rounded-full bg-[#001161]/20" />
              <span className="h-2.5 w-2.5 rounded-full bg-[#001161]/20" />
              <span className="ml-3 text-[12px] font-bold text-[#001161]/50">Moje ŠVP</span>
            </div>
            <video
              src="/videa/svp-obrazovka.mp4"
              poster="/videa/svp-obrazovka.jpg"
              className="block w-full"
              style={{ aspectRatio: '1000 / 626' }}
              autoPlay
              muted
              loop
              playsInline
              preload="metadata"
              aria-label="Ukázka Moje ŠVP: rozvržení učiva fyziky a matematiky a školní vzdělávací program"
            />
          </div>
          <p className="max-w-2xl text-[17px] leading-relaxed">
            Plán si upravíte podle své školy a můžete ho zveřejnit jako vlastní stránku nebo vytisknout.
          </p>
          <div className="flex flex-wrap justify-center gap-3">
            <CtaButton onClick={goTrial}>Chci Moje ŠVP vyzkoušet</CtaButton>
          </div>
        </div>
      </section>

      {/* 3 Po předmětech */}
      <section id="predmety" className={`scroll-mt-6 ${SECTION}`}>
        <div className={INNER}>
          <div className="flex flex-col items-center gap-6 text-center">
            <Eyebrow>Po předmětech</Eyebrow>
            <H2>Jak na to jdeme v jednotlivých předmětech</H2>
          </div>
          <div role="tablist" aria-label="Předmět" className="flex flex-wrap justify-center gap-2">
            {SUBJECTS.map((s) => {
              const active = s.id === subject.id;
              return (
                <button
                  key={s.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setSubjectId(s.id)}
                  className={`rounded-xl px-4 py-2 text-[15px] font-bold transition ${
                    active ? 'bg-[#001161] text-white' : 'bg-[#E8EBF4] hover:bg-[#dde1ee]'
                  }`}
                >
                  {s.label}
                </button>
              );
            })}
          </div>

          <div
            role="tabpanel"
            className={`overflow-hidden rounded-3xl border border-[#001161]/10 bg-white ${samplePage ? 'flex flex-col' : 'grid lg:grid-cols-[1.15fr_1fr]'}`}
          >
            {samplePage ? (
              /* Ukázková stránka se značkami */
              <div className="flex flex-col gap-4 bg-[#f8f9fc] p-4 sm:p-6">
                {formToggle && <div className="flex justify-end">{formToggle}</div>}
                <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,480px)_1fr] xl:gap-10">
                  <div className="relative mx-10 max-w-[520px]">
                    <img
                      src={samplePage.image}
                      alt={`Ukázková stránka: ${samplePage.title}`}
                      className="block w-full rounded-[6px] bg-white shadow-[0_12px_32px_-16px_rgba(0,17,97,0.45)]"
                      style={{ aspectRatio: `${samplePage.w} / ${samplePage.h}` }}
                      loading="lazy"
                    />
                    {samplePage.points.map((pt, i) => (
                      <span
                        key={pt.title}
                        className={`absolute ${pt.right ? '-right-10' : '-left-10'} flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full bg-[#ff3b30] text-[15px] font-bold text-white shadow-[0_0_0_3px_#fff]`}
                        style={{ top: `${pt.top}%` }}
                        aria-hidden
                      >
                        {i + 1}
                      </span>
                    ))}
                  </div>
                  <div className="flex flex-col gap-4">
                    <div>
                      <Eyebrow>{showTextbook ? 'Ukázka z učebnice' : 'Ukázka ze sešitu'}</Eyebrow>
                      <h3 className="mt-1 text-[24px] leading-tight md:text-[28px]" style={{ fontFamily: COOPER }}>
                        {samplePage.title}
                      </h3>
                    </div>
                    <p className="text-[16px] leading-relaxed text-[#001161]/75">{samplePage.lead}</p>
                    <ol className="flex flex-col gap-3.5">
                      {samplePage.points.map((pt, i) => (
                        <li key={pt.title} className="flex gap-3">
                          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#ff3b30] text-[14px] font-bold text-white">
                            {i + 1}
                          </span>
                          <span className="text-[15px] leading-snug">
                            <b className="block">{pt.title}</b>
                            <span className="text-[#001161]/75">{pt.body}</span>
                          </span>
                        </li>
                      ))}
                    </ol>
                    <a
                      href={sampleUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="self-start text-[15px] font-bold underline underline-offset-2"
                    >
                      Prolistovat celou ukázku: {sampleLabel}
                    </a>
                  </div>
                </div>
              </div>
            ) : (
            /* Ukázka tiskoviny */
            <div className="flex flex-col gap-3 p-4 md:p-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <Eyebrow>Ukázka z tisku</Eyebrow>
                {formToggle}
              </div>
              <div className="overflow-hidden rounded-2xl border border-[#001161]/10" style={{ height: 'min(70vh, 560px)' }}>
                <iframe
                  key={sampleUrl}
                  src={sampleUrl}
                  className="h-full w-full border-none"
                  title={`Ukázka: ${sampleLabel}`}
                  loading="lazy"
                  allow="fullscreen"
                />
              </div>
              {subject.productId && !showTextbook ? (
                <button
                  type="button"
                  onClick={() => navigate(`/produkt/${subject.productId}`)}
                  className="self-start text-left text-[15px] font-bold underline underline-offset-2"
                >
                  {sampleLabel}
                </button>
              ) : (
                <p className="text-[15px] font-bold">{sampleLabel}</p>
              )}
            </div>
            )}

            {/* Princip, stavba lekce, výstup */}
            <div
              className={
                samplePage
                  ? 'grid gap-8 border-t border-[#001161]/10 bg-white p-6 md:p-8 lg:grid-cols-3'
                  : 'flex flex-col gap-6 border-t border-[#001161]/10 bg-[#FAFAFD] p-6 lg:border-l lg:border-t-0 md:p-8'
              }
            >
              <div className="flex flex-col gap-2">
                <Eyebrow>Princip</Eyebrow>
                <h3 className="text-[22px] leading-tight md:text-[24px]" style={{ fontFamily: COOPER }}>
                  {subject.principles[0].title}
                </h3>
                <p className="text-[15px] leading-relaxed text-[#001161]/80">{subject.principles[0].body}</p>
              </div>

              <div className="flex flex-col gap-2">
                <Eyebrow>Jak je složená lekce</Eyebrow>
                <ol className="flex flex-col gap-2">
                  {subject.lesson.map((step, i) => (
                    <li key={step} className="flex gap-3 text-[16px] leading-snug">
                      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#001161] text-[13px] font-bold text-white">
                        {i + 1}
                      </span>
                      <span>{step}</span>
                    </li>
                  ))}
                </ol>
              </div>

              <div className="flex flex-col gap-2">
                <Eyebrow>Příklad výstupu z RVP, ke kterému to může vést</Eyebrow>
                <span className="self-start rounded-lg bg-[#E8EBF4] px-2 py-0.5 font-mono text-[13px]">{subject.ovuCode}</span>
                <p className="text-[18px] leading-snug" style={{ fontFamily: COOPER }}>
                  „{subject.ovuText}“
                </p>
                {subject.href && (
                  <div className="mt-2">
                    <CtaButton ghost onClick={() => navigate(subject.href!)}>
                      {subject.label}: sešity a ukázky
                    </CtaButton>
                  </div>
                )}
              </div>
            </div>
          </div>

          <div className="flex flex-col items-center gap-4 pt-4 text-center">
            <h3 className="text-[24px] leading-tight md:text-[28px]" style={{ fontFamily: COOPER }}>
              Pracovní učebnice, nebo portfolio?
            </h3>
            <p className="max-w-2xl text-[17px] leading-relaxed text-[#001161]/75">
              Předměty 2. stupně si můžete pořídit ve dvou tištěných podobách. Obsah lekcí je stejný, liší se tím, kde má žák
              výklad.
            </p>
            <div className="grid w-full gap-4 text-left md:grid-cols-2">
              <div className="group/fan flex flex-col items-center gap-2 rounded-2xl border border-[#001161]/10 bg-white p-6">
                <CoverFan covers={fanCovers(subject.id === 'matematika-2' ? FAN_WORKBOOKS_MATH : FAN_WORKBOOKS)} />
                <div>
                <h4 className="text-[19px] font-bold">Pracovní učebnice</h4>
                <p className="mt-2 text-[16px] leading-relaxed">
                  Úlohy, do kterých žák píše. Výklad má v digitální učebnici: v lekcích, animacích a učebních textech. Hodí
                  se tam, kde v hodině pracujete s tabulí nebo tablety.
                </p>
                </div>
              </div>
              <div className="group/fan flex flex-col items-center gap-2 rounded-2xl border border-[#001161]/10 bg-white p-6">
                <CoverFan covers={fanCovers(subject.id === 'matematika-2' ? FAN_TEXTBOOKS_MATH : FAN_TEXTBOOKS)} />
                <div>
                <h4 className="text-[19px] font-bold">Učebnice / portfolio</h4>
                <p className="mt-2 text-[16px] leading-relaxed">
                  Úlohy i učební text v jedné knize. Každý krok začíná úkolem, za ním následuje výklad, shrnutí a
                  procvičení. Žákovi zůstane jako portfolio, ze kterého se může učit i doma.
                </p>
                </div>
              </div>
            </div>
            <p className="text-[14px] text-[#001161]/60">
              Portfolia (řada Učebnice / portfolio) vycházejí postupně od prosince 2026.
            </p>
          </div>
        </div>
      </section>

      {/* 4 Harmonogram */}
      <section id="harmonogram" className={`scroll-mt-6 bg-[#F3F4FA] ${SECTION}`}>
        <div className={`${INNER} items-center text-center`}>
          <Eyebrow>Harmonogram</Eyebrow>
          <H2>Do kdy co musíte stihnout</H2>
          <p className="max-w-2xl text-[18px] leading-relaxed text-[#001161]/75">
            Povinné zavedení nového RVP se posunulo o rok. Náběh je postupný, takže nemusíte měnit celou školu naráz.
          </p>
          <div className="w-full overflow-x-auto pb-2 pt-3 text-left">
            <ol className="grid min-w-[860px] grid-cols-7 border-t-[3px] border-[#D9DCEA]">
              {TIMELINE.map((t) => (
                <li key={t.date} className="relative flex flex-col gap-1 pr-3 pt-5">
                  <span
                    aria-hidden
                    className="absolute left-0 top-[-9px] h-[14px] w-[14px] rounded-full border-[3px]"
                    style={{
                      borderColor: t.kind === 'now' ? HOT : TL_ACCENT,
                      background: t.kind === 'now' ? HOT : t.kind === 'must' ? TL_ACCENT : '#fff',
                    }}
                  />
                  <span
                    className="font-mono text-[13px] font-semibold"
                    style={{ color: t.kind === 'now' ? HOT : 'rgba(0,17,97,0.6)' }}
                  >
                    {t.kind === 'now' ? `Teď · ${t.date}` : t.date}
                  </span>
                  <span className="text-[15px] leading-snug">{t.text}</span>
                </li>
              ))}
            </ol>
          </div>
          <p className="text-[14px] text-[#001161]/60">
            Aktualizováno {STATUS_UPDATED}. Oficiální informace najdete na{' '}
            <a href="https://revize.rvp.cz" target="_blank" rel="noopener noreferrer" className="underline">
              revize.rvp.cz
            </a>
            .
          </p>
        </div>
      </section>

      {/* 5 Webináře */}
      <section id="webinare" className={`scroll-mt-6 ${SECTION}`}>
        <div className={`${INNER} items-center text-center`}>
          <Eyebrow>Naše vzdělávání</Eyebrow>
          <H2>Webináře k novému RVP</H2>
          <p className="max-w-2xl text-[18px] text-[#001161]/75">
            Zdarma a s certifikátem. Mluvíme o předmětu a o dětech, ne o teorii.
          </p>
          {rvpVideos.length > 0 && (
            <div className="grid w-full grid-cols-2 gap-5 text-left md:grid-cols-3 md:gap-6">
              {rvpVideos.map((video) => (
                <DvppVideoCard key={video.id} video={video} onClick={() => navigate(`/webinare/zaznam/${video.id}`)} />
              ))}
            </div>
          )}
          <div>
            <CtaButton ghost onClick={() => navigate('/webinare')}>Všechny webináře</CtaButton>
          </div>
        </div>
      </section>

      {/* 6 Slovo od nás */}
      <section className={`bg-[#F3F4FA] ${SECTION}`}>
        <div className="mx-auto flex max-w-3xl flex-col gap-4">
          <Eyebrow>Slovo od nás</Eyebrow>
          <p className="text-[19px] leading-relaxed">Vážené paní učitelky, vážení páni učitelé,</p>
          <p className="text-[19px] leading-relaxed">
            o revizi RVP se mluví hlavně jako o papírech: nové ŠVP, nové výstupy, nové termíny. To podstatné je ale jinde. Revize
            chce, aby žáci v hodině víc přemýšleli, zkoušeli a ptali se, a méně opisovali z tabule.
          </p>
          <p className="text-[19px] leading-relaxed">
            Takhle jsme Vividbooks postavili hned na začátku. Když revize přišla, nemuseli jsme měnit směr.
          </p>
          <p className="text-[19px] leading-relaxed">
            Revize přináší do škol mnoho výzev. Pomůžeme vám s nimi a můžete se na nás spolehnout.
          </p>
          <div className="flex items-center gap-4 pt-1">
            <span className="block h-16 w-16 shrink-0 overflow-hidden rounded-full bg-[#E3E6F2]">
              <img
                src={imgVitekSkop}
                alt="Vítek Škop"
                className="h-full w-full object-cover"
                style={{ objectPosition: '50% 30%', transform: 'scale(1.9)', transformOrigin: '50% 40%' }}
              />
            </span>
            <p className="text-[17px] font-bold">Vítek Škop a tým Vividbooks</p>
          </div>
          <div className="mt-4 flex flex-col items-start gap-3 border-t border-[#001161]/10 pt-6 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-[17px] leading-relaxed">Chcete probrat, jak na nové RVP ve vaší škole? Ozvěte se nám.</p>
            <CtaButton onClick={() => navigate('/kontakt')}>Kontaktujte nás</CtaButton>
          </div>
        </div>
      </section>

      {/* 7 Otázky */}
      <section id="otazky" className={`scroll-mt-6 ${SECTION}`}>
        <div className="mx-auto flex max-w-3xl flex-col gap-4">
          <div className="flex flex-col items-center gap-4 text-center">
            <Eyebrow>Otázky</Eyebrow>
            <H2>Na co se ptají ředitelé</H2>
          </div>
          <div>
            {FAQ.map(({ q, a }, i) => (
              <details key={q} open={i === 0} className="group border-b border-[#001161]/15 py-4">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-[18px] font-bold">
                  {q}
                  <span className="text-[22px] text-[#001161]/50 transition group-open:rotate-45" aria-hidden>
                    +
                  </span>
                </summary>
                <p className="mt-3 text-[16px] leading-relaxed">{a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      {/* 8 Ukázka */}
      <section id="ukazka" className={`scroll-mt-6 bg-[#F3F4FA] ${SECTION}`}>
        <div className="mx-auto grid max-w-6xl items-start gap-8 lg:grid-cols-[1fr_520px]">
          <div className="flex flex-col gap-4">
            <Eyebrow>Vyzkoušejte to ve třídě</Eyebrow>
            <H2>Jedna hodina řekne víc než tahle stránka</H2>
            <p className="text-[18px] leading-relaxed text-[#001161]/75">
              Vyplňte formulář a dostanete na 14 dní přístup ke všem materiálům včetně Moje ŠVP. Zkuste je s třídou a rozhodněte se
              podle toho. Zdarma a bez závazku.
            </p>
            <p className="text-[15px] text-[#001161]/70">
              Chcete to probrat s námi?{' '}
              <button type="button" onClick={() => navigate('/kontakt')} className="font-bold underline">
                Napište nám
              </button>
              .
            </p>
          </div>
          <div className="rounded-3xl bg-white p-2 shadow-[0_12px_36px_-18px_rgba(0,17,97,0.35)]">
            <TrialRegistrationForm embedded />
          </div>
        </div>
      </section>
    </div>
  );
}
