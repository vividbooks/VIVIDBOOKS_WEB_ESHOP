/**
 * Kampaň „Atlas zeměpisu zdarma“ (listopad 2026) — microsite /atlas-zdarma.
 *
 * Cíl: nasbírat kontakty na učitele zeměpisu (v Kabinetu zeměpis dosud nikdo nemá vyplněný).
 *   1. Učitel dostane měsíc celé aplikace Vividbooks (trial z webu) a v něm Atlas a Zeměpis až do září 2027 (Vítek 4. 12. 2026).
 *   2. Kdo chce, přihlásí se do pilotování nové řady Vividbooks Zeměpis.
 *   3. Kolegy zeměpisáře pozve e-mailem (server `pilotInvites.ts`, mode 'atlas') nebo sdílí odkaz
 *      s kódem `?pozvanka=` — kód jde do poznámky přihlášky, takže v Kabinetu je vidět, kdo koho přivedl.
 *
 * Přihláška jde stejně jako dřív pilotáž matematiky přes `kabinet-trial/request`. Zeměpis Kabinet jako
 * předmět trialu nezná → posíláme `Other-<stupeň>` a předmět píšeme do poznámky (ATLAS_NOTE).
 * Škola, která už Vividbooks má, dostane od Kabinetu `rejected` (HAS_ACTIVE_*), ale přihláška se zapíše
 * i s poznámkou — kontakt tedy máme vždy.
 */
import React, { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { ArrowRight, Check, CheckCircle2, Copy, Download, Loader2 } from 'lucide-react';
import { SEOHead } from './SEOHead';
import { AtlasGlobe } from './AtlasGlobe';
import logoPaths from '../imports/svg-fupfguvmdt';
import { formatTypography } from '../utils/formatTypography';
import { isValidEmailFormat, EMAIL_FORMAT_HINT_CS } from '../utils/emailValidation';
import { projectId, publicAnonKey } from '../utils/supabase/info';
import { visitSourceFields } from '../utils/marketingTouchpoints';
import { trackLeadConversion, trackWebEvent } from '../utils/webAnalytics';
import {
  ColleaguesField,
  DEFAULT_INVITE_MESSAGE,
  InviteResultList,
  MessageField,
  lookupSchool,
  registerReferral,
  sendInvites,
  type InviteResult,
  type SchoolLookup,
} from './atlasFormParts';
import { TEACHER_SUBJECTS_1ST, TEACHER_SUBJECTS_2ND } from '../utils/trialSubjectOptions';

const FF = "'Fenomen Sans', sans-serif";
const COOPER = "'Cooper Light', serif";
const BLUE = '#001161';
const NIGHT = '#0F1B6B';
const SCREEN = '#1e2533'; // pozadí aplikace Atlas
const VIVIDBOOKS_LOGO_VIEWBOX = '0 0 1786.62 869.93';
const PAGE_PATH = '/atlas-zdarma';
const ATLAS_APP_URL = 'https://nove.vividbooks.com/atlas';
/** 5 datových hodin zeměpisu (T-574), ke stažení na obrazovce Hotovo. */
const ZEMEPIS_HODINY_PDF = '/kampane/zemepis/5-datovych-hodin-zemepisu.pdf';
const ATLAS_NOTE = 'Atlas zeměpisu zdarma 2026/27 (měsíc celé aplikace, Atlas a Zeměpis do 30. 9. 2027)';
const REF_STORAGE_KEY = 'vb_atlas_pozvanka';

const SERVER = `https://${projectId}.supabase.co/functions/v1/make-server-93a20b6f`;
const KABINET_TRIAL_FN = `https://${projectId}.supabase.co/functions/v1/kabinet-trial`;

/** Přihláška k pilotování nových řad (/pilotujte-s-nami, T-451): stejný formulář, jiná akce Kabinetu a texty. */
export type PilotMode = { series: string[]; preset?: string | null };
const PILOT_NOTE = 'Pilotování nových řad (web /pilotujte-s-nami; měsíc celé aplikace, Zeměpis a Dějepis do 30. 9. 2027)';
const APP_URL = 'https://nove.vividbooks.com';
const PILOT_POSITIONS = ['Učitel/ka 2. stupně', 'Učitel/ka 1. stupně', 'Ředitel/ka nebo zástupce', 'Metodik/čka', 'Jiné'];

const POSITIONS = ['Učitel/ka zeměpisu', 'Učitel/ka vlastivědy (1. stupeň)', 'Ředitel/ka nebo zástupce', 'Metodik/čka', 'Jiné'];

const IMG = (name: string) => `/kampane/atlas/${name}.webp`;

function T({ children }: { children: string }) {
  return <>{formatTypography(children)}</>;
}

export function VividLogo({ color = BLUE }: { color?: string }) {
  return (
    <Link to="/" className="inline-flex shrink-0 items-center" aria-label="Vividbooks">
      <svg viewBox={VIVIDBOOKS_LOGO_VIEWBOX} fill="none" className="h-auto w-[88px]">
        {[
          logoPaths.p299c6b00,
          logoPaths.p3cc4870,
          logoPaths.p98d9300,
          logoPaths.pf524b00,
          logoPaths.p26e2d80,
          logoPaths.p15998cf0,
          logoPaths.p1bd3b900,
          logoPaths.p19a24c00,
          logoPaths.p34d64300,
          logoPaths.p396dedf0,
        ].map((d) => (
          <path key={d} d={d} fill={color} />
        ))}
      </svg>
    </Link>
  );
}

function SectionTitle({ eyebrow, title, body, align = 'left', dark = false }: { eyebrow?: string; title: string; body?: string; align?: 'left' | 'center'; dark?: boolean }) {
  return (
    <div className={align === 'center' ? 'mx-auto max-w-[760px] text-center' : 'max-w-[700px]'}>
      {eyebrow ? (
        <p className={`mb-2 text-[12px] font-bold uppercase tracking-[0.14em] ${dark ? 'text-white/45' : 'text-[#001161]/40'}`} style={{ fontFamily: FF }}>
          <T>{eyebrow}</T>
        </p>
      ) : null}
      <h2 className={`text-[30px] leading-[1.08] tracking-[-0.02em] md:text-[42px] ${dark ? 'text-white' : 'text-[#001161]'}`} style={{ fontFamily: COOPER }}>
        <T>{title}</T>
      </h2>
      {body ? (
        <p
          className={`mt-4 text-[16px] leading-relaxed md:text-[17px] ${dark ? 'text-white/70' : 'text-[#001161]/64'} ${align === 'center' ? 'mx-auto max-w-[640px]' : ''}`}
          style={{ fontFamily: FF }}
        >
          <T>{body}</T>
        </p>
      ) : null}
    </div>
  );
}

function PrimaryCta({ label = 'Chci Atlas zdarma', href = '#prihlaska', className = '' }: { label?: string; href?: string; className?: string }) {
  return (
    <a
      href={href}
      className={`inline-flex items-center justify-center gap-2 rounded-xl bg-[#6E3BF0] px-6 py-3.5 text-[16px] font-bold text-white shadow-sm transition hover:scale-[1.03] hover:bg-[#5a2fd6] active:scale-[0.98] ${className}`}
      style={{ fontFamily: FF }}
    >
      {label}
      <ArrowRight className="h-4 w-4" />
    </a>
  );
}

/* ─────────────────────────── hero s glóbem ─────────────────────────── */

/** T-574: Atlas zdarma je online v aplikaci, ne tištěný atlas (lidé se ptali, kdy jim přijde). */
function OnlineNote({ dark = false }: { dark?: boolean }) {
  return (
    <p
      className={`mx-auto mt-4 max-w-[560px] rounded-2xl px-4 py-3 text-[15px] leading-snug lg:mx-0 ${dark ? 'bg-white/8 text-white/80' : 'bg-[#001161]/[0.05] text-[#001161]/80'}`}
      style={{ fontFamily: FF }}
    >
      <strong className={dark ? 'text-white' : 'text-[#001161]'}>
        <T>Atlas světa je online v aplikaci,</T>
      </strong>{' '}
      <T>na počítači, tabletu i projektoru. Tištěné atlasy chystáme zvlášť na e-shopu.</T>
    </p>
  );
}

function Hero() {
  return (
    <section className="relative mx-3 mt-3 overflow-hidden rounded-[36px] px-5 pb-14 pt-10 text-white sm:px-8 md:mx-6 md:px-12 md:pb-16 md:pt-12" style={{ background: SCREEN }}>
      <div className="relative mx-auto grid max-w-[1200px] items-center gap-10 lg:grid-cols-[1fr_1.05fr]">
        <div className="text-center lg:text-left">
          <span className="inline-flex rounded-full bg-[#32f4ab]/15 px-3 py-1 text-[12px] font-bold uppercase tracking-[0.14em] text-[#32f4ab]" style={{ fontFamily: FF }}>
            Vivid Atlas zdarma pro učitele zeměpisu
          </span>
          <h1 className="mt-5 text-[40px] leading-[1.0] tracking-[-0.035em] text-white sm:text-[52px] md:text-[60px]" style={{ fontFamily: COOPER }}>
            Svět nejen na mapě,
            <br />
            <span className="text-[#a78bfa]">ale v datech a souvislostech</span>
          </h1>
          <p className="mx-auto mt-5 max-w-[560px] text-[17px] leading-relaxed text-white/75 md:text-[19px] lg:mx-0" style={{ fontFamily: FF }}>
            <T>Glóbus, klima, obyvatelstvo i historie s daty, která žáci sami porovnají. Atlas a Zeměpis zdarma do září 2027.</T>
          </p>
          <OnlineNote dark />
          <div className="mt-7 flex flex-wrap justify-center gap-3 lg:justify-start">
            <PrimaryCta />
            <a href="#kolegove" className="inline-flex items-center justify-center rounded-xl bg-white px-5 py-3 text-[15px] font-bold text-[#1e2533] transition hover:bg-white/85" style={{ fontFamily: FF }}>
              Poslat kolegovi
            </a>
          </div>
          <div className="mt-10 grid grid-cols-2 gap-x-6 gap-y-5 border-t border-white/12 pt-6 text-left md:grid-cols-4 lg:grid-cols-2" style={{ fontFamily: FF }}>
            {[
              ['60+ témat', 'klima, obyvatelstvo, ekonomika, příroda, historie'],
              ['200 států', 'graf jedním klikem a srovnání v čase'],
              ['od roku 1960', 'vývoj přehrajete jako film'],
              ['do září 2027', 'Atlas a Zeměpis zdarma, k tomu měsíc celé aplikace'],
            ].map(([value, text]) => (
              <div key={value}>
                <p className="text-[20px] font-bold leading-none text-white md:text-[22px]">{value}</p>
                <p className="mt-1 text-[12px] leading-snug text-white/55">
                  <T>{text}</T>
                </p>
              </div>
            ))}
          </div>
        </div>
        <AtlasGlobe />
      </div>
    </section>
  );
}

/** Smyčka ze skutečného Atlasu (natočeno skriptem vividbooks-video/scripts/atlas/take-web-clip.mjs). */
function AtlasClip() {
  const ref = React.useRef<HTMLVideoElement>(null);
  useEffect(() => {
    const v = ref.current;
    if (!v || !('IntersectionObserver' in window)) return undefined;
    const io = new IntersectionObserver(([e]) => (e.isIntersecting ? v.play().catch(() => undefined) : v.pause()), { threshold: 0.25 });
    io.observe(v);
    return () => io.disconnect();
  }, []);
  return (
    <div className="overflow-hidden rounded-[26px] border-[6px] border-white bg-[#1e2533] shadow-[0_30px_80px_-24px_rgba(0,17,97,0.35)]">
      <video
        ref={ref}
        src="/kampane/atlas/porodnost.mp4"
        poster="/kampane/atlas/porodnost.jpg"
        muted
        loop
        playsInline
        preload="metadata"
        aria-label="Ukázka z Vivid Atlasu: porodnost ve světě, vývoj v čase a srovnání s HDP na obyvatele"
        className="block aspect-[16/9] w-full"
      />
    </div>
  );
}

function ShowcaseSection() {
  return (
    <section id="ukazky" className="scroll-mt-20 bg-white px-4 pb-6 pt-16 sm:px-6 md:px-12 md:pt-20">
      <div className="mx-auto max-w-[1100px]">
        <SectionTitle
          align="center"
          eyebrow="Podívejte se do Atlasu"
          title="Proč se v Africe rodí víc dětí?"
          body="Žáci vyberou porodnost, pustí vývoj od roku 1960 a přidají k tomu HDP na obyvatele. Souvislost uvidí sami, posunem po časové ose."
        />
        <div className="mt-10">
          <AtlasClip />
        </div>
        <div className="mt-5 flex flex-wrap justify-center gap-2" style={{ fontFamily: FF }}>
          {['1. Vyberou téma Porodnost', '2. Pustí vývoj v čase', '3. Přidají HDP na obyvatele', '4. Posouvají časovou osu'].map((t) => (
            <span key={t} className="rounded-full bg-[#E0E5F8] px-4 py-2 text-[14px] font-bold text-[#0F1B6B]">
              {t}
            </span>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ─────────────────────────── co v Atlasu je ─────────────────────────── */

const FEATURES = [
  {
    img: 'teploty',
    title: 'Počasí a podnebí',
    body: 'Teploty, srážky a amplituda po měsících. Evropa po regionech, klimadiagram jedním klikem a srovnání až pěti států v grafu.',
  },
  {
    img: 'zalidneni',
    title: 'Obyvatelstvo a ekonomika',
    body: 'Hustota zalidnění, porodnost, délka života, migrace, HDP, průmysl a služby. Vývoj od roku 1960 přehrajete jako film.',
  },
  {
    img: 'desky',
    title: 'Fyzická geografie',
    body: 'Litosférické desky, biomy, půdní typy, úmoří a mořské proudy. Na glóbu i na ploché mapě, s podkladem obecným, satelitním, reliéfem i slepým.',
  },
  {
    img: 'slavkov',
    title: 'Historie a tažení',
    body: 'Hranice států od pravěku po dnešek a bitvy krok po kroku: Slavkov, Bílá hora, Stalingrad. Hodí se i kolegům z dějepisu.',
  },
  {
    img: 'ukoly',
    title: 'Úkoly pro třídu',
    body: 'Seřaď, najdi na mapě, hledej souvislost: sousedé Česka v číslech, Visegrádská čtyřka, porodnost a bohatství. Procvičit hned, nebo zadat ve výuce.',
  },
  {
    img: 'globus',
    title: 'Glóbus, Evropa, Česko',
    body: 'Jedním klikem ze světa na Evropu a do Česka. V Česku až po okresní města, řeky přibývají s přiblížením.',
  },
];

function FeaturesSection() {
  return (
    <section id="co-umi" className="scroll-mt-20 bg-white px-4 py-16 sm:px-6 md:px-12 md:py-24">
      <div className="mx-auto max-w-[1200px]">
        <SectionTitle eyebrow="Co v Atlasu najdete" title="Atlas, který odpoví na otázky žáků" body="Přes šedesát témat s daty, legendou a vysvětlením, jak data číst. Žák klikne na stát a hned vidí graf." />
        <div className="mt-12 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map((f) => (
            <article key={f.title} className="overflow-hidden rounded-[22px] bg-[#f5f7fb] ring-1 ring-[#001161]/6">
              <div className="aspect-[16/10] overflow-hidden bg-[#151B2E]" style={{ background: SCREEN }}>
                <img src={IMG(f.img)} alt={f.title} loading="lazy" className="h-full w-full object-cover object-left-top" />
              </div>
              <div className="p-6">
                <h3 className="text-[20px] font-bold text-[#001161]" style={{ fontFamily: FF }}>
                  <T>{f.title}</T>
                </h3>
                <p className="mt-2 text-[15px] leading-relaxed text-[#001161]/65" style={{ fontFamily: FF }}>
                  <T>{f.body}</T>
                </p>
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ─────────────────────────── přihláška ─────────────────────────── */

type SchoolResult = { name: string; ico: string; address?: string };

const INPUT =
  'w-full rounded-[14px] border border-[#001161]/15 bg-white px-4 py-3 text-[15px] text-[#001161] outline-none transition placeholder:text-[#001161]/40 focus:border-[#7C3AED] focus:ring-2 focus:ring-[#7C3AED]/15';

export function SchoolField({ schoolName, ico, onChange }: { schoolName: string; ico: string; onChange: (name: string, ico: string) => void }) {
  const [results, setResults] = useState<SchoolResult[]>([]);
  const [open, setOpen] = useState(false);
  const timer = React.useRef<number | null>(null);
  const boxRef = React.useRef<HTMLDivElement>(null);

  useEffect(() => {
    const close = (e: MouseEvent) => {
      if (boxRef.current && !boxRef.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, []);

  const search = (q: string) => {
    if (timer.current) window.clearTimeout(timer.current);
    if (q.trim().length < 3) {
      setResults([]);
      setOpen(false);
      return;
    }
    timer.current = window.setTimeout(async () => {
      try {
        const res = await fetch(`${SERVER}/school-search?q=${encodeURIComponent(q)}`, { headers: { Authorization: `Bearer ${publicAnonKey}` } });
        const data = (await res.json()) as { results?: SchoolResult[] };
        const list = (data.results ?? []).slice(0, 8);
        setResults(list);
        setOpen(list.length > 0);
      } catch {
        setResults([]);
      }
    }, 350);
  };

  return (
    <div ref={boxRef} className="relative grid gap-3 sm:grid-cols-[1fr_150px]">
      <div className="relative">
        <input
          className={INPUT}
          placeholder="Název školy *"
          value={schoolName}
          autoComplete="off"
          onChange={(e) => {
            onChange(e.target.value, ico);
            search(e.target.value);
          }}
          onFocus={() => setOpen(results.length > 0)}
        />
        {open ? (
          <ul className="absolute left-0 right-0 top-full z-30 mt-1 max-h-[280px] overflow-auto rounded-[14px] border border-[#001161]/10 bg-white py-1 shadow-lg">
            {results.map((s) => (
              <li key={`${s.ico}-${s.name}`}>
                <button
                  type="button"
                  className="block w-full px-4 py-2.5 text-left text-[14px] text-[#001161] hover:bg-[#f5f7fd]"
                  style={{ fontFamily: FF }}
                  onClick={() => {
                    onChange(s.name, s.ico);
                    setOpen(false);
                  }}
                >
                  <span className="font-bold">{s.name}</span>
                  <span className="ml-2 text-[12px] text-[#001161]/45">
                    IČO {s.ico}
                    {s.address ? ` · ${s.address}` : ''}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        ) : null}
      </div>
      <input
        className={INPUT}
        placeholder="IČO *"
        inputMode="numeric"
        value={ico}
        onChange={(e) => onChange(schoolName, e.target.value.replace(/\D/g, '').slice(0, 10))}
      />
    </div>
  );
}

type Outcome =
  | { kind: 'codes'; teacherCode: string; studentCode: string }
  /** Škola Vividbooks už má (předplatné, běžící trial, nedávný trial): Kabinet trial odmítne, ale pilot Zeměpisu jí přidá a vrátí kódy školy. */
  | { kind: 'school_codes'; schoolName: string; teacherCode: string; studentCode: string }
  /** Neověřený žadatel (osobní e-mail apod., T-574): Kabinet mu hned založí osobní přístup s Atlasem a Zeměpisem do září 2027. */
  | { kind: 'personal'; teacherCode: string; studentCode: string | null }
  | { kind: 'manual'; message: string }
  | { kind: 'has_school'; schoolName: string };
type TrialResponse = {
  ok?: boolean;
  status?: string;
  code?: string;
  message?: string;
  teacherCode?: string;
  studentCode?: string;
  personal?: { teacherCode?: string; studentCode?: string | null; endsOn?: string };
};

/** Odmítnutí, u kterých Kabinet škole přidá pilot Zeměpisu (CAMPAIGN_PILOT_REJECTS v api/routes/registr.ts). */
const PILOT_REJECTS = new Set(['HAS_ACTIVE_SUBSCRIPTION', 'HAS_ACTIVE_TRIAL', 'TRIAL_COOLDOWN']);

function schoolCodesOutcome(data: TrialResponse, schoolName: string): Outcome | null {
  if (data.status !== 'rejected' || !PILOT_REJECTS.has(String(data.code ?? ''))) return null;
  if (!data.teacherCode || !data.studentCode) return null;
  return { kind: 'school_codes', schoolName, teacherCode: data.teacherCode, studentCode: data.studentCode };
}

function outcomeFromTrial(data: TrialResponse, schoolName = '', pilot = false): Outcome {
  const what = pilot ? 'Zeměpis a Dějepis' : 'Atlas';
  const existing = schoolCodesOutcome(data, schoolName);
  if (existing) return existing;
  if (data.ok && (data.status === 'created' || data.status === 'extended') && data.teacherCode && data.studentCode) {
    return { kind: 'codes', teacherCode: data.teacherCode, studentCode: data.studentCode };
  }
  if (data.ok && (data.status === 'created' || data.status === 'extended')) {
    return { kind: 'manual', message: 'Přístupové kódy vám pošleme e-mailem.' };
  }
  if (!pilot && data.status === 'review' && data.personal?.teacherCode) {
    return { kind: 'personal', teacherCode: data.personal.teacherCode, studentCode: data.personal.studentCode ?? null };
  }
  if (data.status === 'review') {
    return { kind: 'manual', message: `Žádost teď ověří náš kolega z obchodu a ozve se vám zpravidla do jednoho pracovního dne. ${what} vám pak zpřístupníme.` };
  }
  if (data.code === 'HAS_ACTIVE_SUBSCRIPTION' || data.code === 'HAS_ACTIVE_TRIAL') {
    return { kind: 'manual', message: `Vaše škola už Vividbooks má. Přihlaste se svým účtem a ${what} najdete hned. Kdyby něco nešlo, ozveme se.` };
  }
  return { kind: 'manual', message: `Přístup pro celou třídu vám potvrdí kolega z obchodu do 1 pracovního dne. ${what} vám pak zpřístupníme.` };
}

/** Pět datových hodin nad Atlasem (T-574): otázka, mapy v Atlasu a na co žáci přijdou. Dřív samostatná stránka /zemepis-hodiny-k3p9, teď „Jak začít“ tady. */
const HODINY: { q: string; maps: string[]; finding: string }[] = [
  {
    q: 'Proč se v Nigeru rodí víc dětí než v Česku?',
    maps: ['Plodnost', 'Děti do 14 let', 'Úmrtnost dětí do 5 let', 'Gramotnost'],
    finding: 'Kde umírá víc malých dětí a méně lidí chodí do školy, rodí se víc dětí.',
  },
  {
    q: 'Kde na světě ubývá lesů a proč?',
    maps: ['Lesnatost', 'Chráněná území', 'HDP na obyvatele', 'Zalidnění'],
    finding: 'Les mizí hlavně tam, kde roste počet lidí a potřeba půdy. Jak je na tom Evropa?',
  },
  {
    q: 'Proč dnes Češi žijí déle než jejich prarodiče?',
    maps: ['Střední délka života', 'Kojenecká úmrtnost', 'HDP na obyvatele'],
    finding: 'Vývoj od roku 1960 žáci přehrají na mapě jako film: medicína, méně úmrtí dětí, bohatství.',
  },
  {
    q: 'Proč se lidé stěhují do měst?',
    maps: ['Urbanizace', 'Zalidnění', 'Saldo migrace'],
    finding: 'Práce a škola ve městech. Odkud lidé ze světa odcházejí a kam?',
  },
  {
    q: 'Kdo nejvíc přispívá ke změně klimatu?',
    maps: ['Emise CO₂ na obyvatele', 'Počet obyvatel', 'Obnovitelné zdroje'],
    finding: 'Na obyvatele vychází svět jinak než za celý stát. A kde je čistá energie?',
  },
];

/** T-574: na obrazovce Hotovo pod hlavní zprávou a tlačítkem Otevřít Atlas: jak začít = 5 hodin ke stažení. */
function HodinyDownload() {
  return (
    <div className="mx-auto mt-7 max-w-[440px] border-t border-[#001161]/10 pt-5 text-left" style={{ fontFamily: FF }}>
      <p className="text-[12px] font-bold uppercase tracking-[0.12em] text-[#001161]/45">Jak začít</p>
      <p className="mt-1 text-[15px] font-bold text-[#001161]">
        <T>5 hotových hodin zeměpisu nad Atlasem</T>
      </p>
      <p className="mt-1 text-[14px] leading-snug text-[#001161]/65">
        <T>List A4 pro žáky a průběh hodiny na 45 minut pro vás. Stačí projektor.</T>
      </p>
      <a
        href={ZEMEPIS_HODINY_PDF}
        download
        onClick={() => trackWebEvent({ event: 'lead_download', path: window.location.pathname, props: { magnet: 'zemepis-hodiny', from: 'atlas-zdarma' } })}
        className="mt-3 inline-flex items-center gap-2 rounded-xl bg-white px-4 py-2.5 text-[14px] font-bold text-[#001161] ring-1 ring-[#001161]/15 transition hover:bg-[#001161]/[0.04]"
      >
        <Download className="h-4 w-4" /> Stáhnout hodiny (PDF)
      </a>
    </div>
  );
}

function BackLink({ onClick }: { onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="mb-3 text-[14px] text-[#001161]/55 hover:text-[#001161]" style={{ fontFamily: FF }}>
      ← Zpět
    </button>
  );
}

function StagePicker({ stages, onToggle, plain = false }: { stages: number[]; onToggle: (n: number) => void; plain?: boolean }) {
  return (
    <fieldset className="mt-1">
      <legend className="mb-2 text-[14px] font-bold text-[#001161]" style={{ fontFamily: FF }}>
        Učím na
      </legend>
      <div className="flex flex-wrap gap-2">
        {[
          [2, plain ? '2. stupni' : '2. stupni (zeměpis)'],
          [1, plain ? '1. stupni' : '1. stupni (vlastivěda)'],
        ].map(([n, label]) => {
          const on = stages.includes(n as number);
          return (
            <button
              key={n}
              type="button"
              onClick={() => onToggle(n as number)}
              aria-pressed={on}
              className={`rounded-xl border px-4 py-2.5 text-[14px] font-bold transition ${on ? 'border-[#7C3AED] bg-[#f3eeff] text-[#5B21B6]' : 'border-[#001161]/15 bg-white text-[#001161]/60'}`}
              style={{ fontFamily: FF }}
            >
              {label}
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}

/** Pozice, u kterých předmět nevyžadujeme (neučí nebo neví). Ostatní = učitel → aspoň jeden předmět (T-555). */
const NON_TEACHING_POSITIONS = new Set(['Ředitel/ka nebo zástupce', 'Metodik/čka', 'Jiné']);

/** Kódy předmětů pro vybrané stupně; jiný stupeň vybraný předmět zahodí. */
function subjectsForStages(subjects: string[], stages: number[]): string[] {
  const allowed = new Set([...(stages.includes(1) ? TEACHER_SUBJECTS_1ST : []), ...(stages.includes(2) ? TEACHER_SUBJECTS_2ND : [])].map((o) => o.value));
  return subjects.filter((s) => allowed.has(s));
}

/**
 * Předměty, které učitel učí (T-555): stejné kódy jako žádost o trial (`trialSubjectOptions`),
 * Kabinet je propíše do `registr_people.subjects` a do pole Subject osoby v Pipedrive.
 */
function SubjectPicker({ stages, picked, onToggle, required }: { stages: number[]; picked: string[]; onToggle: (value: string) => void; required: boolean }) {
  const groups = [
    ...(stages.includes(2) ? [{ title: '2. stupeň', options: TEACHER_SUBJECTS_2ND, key: 2 }] : []),
    ...(stages.includes(1) ? [{ title: '1. stupeň', options: TEACHER_SUBJECTS_1ST, key: 1 }] : []),
  ];
  if (!groups.length) return null;
  return (
    <fieldset className="mt-1" id="atlas-field-subjects">
      <legend className="mb-2 text-[14px] font-bold text-[#001161]" style={{ fontFamily: FF }}>
        {required ? 'Jaké předměty učíte? *' : 'Jaké předměty učíte?'}
      </legend>
      <div className="grid gap-3">
        {groups.map((g) => (
          <div key={g.key}>
            {groups.length > 1 ? (
              <p className="mb-1.5 text-[12px] font-semibold text-[#001161]/60" style={{ fontFamily: FF }}>
                {g.title}
              </p>
            ) : null}
            <div className="flex flex-wrap gap-2">
              {g.options.map(({ value, label }) => {
                const on = picked.includes(value);
                return (
                  <button
                    key={value}
                    type="button"
                    onClick={() => onToggle(value)}
                    aria-pressed={on}
                    className={`rounded-xl border px-3.5 py-2 text-[14px] font-bold transition ${on ? 'border-[#7C3AED] bg-[#f3eeff] text-[#5B21B6]' : 'border-[#001161]/15 bg-white text-[#001161]/60'}`}
                    style={{ fontFamily: FF }}
                  >
                    {label}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </div>
    </fieldset>
  );
}

function SubmitButton({ submitting, children }: { submitting: boolean; children: React.ReactNode }) {
  return (
    <button
      type="submit"
      disabled={submitting}
      className="mt-2 inline-flex items-center justify-center gap-2 rounded-xl bg-[#7C3AED] px-6 py-4 text-[16px] font-bold text-white transition hover:bg-[#6D28D9] disabled:opacity-60"
      style={{ fontFamily: FF }}
    >
      {submitting ? <Loader2 className="h-5 w-5 animate-spin" /> : null}
      {children}
    </button>
  );
}

function ErrorBox({ error }: { error: string }) {
  return error ? (
    <p className="rounded-[12px] bg-red-50 px-4 py-3 text-[14px] text-red-700" style={{ fontFamily: FF }}>
      {error}
    </p>
  ) : null;
}

function PilotCheckbox({ checked, onChange }: { checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="mt-1 flex cursor-pointer items-start gap-3 rounded-[14px] bg-[#EEF3FB] p-4" style={{ fontFamily: FF }}>
      <input type="checkbox" className="mt-1 h-4 w-4 accent-[#7C3AED]" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <span className="text-[14px] leading-snug text-[#001161]">
        <strong>Chci pilotovat nový Vividbooks Zeměpis</strong>
        <span className="block text-[13px] text-[#001161]/55">Lekce pro 6.–9. ročník dostanete mezi prvními. Občas se zeptáme, jak to ve třídě šlo.</span>
      </span>
    </label>
  );
}

function PilotFields({
  series,
  picked,
  onToggle,
  why,
  onWhy,
  teaching,
  onTeaching,
}: {
  series: string[];
  picked: string[];
  onToggle: (title: string) => void;
  why: string;
  onWhy: (v: string) => void;
  teaching: string;
  onTeaching: (v: string) => void;
}) {
  const chip = (on: boolean) =>
    `cursor-pointer select-none rounded-full border px-3.5 py-2 text-[14px] font-bold transition ${on ? 'border-[#6E3BF0] bg-[#6E3BF0] text-white' : 'border-[#001161]/15 bg-white text-[#001161]/75 hover:border-[#6E3BF0]/50'}`;
  return (
    <div className="mt-1 grid gap-3 rounded-[14px] bg-[#EEF3FB] p-4" style={{ fontFamily: FF }}>
      <fieldset>
        <legend className="mb-2 text-[14px] font-bold text-[#001161]">Které řady chcete pilotovat? *</legend>
        <div className="flex flex-wrap gap-2">
          {series.map((title) => (
            <button type="button" key={title} aria-pressed={picked.includes(title)} className={chip(picked.includes(title))} onClick={() => onToggle(title)}>
              {title}
            </button>
          ))}
        </div>
      </fieldset>
      <textarea
        rows={3}
        className={`${INPUT} resize-y`}
        value={why}
        onChange={(e) => onWhy(e.target.value)}
        placeholder="Proč chcete nové řady pilotovat? Co od toho čekáte… *"
      />
      <textarea
        rows={2}
        className={`${INPUT} resize-y`}
        value={teaching}
        onChange={(e) => onTeaching(e.target.value)}
        placeholder="Z čeho teď učíte, co vám funguje a co chybí (nepovinné)"
      />
    </div>
  );
}

function Consent({ checked, onChange, pilot = false }: { checked: boolean; onChange: (v: boolean) => void; pilot?: boolean }) {
  return (
    <label className="mt-1 flex cursor-pointer items-start gap-3" style={{ fontFamily: FF }}>
      <input type="checkbox" className="mt-1 h-4 w-4 accent-[#7C3AED]" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <span className="text-[13px] leading-snug text-[#001161]/65">
        Souhlasím se{' '}
        <a href="/kontakt" target="_blank" rel="noreferrer" className="underline">
          zpracováním osobních údajů
        </a>{' '}
        {pilot ? 'pro účely přístupu do aplikace a pilotování. *' : 'pro účely přístupu k Atlasu a pilotování. *'}
      </span>
    </label>
  );
}

function useReferralCode(): string {
  const [params] = useSearchParams();
  const fromUrl = (params.get('pozvanka') || '').replace(/[^a-z0-9]/gi, '').slice(0, 16);
  const [code, setCode] = useState(fromUrl);
  useEffect(() => {
    try {
      if (fromUrl) window.sessionStorage.setItem(REF_STORAGE_KEY, fromUrl);
      else setCode(window.sessionStorage.getItem(REF_STORAGE_KEY) || '');
    } catch {
      /* úložiště nemusí být dostupné */
    }
  }, [fromUrl]);
  return code;
}

function ShareLink({ email, name }: { email: string; name: string }) {
  const [link, setLink] = useState('');
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    let alive = true;
    registerReferral(email, name)
      .then((code) => {
        if (alive) setLink(`${window.location.origin}${PAGE_PATH}${code ? `?pozvanka=${code}` : ''}`);
      })
      .catch(() => alive && setLink(`${window.location.origin}${PAGE_PATH}`));
    return () => {
      alive = false;
    };
  }, [email, name]);
  if (!link) return null;
  return (
    <div className="mx-auto mt-6 max-w-md text-left" style={{ fontFamily: FF }}>
      <p className="mb-2 text-[14px] font-bold text-[#001161]">Nebo pošlete odkaz do sborovny či skupiny učitelů</p>
      <div className="flex gap-2">
        <input readOnly value={link} className={`${INPUT} text-[13px]`} onFocus={(e) => e.currentTarget.select()} />
        <button
          type="button"
          onClick={() => {
            navigator.clipboard?.writeText(link).then(() => setCopied(true)).catch(() => undefined);
          }}
          className="inline-flex shrink-0 items-center gap-1.5 rounded-[14px] bg-[#001161] px-4 text-[14px] font-bold text-white hover:bg-[#001161]/85"
        >
          {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
          {copied ? 'Hotovo' : 'Kopírovat'}
        </button>
      </div>
    </div>
  );
}

export function AtlasForm({ pilot }: { pilot?: PilotMode } = {}) {
  const isPilot = Boolean(pilot);
  const referral = useReferralCode();
  const [rady, setRady] = useState<string[]>(pilot?.preset ? [pilot.preset] : []);
  const [why, setWhy] = useState('');
  const [teaching, setTeaching] = useState('');
  const toggleRada = (title: string) => setRady((r) => (r.includes(title) ? r.filter((x) => x !== title) : [...r, title]));
  const [path, setPath] = useState<null | 'yes' | 'no'>(null);
  const [form, setForm] = useState({ name: '', email: '', phone: '', position: '' });
  const [schoolName, setSchoolName] = useState('');
  const [ico, setIco] = useState('');
  const [stages, setStages] = useState<number[]>([2]);
  // Atlas je pro zeměpisáře → zeměpis předvybraný; pilot bez předvýběru.
  const [subjects, setSubjects] = useState<string[]>(isPilot ? [] : ['Geography']);
  const toggleSubject = (value: string) => setSubjects((s) => (s.includes(value) ? s.filter((x) => x !== value) : [...s, value]));
  const pickedSubjects = subjectsForStages(subjects, stages);
  const [wantsPilot, setWantsPilot] = useState(true);
  const [gdpr, setGdpr] = useState(false);
  const [colleagues, setColleagues] = useState<string[]>([]);
  const [message, setMessage] = useState(DEFAULT_INVITE_MESSAGE);
  const [lookup, setLookup] = useState<SchoolLookup | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  const [invites, setInvites] = useState<InviteResult[]>([]);
  const [inviteError, setInviteError] = useState('');

  const set = (key: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setForm((f) => ({ ...f, [key]: e.target.value }));
  const toggleStage = (n: number) => setStages((s) => (s.includes(n) ? s.filter((x) => x !== n) : [...s, n].sort()));
  const go = (next: typeof path) => {
    setPath(next);
    setError('');
    if (next !== 'yes') setLookup(null);
  };

  const note = () =>
    [
      isPilot ? PILOT_NOTE : ATLAS_NOTE,
      isPilot && rady.length ? `řady: ${rady.join(', ')}` : '',
      form.position ? `pozice: ${form.position}` : '',
      `stupně: ${stages.join(' a ')}`,
      isPilot ? '' : wantsPilot ? 'chce pilotovat Zeměpis' : 'pilotování zatím ne',
      colleagues.length ? `pozval kolegy: ${colleagues.length}` : '',
      referral ? `přišel na pozvánku ${referral}` : '',
    ]
      .filter(Boolean)
      .join(' · ');

  const requestTrial = async (body: Record<string, unknown>): Promise<TrialResponse> => {
    const res = await fetch(`${KABINET_TRIAL_FN}/${isPilot ? 'request-pilot' : 'request-atlas'}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${publicAnonKey}` },
      body: JSON.stringify({
        ...visitSourceFields(),
        ...body,
        // T-555: skutečné předměty místo natvrdo „Jiné“; bez výběru (ředitel, metodik) zůstává „Jiné“ za stupeň.
        subjects: pickedSubjects.length ? pickedSubjects : stages.map((n) => `Other-${n}`),
        schoolStages: stages,
        newsletter: false,
        country: 'cz',
        note: note(),
        ...(isPilot ? { pilot: { series: rady, why: why.trim(), teaching: teaching.trim(), source: window.location.pathname } } : {}),
      }),
    });
    const data = (await res.json().catch(() => null)) as TrialResponse | null;
    if (!data) throw new Error(`Server neodpověděl (HTTP ${res.status}).`);
    if (data.code === 'INVALID') throw new Error(data.message || 'Vyplňte prosím všechny povinné údaje.');
    // „review“ = žádost přijatá, jen ji ověří obchodník (osobní e-mail apod.) — není to chyba.
    if (!(data.ok && (data.status === 'created' || data.status === 'extended')) && data.status !== 'rejected' && data.status !== 'review') {
      throw new Error(data.message || `Přihlášku se nepodařilo odeslat (HTTP ${res.status}).`);
    }
    if (data.status !== 'rejected') trackLeadConversion(isPilot ? 'atlas-pilot' : 'atlas');
    return data;
  };

  const inviteColleagues = async () => {
    if (!colleagues.length) return;
    const r = await sendInvites({ mode: 'atlas', inviterEmail: form.email.trim(), inviterName: form.name.trim(), emails: colleagues, message });
    setInvites(r.results);
    setInviteError(r.error || '');
  };

  const failed = (err: unknown) =>
    setError(`${err instanceof Error ? err.message : 'Přihlášku se nepodařilo odeslat.'} Zkuste to prosím znovu, nebo napište na hello@vividbooks.com.`);

  const subjectRequired = !NON_TEACHING_POSITIONS.has(form.position);
  const validCommon = (): boolean => {
    if (!form.name.trim()) return setError('Vyplňte prosím jméno a příjmení.'), false;
    if (stages.length === 0) return setError('Vyberte prosím, na kterém stupni učíte.'), false;
    if (subjectRequired && pickedSubjects.length === 0) return setError('Vyberte prosím, jaké předměty učíte.'), false;
    if (isPilot && rady.length === 0) return setError('Vyberte prosím aspoň jednu řadu, kterou chcete pilotovat.'), false;
    if (isPilot && !why.trim()) return setError('Napište nám prosím, proč chcete nové řady pilotovat.'), false;
    if (!gdpr) return setError('Potřebujeme váš souhlas se zpracováním osobních údajů.'), false;
    return true;
  };

  const findSchool = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isValidEmailFormat(form.email.trim())) return setError(EMAIL_FORMAT_HINT_CS);
    setSubmitting(true);
    setError('');
    try {
      setLookup(await lookupSchool(form.email.trim()));
    } catch (err) {
      failed(err);
    } finally {
      setSubmitting(false);
    }
  };

  /* Škola Vividbooks má: zapíšeme kontakt (Kabinet žádost odmítne, ale uloží s poznámkou) a pozveme kolegy. */
  const attach = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validCommon()) return;
    setSubmitting(true);
    setError('');
    try {
      const data = await requestTrial({ fullName: form.name.trim(), email: form.email.trim(), schoolName: lookup?.schoolName || '' });
      await inviteColleagues();
      setOutcome(schoolCodesOutcome(data, lookup?.schoolName || '') ?? { kind: 'has_school', schoolName: lookup?.schoolName || 'Vaše škola' });
    } catch (err) {
      failed(err);
    } finally {
      setSubmitting(false);
    }
  };

  const register = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) return setError('Vyplňte prosím jméno a příjmení.');
    if (!schoolName.trim() || ico.length < 6) return setError('Vyberte prosím školu a doplňte IČO.');
    if (!isValidEmailFormat(form.email.trim())) return setError(EMAIL_FORMAT_HINT_CS);
    if (!form.position) return setError('Vyberte prosím svou pozici.');
    if (!validCommon()) return;
    setSubmitting(true);
    setError('');
    try {
      const data = await requestTrial({
        fullName: form.name.trim(),
        email: form.email.trim(),
        phone: form.phone.trim(),
        position: form.position,
        schoolName: schoolName.trim(),
        ico,
      });
      await inviteColleagues();
      setOutcome(outcomeFromTrial(data, schoolName.trim(), isPilot));
    } catch (err) {
      failed(err);
    } finally {
      setSubmitting(false);
    }
  };

  const card = 'rounded-[26px] bg-white p-5 shadow-sm ring-1 ring-[#001161]/8 md:p-8';
  const inviteFields = isPilot ? null : (
    <div className="mt-1 grid gap-3 border-t border-[#001161]/8 pt-4">
      <ColleaguesField label="Pošlete Atlas kolegům zeměpisářům" optional emails={colleagues} onChange={setColleagues} hint="Nejvýš 15 adres. Dostanou odkaz na Atlas vaším jménem." />
      {colleagues.length ? <MessageField value={message} onChange={setMessage} /> : null}
    </div>
  );

  if (outcome) {
    const anySent = invites.some((r) => r.status === 'sent');
    return (
      <div className="rounded-[24px] border border-green-200 bg-[#F0FDF4] p-7 text-center md:p-9">
        <CheckCircle2 className="mx-auto mb-3 h-12 w-12 text-green-500" />
        <h3 className="text-[26px] font-bold text-[#001161]" style={{ fontFamily: FF }}>
          {isPilot ? 'Jste v pilotu' : outcome.kind === 'personal' ? 'Atlas máte otevřený' : 'Hotovo'}
        </h3>
        {outcome.kind === 'personal' ? (
          <>
            <p className="mx-auto mt-4 max-w-[440px] text-[15px] leading-relaxed text-[#001161]/70" style={{ fontFamily: FF }}>
              <T>Atlas a Zeměpis máte až do září 2027. Tlačítkem níž se do Atlasu dostanete hned. Příště se přihlaste tímto osobním kódem, nebo si s ním založte účet.</T>
            </p>
            <div className="mx-auto mt-5 grid max-w-md grid-cols-1 gap-3 text-left sm:grid-cols-2">
              {([['Váš kód pro učitele', outcome.teacherCode], ['Kód pro žáky', outcome.studentCode]] as const)
                .filter((row): row is readonly [string, string] => Boolean(row[1]))
                .map(([label, code]) => (
                  <div key={label} className="rounded-[14px] border border-[#001161]/10 bg-white px-4 py-3 shadow-sm">
                    <p className="mb-1 text-[11px] font-bold uppercase tracking-wide text-[#001161]/45" style={{ fontFamily: FF }}>
                      {label}
                    </p>
                    <p className="break-all font-mono text-[18px] font-bold tracking-wide text-[#001161]">{code}</p>
                  </div>
                ))}
            </div>
          </>
        ) : outcome.kind === 'codes' || outcome.kind === 'school_codes' ? (
          <>
            <p className="mx-auto mt-2 max-w-[440px] text-[15px] leading-relaxed text-[#001161]/70" style={{ fontFamily: FF }}>
              {outcome.kind === 'codes' && isPilot ? (
                <T>Založte si účet s kódem pro učitele. Celou aplikaci Vividbooks máte na měsíc, Zeměpis a Dějepis (i s Atlasem) až do září 2027. Kódy jsme poslali i e-mailem. K pilotování vás zapíšeme a ozveme se.</T>
              ) : outcome.kind === 'codes' ? (
                <T>Založte si účet s kódem pro učitele. Celou aplikaci Vividbooks máte na měsíc, Atlas a Zeměpis až do září 2027. Kódy jsme poslali i e-mailem.</T>
              ) : isPilot ? (
                <T>{`${outcome.schoolName || 'Vaše škola'} už Vividbooks má a Zeměpis a Dějepis (i s Atlasem) jsme jí odemkli až do září 2027. Máte-li u nás účet, najdete je hned po přihlášení. Pokud ne, založte si ho s kódem pro učitele. K pilotování vás zapíšeme a ozveme se.`}</T>
              ) : (
                <T>{`${outcome.schoolName || 'Vaše škola'} už Vividbooks má a Atlas se Zeměpisem jsme jí odemkli až do září 2027. Máte-li u nás účet, najdete Atlas hned po přihlášení. Pokud ne, založte si ho s kódem pro učitele.${wantsPilot ? ' K pilotování Zeměpisu vás zapíšeme a ozveme se.' : ''}`}</T>
              )}
            </p>
            <div className="mx-auto mt-6 grid max-w-md grid-cols-1 gap-3 text-left sm:grid-cols-2">
              {[
                ['Kód pro učitele', outcome.teacherCode],
                ['Kód pro žáky', outcome.studentCode],
              ].map(([label, code]) => (
                <div key={label} className="rounded-[14px] border border-[#001161]/10 bg-white px-4 py-3 shadow-sm">
                  <p className="mb-1 text-[11px] font-bold uppercase tracking-wide text-[#001161]/45" style={{ fontFamily: FF }}>
                    {label}
                  </p>
                  <p className="break-all font-mono text-[18px] font-bold tracking-wide text-[#001161]">{code}</p>
                </div>
              ))}
            </div>
          </>
        ) : outcome.kind === 'has_school' ? (
          <p className="mx-auto mt-2 max-w-[440px] text-[15px] leading-relaxed text-[#001161]/70" style={{ fontFamily: FF }}>
            <T>
              {isPilot
                ? `${outcome.schoolName} už Vividbooks má, takže Zeměpis a Dějepis najdete hned po přihlášení svým účtem. K pilotování vás zapíšeme a ozveme se.`
                : `${outcome.schoolName} už Vividbooks má, takže Atlas najdete hned po přihlášení svým účtem.${wantsPilot ? ' K pilotování Zeměpisu vás zapíšeme a ozveme se.' : ''}`}
            </T>
          </p>
        ) : (
          <p className="mx-auto mt-2 max-w-[440px] text-[15px] leading-relaxed text-[#001161]/70" style={{ fontFamily: FF }}>
            <T>{`Přihlášku máme. ${outcome.message}`}</T>
          </p>
        )}
        <a
          href={isPilot ? APP_URL : outcome.kind === 'personal' ? `${ATLAS_APP_URL}?teacherCode=${encodeURIComponent(outcome.teacherCode)}` : ATLAS_APP_URL}
          className="mt-6 inline-flex items-center justify-center gap-2 rounded-xl bg-[#0F1B6B] px-6 py-3 text-[15px] font-bold text-white transition hover:bg-[#1a2a8a]"
          style={{ fontFamily: FF }}
        >
          {isPilot ? 'Otevřít aplikaci' : 'Otevřít Atlas'} <ArrowRight className="h-4 w-4" />
        </a>
        {isPilot ? null : <HodinyDownload />}
        {anySent ? (
          <p className="mx-auto mt-5 max-w-[440px] text-[14px] text-[#001161]/70" style={{ fontFamily: FF }}>
            <T>Kolegům jsme poslali odkaz na Atlas vaším jménem. Kopii se seznamem adres máte v e-mailu.</T>
          </p>
        ) : null}
        <InviteResultList results={invites} tip />
        {inviteError ? (
          <p className="mx-auto mt-4 max-w-[440px] text-[13px] text-amber-700" style={{ fontFamily: FF }}>
            <T>{`Pozvánky kolegům: ${inviteError}`}</T>
          </p>
        ) : null}
        {isPilot ? null : <ShareLink email={form.email.trim()} name={form.name.trim()} />}
      </div>
    );
  }

  if (!path) {
    const options: { key: 'yes' | 'no'; title: string; text: string; icon: string; tone: string }[] = [
      {
        key: 'no',
        title: 'Ne, zatím nemáme',
        text: isPilot ? 'Krátká přihláška. Měsíc celé aplikace, Zeměpis a Dějepis do září 2027.' : 'Krátká přihláška. Měsíc celé aplikace, Atlas a Zeměpis do září 2027.',
        icon: '+',
        tone: 'bg-[#f3eeff] text-[#7C3AED]',
      },
      {
        key: 'yes',
        title: 'Ano, naše škola Vividbooks má',
        text: isPilot ? 'Stačí ověřit e-mail. Zeměpis a Dějepis škole přidáme do září 2027.' : 'Atlas máte ve svém účtu. Stačí ověřit e-mail a můžete pozvat kolegy.',
        icon: '✓',
        tone: 'bg-[#ecfdf5] text-[#059669]',
      },
    ];
    return (
      <div className={card}>
        <p className="mb-4 text-[20px] font-bold text-[#001161]" style={{ fontFamily: FF }}>
          Má vaše škola Vividbooks?
        </p>
        <div className="grid gap-3">
          {options.map((o) => (
            <button
              key={o.key}
              type="button"
              onClick={() => go(o.key)}
              className="flex items-start gap-4 rounded-[18px] border-[1.5px] border-[#001161]/15 bg-white p-4 text-left transition hover:border-[#7C3AED] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#7C3AED]/50"
              style={{ fontFamily: FF }}
            >
              <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl text-[20px] font-bold ${o.tone}`}>{o.icon}</span>
              <span>
                <strong className="block text-[17px] text-[#001161]">{o.title}</strong>
                <span className="text-[14px] text-[#001161]/60">
                  <T>{o.text}</T>
                </span>
              </span>
            </button>
          ))}
        </div>
        <p className="mt-4 text-center text-[13px] text-[#001161]/55" style={{ fontFamily: FF }}>
          <T>Nevíte? Vyberte „Ano“. Podle e-mailu to poznáme.</T>
        </p>
      </div>
    );
  }

  if (path === 'yes' && !lookup?.found) {
    return (
      <form onSubmit={findSchool} noValidate className={card}>
        <BackLink onClick={() => go(null)} />
        <div className="grid gap-3">
          <label htmlFor="atlas-email" className="text-[14px] font-bold text-[#001161]" style={{ fontFamily: FF }}>
            Váš školní e-mail
          </label>
          <input id="atlas-email" className={INPUT} type="email" value={form.email} onChange={set('email')} autoComplete="email" placeholder="jmeno@skola.cz" />
          <p className="-mt-1 text-[12px] text-[#001161]/50" style={{ fontFamily: FF }}>
            <T>Ten, se kterým se do Vividbooks přihlašujete. Podle něj najdeme vaši školu.</T>
          </p>
          {lookup && !lookup.found ? (
            <div className="rounded-[14px] border border-amber-200 bg-[#fff7ed] p-4 text-[14px] leading-relaxed text-[#001161]/80" style={{ fontFamily: FF }}>
              <strong className="block text-[#001161]">Tenhle e-mail u nás nemáme.</strong>
              <T>Jestli vaše škola Vividbooks nemá, vyplňte krátkou přihlášku.</T>
              <button type="button" onClick={() => go('no')} className="mt-2 block font-bold text-[#7C3AED] hover:underline">
                Vyplnit přihlášku →
              </button>
            </div>
          ) : null}
          <ErrorBox error={error} />
          <SubmitButton submitting={submitting}>Pokračovat</SubmitButton>
        </div>
      </form>
    );
  }

  if (path === 'yes' && lookup?.found) {
    return (
      <form onSubmit={attach} noValidate className={card}>
        <BackLink onClick={() => setLookup(null)} />
        <div className="grid gap-3">
          <div className="flex items-center gap-3 rounded-[16px] border border-green-200 bg-[#ecfdf5] p-4" style={{ fontFamily: FF }}>
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[#059669] text-[14px] font-bold text-white">ZŠ</span>
            <span className="text-[14px] leading-snug text-[#001161]/80">
              <strong className="block text-[16px] text-[#001161]">{lookup.schoolName}</strong>
              <T>{isPilot ? 'Zeměpis a Dějepis najdete ve svém účtu Vividbooks hned po přihlášení.' : 'Atlas najdete ve svém účtu Vividbooks hned po přihlášení.'}</T>
            </span>
          </div>
          <input className={INPUT} placeholder="Jméno a příjmení *" value={form.name} onChange={set('name')} autoComplete="name" />
          <StagePicker stages={stages} onToggle={toggleStage} plain={isPilot} />
        <SubjectPicker stages={stages} picked={pickedSubjects} onToggle={toggleSubject} required={subjectRequired} />
          {isPilot ? (
            <PilotFields series={pilot!.series} picked={rady} onToggle={toggleRada} why={why} onWhy={setWhy} teaching={teaching} onTeaching={setTeaching} />
          ) : (
            <PilotCheckbox checked={wantsPilot} onChange={setWantsPilot} />
          )}
          {inviteFields}
          <Consent checked={gdpr} onChange={setGdpr} pilot={isPilot} />
          <ErrorBox error={error} />
          <SubmitButton submitting={submitting}>{isPilot ? 'Přihlásit se do pilotu' : colleagues.length ? `Odeslat a pozvat kolegy (${colleagues.length})` : 'Odeslat'}</SubmitButton>
        </div>
      </form>
    );
  }

  return (
    <form onSubmit={register} noValidate className={card}>
      <BackLink onClick={() => go(null)} />
      <div className="grid gap-3">
        <input className={INPUT} placeholder="Jméno a příjmení *" value={form.name} onChange={set('name')} autoComplete="name" />
        <SchoolField
          schoolName={schoolName}
          ico={ico}
          onChange={(name, nextIco) => {
            setSchoolName(name);
            setIco(nextIco);
          }}
        />
        <div className="grid gap-3 sm:grid-cols-2">
          <input className={INPUT} placeholder="Školní e-mail *" type="email" value={form.email} onChange={set('email')} autoComplete="email" />
          <input className={INPUT} placeholder="Telefon (nepovinné)" type="tel" value={form.phone} onChange={set('phone')} autoComplete="tel" />
        </div>
        <select className={`${INPUT} cursor-pointer`} value={form.position} onChange={set('position')}>
          <option value="" disabled>
            Vaše pozice *
          </option>
          {(isPilot ? PILOT_POSITIONS : POSITIONS).map((p) => (
            <option key={p} value={p}>
              {p}
            </option>
          ))}
        </select>
        <StagePicker stages={stages} onToggle={toggleStage} plain={isPilot} />
        <SubjectPicker stages={stages} picked={pickedSubjects} onToggle={toggleSubject} required={subjectRequired} />
        {isPilot ? (
          <PilotFields series={pilot!.series} picked={rady} onToggle={toggleRada} why={why} onWhy={setWhy} teaching={teaching} onTeaching={setTeaching} />
        ) : (
          <PilotCheckbox checked={wantsPilot} onChange={setWantsPilot} />
        )}
        {inviteFields}
        <Consent checked={gdpr} onChange={setGdpr} pilot={isPilot} />
        <ErrorBox error={error} />
        <SubmitButton submitting={submitting}>{isPilot ? 'Přihlásit školu do pilotu' : colleagues.length ? `Chci Atlas a pozvat kolegy (${colleagues.length})` : 'Chci Atlas zdarma'}</SubmitButton>
        <p className="text-center text-[12px] text-[#001161]/45" style={{ fontFamily: FF }}>
          <T>
            {isPilot
              ? 'Žádné platby ani automatické prodloužení. Po měsíci vám zůstane Zeměpis a Dějepis až do září 2027, zbytek aplikace se sám vypne.'
              : 'Žádné platby ani automatické prodloužení. Po měsíci vám zůstane Atlas a Zeměpis až do září 2027, zbytek aplikace se sám vypne.'}
          </T>
        </p>
      </div>
    </form>
  );
}

function JakZacitSection() {
  return (
    <section id="jak-zacit" className="scroll-mt-20 bg-[#F6F7FB] px-4 py-16 sm:px-6 md:px-12 md:py-24">
      <div className="mx-auto grid max-w-[1100px] items-start gap-10 lg:grid-cols-[1.15fr_0.85fr] lg:gap-14">
        <div>
          <SectionTitle
            eyebrow="Jak začít"
            title="Zítřejší hodina nad Atlasem je hotová"
            body="Ke každé přihlášce 5 hodin na otázkách, které žáky zajímají. Na odpověď přijdou sami z map. Každá hodina: list A4 pro žáky a průběh na 45 minut pro vás."
          />
          <ol className="mt-8 grid gap-3">
            {HODINY.map((h, i) => (
              <li key={h.q} className="grid grid-cols-[36px_1fr] gap-3 rounded-[18px] bg-white p-4 ring-1 ring-[#001161]/8 md:p-5" style={{ fontFamily: FF }}>
                <span className="grid h-9 w-9 place-items-center rounded-full bg-[#001161] text-[15px] font-bold text-white">{i + 1}</span>
                <div className="min-w-0">
                  <h3 className="text-[17px] font-bold leading-snug text-[#001161] md:text-[18px]">
                    <T>{h.q}</T>
                  </h3>
                  <p className="mt-1 text-[14px] leading-relaxed text-[#001161]/65">
                    <T>{h.finding}</T>
                  </p>
                  <div className="mt-2.5 flex flex-wrap gap-1.5">
                    {h.maps.map((m) => (
                      <span key={m} className="rounded-full bg-[#ede9fe] px-2.5 py-0.5 text-[12px] font-semibold text-[#5b21b6]">
                        {m}
                      </span>
                    ))}
                  </div>
                </div>
              </li>
            ))}
          </ol>
          <PrimaryCta className="mt-8" label="Chci Atlas a hodiny" />
        </div>
        <img
          src="/kampane/zemepis/hodina-1.png"
          alt="Ukázka listu: Proč se v Nigeru rodí víc dětí než v Česku?"
          width={1191}
          height={1684}
          loading="lazy"
          className="mx-auto hidden w-full max-w-[360px] rotate-[1.5deg] rounded-[14px] shadow-[0_24px_60px_rgba(0,17,97,0.22)] lg:sticky lg:top-28 lg:block"
        />
      </div>
    </section>
  );
}

function FormSection() {
  return (
    <section id="prihlaska" className="scroll-mt-20 bg-white px-4 py-16 sm:px-6 md:px-12 md:py-24">
      <div className="mx-auto grid max-w-[1100px] items-start gap-10 lg:grid-cols-[0.9fr_1.1fr] lg:gap-14">
        <div className="lg:sticky lg:top-28">
          <SectionTitle eyebrow="Přihláška" title="Odemkněte si Atlas" body="Vyplníte jednou a máte hned přístup, vy i vaši žáci." />
          <OnlineNote />
          <ul className="mt-6 grid gap-3" style={{ fontFamily: FF }}>
            {[
              'Měsíc celé aplikace Vividbooks: učebnice, pracovní listy, testy, Vividboard',
              'Vivid Atlas a Zeměpis zdarma až do září 2027',
              '5 hotových hodin zeměpisu nad Atlasem ke stažení',
              'Pilotování nového Zeměpisu, jen když chcete',
            ].map((t) => (
              <li key={t} className="flex items-start gap-3 text-[16px] text-[#001161]/80">
                <span className="mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full bg-[#03CA90]/15">
                  <Check className="h-4 w-4 text-[#017d5b]" />
                </span>
                <T>{t}</T>
              </li>
            ))}
          </ul>
        </div>
        <AtlasForm />
      </div>
    </section>
  );
}

/* ─────────────────────────── pozvat kolegu ─────────────────────────── */

function InviteSection() {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [emails, setEmails] = useState<string[]>([]);
  const [message, setMessage] = useState(DEFAULT_INVITE_MESSAGE);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [results, setResults] = useState<InviteResult[] | null>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return setError('Vyplňte prosím své jméno.');
    if (!isValidEmailFormat(email.trim())) return setError(EMAIL_FORMAT_HINT_CS);
    if (!emails.length) return setError('Zadejte alespoň jeden e-mail kolegy.');
    setSubmitting(true);
    setError('');
    const r = await sendInvites({ mode: 'atlas', inviterEmail: email.trim(), inviterName: name.trim(), emails, message });
    setSubmitting(false);
    if (r.error) return setError(r.error);
    setResults(r.results);
  };

  return (
    <section id="kolegove" className="scroll-mt-20 mx-3 rounded-[36px] px-4 py-16 sm:px-6 md:mx-6 md:px-12 md:py-20" style={{ background: NIGHT }}>
      <div className="mx-auto grid max-w-[1100px] items-center gap-10 lg:grid-cols-2 lg:gap-14">
        <div>
          <SectionTitle
            dark
            eyebrow="Pozvěte kolegu"
            title="Znáte zeměpisáře, kterému se Atlas bude hodit?"
            body="Kolegové z vaší školy i z jiných škol dostanou odkaz vaším jménem. Používáte Vividbooks? Pošlete Atlas zeměpisářům ve sborovně, ať ho mají taky."
          />
          <div className="mt-8 grid grid-cols-2 gap-3">
            <img src={IMG('hranice')} alt="Vývoj hranic v Atlasu" loading="lazy" className="aspect-[16/10] w-full rounded-[16px] object-cover object-left-top ring-1 ring-white/10" />
            <img src={IMG('biomy')} alt="Biomy v Atlasu" loading="lazy" className="aspect-[16/10] w-full rounded-[16px] object-cover object-left-top ring-1 ring-white/10" />
          </div>
        </div>
        {results ? (
          <div className="rounded-[26px] bg-white p-7 text-center md:p-9">
            <CheckCircle2 className="mx-auto mb-3 h-12 w-12 text-green-500" />
            <h3 className="text-[24px] font-bold text-[#001161]" style={{ fontFamily: FF }}>
              Odesláno, děkujeme
            </h3>
            <p className="mx-auto mt-2 max-w-[400px] text-[15px] text-[#001161]/70" style={{ fontFamily: FF }}>
              <T>Kopii se seznamem adres jsme poslali i vám.</T>
            </p>
            <InviteResultList results={results} tip />
            <ShareLink email={email.trim()} name={name.trim()} />
          </div>
        ) : (
          <form onSubmit={submit} noValidate className="grid gap-3 rounded-[26px] bg-white p-5 md:p-8">
            <div className="grid gap-3 sm:grid-cols-2">
              <input className={INPUT} placeholder="Vaše jméno *" value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" />
              <input className={INPUT} placeholder="Váš e-mail *" type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" />
            </div>
            <ColleaguesField label="Komu Atlas pošlete" emails={emails} onChange={setEmails} hint="Nejvýš 15 adres. Dostanou odkaz na Atlas vaším jménem." />
            <MessageField value={message} onChange={setMessage} />
            <ErrorBox error={error} />
            <SubmitButton submitting={submitting}>Poslat Atlas kolegům</SubmitButton>
            <p className="text-center text-[12px] text-[#001161]/45" style={{ fontFamily: FF }}>
              <T>E-mail odejde jednou, vaším jménem. Adresy kolegů nepoužijeme k ničemu dalšímu.</T>
            </p>
          </form>
        )}
      </div>
    </section>
  );
}

/* ──────────────── Atlas v knize, v datech a na dvojstraně (místo FAQ, Vítek 3. 12. 2026) ──────────────── */

/** Tištěné atlasy z e-shopu (produkty sb-atlas-*, obálky z katalogu) — místo ukázky dvojstrany (Vítek 4. 12. 2026). */
const SHOP_ATLASES = [
  {
    id: 'sb-atlas-sveta-velky',
    title: 'Velký školní atlas světa',
    cover: 'https://iekkundgizzdbmkzatdl.supabase.co/storage/v1/object/public/make-93a20b6f-images/1796337331324-7ujezh6cdll.jpg',
    meta: '184 stran, pevné desky · 245 Kč',
  },
  {
    id: 'sb-atlas-sveta',
    title: 'Školní atlas světa',
    cover: 'https://iekkundgizzdbmkzatdl.supabase.co/storage/v1/object/public/make-93a20b6f-images/1796292199626-r9eu11w82jl.jpg',
    meta: '189 Kč',
  },
  {
    id: 'sb-atlas-cesko',
    title: 'Školní atlas Česka',
    cover: 'https://iekkundgizzdbmkzatdl.supabase.co/storage/v1/object/public/make-93a20b6f-images/1796292198372-m69xl8n1p1.jpg',
    meta: '125 Kč',
  },
  {
    id: 'sb-atlas-dejepisny',
    title: 'Dějepisný atlas světa',
    cover: 'https://iekkundgizzdbmkzatdl.supabase.co/storage/v1/object/public/make-93a20b6f-images/1796292200644-q9e092fzy0c.jpg',
    meta: '189 Kč',
  },
  {
    id: 'sb-atlas-vlastivedny',
    title: 'Vlastivědný atlas světa',
    cover: 'https://iekkundgizzdbmkzatdl.supabase.co/storage/v1/object/public/make-93a20b6f-images/1796292200093-0f7etmi3kxsq.jpg',
    meta: '125 Kč',
  },
];

function PrintedAtlasesSection() {
  return (
    <section id="tistene-atlasy" className="scroll-mt-20 mx-3 mt-3 rounded-[36px] bg-[#F6E2AB] px-4 py-16 sm:px-6 md:mx-6 md:px-12 md:py-20">
      <div className="mx-auto max-w-[1200px]">
        <SectionTitle eyebrow="Na e-shopu" title="Připravujeme pro vás tištěné atlasy" body="Stejné mapy jako v aplikaci, do lavice pro každého žáka." align="center" />
        <div className="mt-12 grid grid-cols-2 gap-x-5 gap-y-8 sm:grid-cols-3 lg:grid-cols-5">
          {SHOP_ATLASES.map((a) => (
            <Link key={a.id} to={`/produkt/${a.id}`} className="group block" style={{ fontFamily: FF }}>
              <img src={a.cover} alt={a.title} loading="lazy" className="aspect-[561/810] w-full rounded-[14px] object-cover shadow-[0_10px_28px_rgba(0,17,97,0.18)] transition group-hover:-translate-y-1" />
              <strong className="mt-3 block text-[15px] leading-snug text-[#001161]">{a.title}</strong>
              <span className="text-[13px] text-[#001161]/60">{a.meta}</span>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}

function DataSection() {
  return (
    <section id="vivid-data" className="scroll-mt-20 bg-white px-4 py-16 sm:px-6 md:px-12 md:py-24">
      <div className="mx-auto max-w-[1200px]">
        <div className="grid items-center gap-8 rounded-[28px] bg-[#0F1B6B] p-6 text-white sm:p-10 lg:grid-cols-[0.8fr_1.2fr]">
          <div>
          <p className="mb-3 text-[12px] font-extrabold uppercase tracking-[0.12em] text-white/60" style={{ fontFamily: FF }}>
            Vivid Data
          </p>
          <h3 className="mb-4 font-['Cooper_Light',serif] text-[30px] leading-[1.12] md:text-[38px]">
            <T>Data z Atlasu v grafu a tabulce</T>
          </h3>
          <p className="mb-6 text-[16px] leading-relaxed text-white/75" style={{ fontFamily: FF }}>
            <T>Stejná data jako v Atlasu, jen bez mapy. Žáci vyberou státy a ukazatele, porovnají je v grafu a čísla si projdou v tabulce.</T>
          </p>
          </div>
          <img src="/kampane/atlas/data.webp" alt="Vivid Data: porodnost Česka, Polska a Německa v grafu a tabulce" loading="lazy" className="w-full rounded-[18px]" />
        </div>
      </div>
    </section>
  );
}

/* ─────────────────────────── stránka ─────────────────────────── */

function Header() {
  return (
    <header className="sticky top-0 z-50 border-b border-[#001161]/8 bg-white/90 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-[1200px] items-center justify-between gap-4 px-4 sm:px-6 md:px-10">
        <VividLogo />
        <nav className="hidden items-center gap-5 md:flex" aria-label="Navigace stránky" style={{ fontFamily: FF }}>
          {[
            ['#ukazky', 'Ukázky'],
            ['#co-umi', 'Co Atlas umí'],
            ['#jak-zacit', 'Jak začít'],
            ['#kolegove', 'Pozvat kolegu'],
            ['#tistene-atlasy', 'Tištěné atlasy'],
          ].map(([href, label]) => (
            <a key={href} href={href} className="text-[14px] font-bold text-[#001161]/56 transition hover:text-[#001161]">
              {label}
            </a>
          ))}
        </nav>
        <PrimaryCta className="px-4 py-2.5 text-[13px]" label="Chci Atlas" />
      </div>
    </header>
  );
}

function Footer() {
  return (
    <footer className="bg-[#06124F] px-4 py-10 sm:px-6 md:px-12">
      <div className="mx-auto flex max-w-[1200px] flex-wrap items-center justify-between gap-4 text-[14px] text-white/60" style={{ fontFamily: FF }}>
        <VividLogo color="#ffffff" />
        <span>
          Vividbooks s.r.o. ·{' '}
          <a href="mailto:hello@vividbooks.com" className="underline hover:text-white">
            hello@vividbooks.com
          </a>
        </span>
      </div>
    </footer>
  );
}

export function AtlasZdarmaLandingPage() {
  return (
    <div className="min-h-screen bg-white">
      <SEOHead
        title="Vivid Atlas zdarma pro učitele zeměpisu"
        description="Interaktivní atlas pro hodiny zeměpisu: glóbus, klima, obyvatelstvo, historické mapy a úkoly pro třídu. Měsíc celé aplikace Vividbooks zdarma, Atlas a Zeměpis až do září 2027."
        path={PAGE_PATH}
        image={IMG('teploty')}
        imageAlt="Vivid Atlas: teploty vzduchu po regionech a roční průběh"
        imageWidth={1600}
        imageHeight={1000}
      />
      <Header />
      <main>
      <Hero />
      <ShowcaseSection />
      <FeaturesSection />
      <JakZacitSection />
      <FormSection />
      <InviteSection />
      <PrintedAtlasesSection />
      <DataSection />
      </main>
      <Footer />
    </div>
  );
}
