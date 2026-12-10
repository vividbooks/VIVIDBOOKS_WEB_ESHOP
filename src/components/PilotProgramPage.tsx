import React, { Suspense, lazy, useMemo, useState } from 'react';
import { Link } from 'react-router';
import { ArrowRight, Check, Eye, Loader2 } from 'lucide-react';
import { SEOHead } from './SEOHead';
import logoPaths from '../imports/svg-fupfguvmdt';
import { useProducts } from '../contexts/ProductsContext';
import { productDetailPath } from '../utils/slugify';
import { formatTypography } from '../utils/formatTypography';
import { projectId, publicAnonKey } from '../utils/supabase/info';
import { PILOT_PROGRAM_PATH, PILOT_SIGNUP_ENDPOINT } from '../config/pilotProgram';

// Formulář z /atlas-zdarma: Zeměpis tu dává přístup hned (trial + pilot Zeměpisu do 30. 9. 2027).
// Líně, ať se stránka atlasu nenačítá s každým titulem (PilotSignupForm se importuje i do detailu produktu).
const AtlasForm = lazy(() => import('./AtlasZdarmaLandingPage').then((m) => ({ default: m.AtlasForm })));

/**
 * Akce „Pilotujte s námi“: školy pilotují nové řady — přístup do aplikace zdarma, na oplátku chceme zpětnou vazbu
 * (slevu 10 % Vítek 30. 11. 2026 zrušil). Řady a obálky bere stránka z katalogu (nové tituly = neveřejné nebo
 * s poznámkou „Dostupné …“ / „Online …“), takže nový titul nebo obálka z adminu se tu ukáže sám; řada bez titulu se skryje.
 * Přihláška: Zeměpis jde přes formulář z /atlas-zdarma (přístup hned, pilot do 30. 9. 2027), ostatní řady jen
 * zápisem do Kabinetu (Mozek → Pilotování) a přístup zřídíme ručně. Newsletter pilotu zeměpisu vede sem (T-451).
 */

const FF = "'Fenomen Sans', sans-serif";
const COOPER = "'Cooper Light', serif";
const BLUE = '#001161';
const VIOLET = '#6E3BF0';
const APP_URL = 'https://nove.vividbooks.com';

function T({ children }: { children: string }) {
  return <>{formatTypography(children)}</>;
}

function VividLogo() {
  return (
    <Link to="/" className="inline-flex shrink-0 items-center" aria-label="Vividbooks">
      <svg viewBox="0 0 1786.62 869.93" fill="none" className="h-auto w-[88px]">
        {[
          logoPaths.p299c6b00, logoPaths.p3cc4870, logoPaths.p98d9300, logoPaths.pf524b00, logoPaths.p26e2d80,
          logoPaths.p15998cf0, logoPaths.p1bd3b900, logoPaths.p19a24c00, logoPaths.p34d64300, logoPaths.p396dedf0,
        ].map((d) => <path key={d} d={d} fill={BLUE} />)}
      </svg>
    </Link>
  );
}

type Product = { id: string; name: string; category?: string; image?: string; flipbookLink?: string; note?: string; unpublished?: boolean };

/** Nový titul k pilotování: ještě neveřejný, nebo v katalogu s termínem vydání („Dostupné v březnu 2027“, „Online v prosinci…“). */
function isNewTitle(p: Product): boolean {
  return p.unpublished === true || /^(Dostupné|Online)\b/i.test(String(p.note || '').trim());
}

/** Pilotované řady → které neveřejné produkty z katalogu do nich patří. */
const SERIES: { key: string; title: string; stage: string; match: (p: Product) => boolean }[] = [
  { key: 'zemepis', title: 'Zeměpis', stage: '2. stupeň', match: (p) => p.category === 'Zeměpis' },
  { key: 'dejepis', title: 'Dějepis', stage: '2. stupeň', match: (p) => p.category === 'Dějepis' },
  {
    key: 'cjs',
    title: 'Člověk a jeho svět',
    stage: '1. stupeň',
    match: (p) => p.category === 'Vlastivěda' || p.category === 'Přírodověda' || (p.category === 'Prvouka' && /3\. ročník/.test(p.name)),
  },
  { key: 'cestina', title: 'Český jazyk', stage: '1. stupeň', match: (p) => p.category === 'Český jazyk' },
  { key: 'informatika', title: 'Informatika', stage: '1. stupeň', match: (p) => p.category === 'Informatika' },
  { key: 'fyzika', title: 'Fyzika krok za krokem', stage: '2. stupeň', match: (p) => p.category === 'Fyzika' && /krok za krokem/i.test(p.name) },
  { key: 'chemie', title: 'Chemie', stage: '2. stupeň', match: (p) => p.category === 'Chemie' },
];


function gradesOf(items: Product[]): string {
  const nums = [...new Set(items.flatMap((p) => [...p.name.matchAll(/(\d)\.\s*ročník/g)].map((m) => Number(m[1]))))].sort();
  if (!nums.length) return '';
  return nums.length > 1 && nums[nums.length - 1] - nums[0] === nums.length - 1 ? `${nums[0]}.–${nums[nums.length - 1]}. ročník` : `${nums.join('., ')}. ročník`;
}

/** „Dějepis – Pracovní sešit …“ → „Pracovní sešit …“; „Zeměpis obecný – …“ nebo „Můj Dějepis – …“ zůstává celé. */
function shortName(p: Product): string {
  const [prefix, ...rest] = p.name.split(/\s+–\s+/);
  return rest.length && prefix.trim() === p.category ? rest.join(' – ') : p.name.trim();
}

function SeriesCard({ title, stage, items, all }: { title: string; stage: string; items: Product[]; all: Product[] }) {
  // Obálky přednostně u titulů s ukázkou (ty mají hotovou finální obálku).
  const covers = items.filter((p) => p.image).sort((a, b) => Number(!a.flipbookLink) - Number(!b.flipbookLink)).slice(0, 3);
  const sample = items.find((p) => p.flipbookLink)?.flipbookLink;
  const grades = gradesOf(items);
  return (
    <article className="flex flex-col overflow-hidden rounded-[24px] border border-[#001161]/10 bg-white">
      <div className="flex h-[200px] items-end justify-center gap-0 bg-[#E0E5F8] px-6 pt-6">
        {covers.length ? (
          covers.map((p, i) => (
            <img
              key={p.id}
              src={p.image}
              alt={p.name}
              loading="lazy"
              className="h-[170px] w-auto rounded-t-md object-cover shadow-[0_8px_24px_rgba(0,17,97,0.18)]"
              style={{ transform: `rotate(${(i - (covers.length - 1) / 2) * 6}deg) translateY(${i === Math.floor(covers.length / 2) ? 0 : 8}px)`, marginLeft: i ? -36 : 0, zIndex: i === Math.floor(covers.length / 2) ? 2 : 1 }}
            />
          ))
        ) : (
          <p className="self-center text-[22px] text-[#001161]/40" style={{ fontFamily: COOPER }}>{title}</p>
        )}
      </div>
      <div className="flex flex-1 flex-col gap-3 p-5">
        <div>
          <p className="text-[12px] font-bold uppercase tracking-[0.12em] text-[#001161]/45">
            {stage}
            {grades ? ` · ${grades}` : ''}
          </p>
          <h3 className="mt-1 text-[26px] leading-tight text-[#001161]" style={{ fontFamily: COOPER }}>{title}</h3>
        </div>
        {items.length ? (
          <ul className="grid gap-1 text-[14px] text-[#001161]/75">
            {items.map((p) => (
              <li key={p.id} className="flex items-baseline justify-between gap-3">
                <Link to={productDetailPath(p, all)} className="hover:underline">{shortName(p)}</Link>
                {p.note ? <span className="shrink-0 text-[12px] text-[#001161]/45">{p.note.replace(/^Dostupné\s+/i, '')}</span> : null}
              </li>
            ))}
          </ul>
        ) : null}
        {sample ? (
          <a href={sample} target="_blank" rel="noreferrer" className="mt-auto inline-flex items-center gap-2 pt-2 text-[14px] font-bold" style={{ color: VIOLET }}>
            <Eye className="h-4 w-4" /> Prolistovat ukázku
          </a>
        ) : null}
      </div>
    </article>
  );
}

/** Řada pilotáže, do které produkt patří (jen neveřejné tituly); jinak null. */
export function pilotSeriesTitleFor(p: Product | null | undefined): string | null {
  if (!p || p.unpublished !== true) return null;
  return SERIES.find((s) => s.match(p))?.title ?? null;
}

/**
 * Přihláška do pilotu. Samostatně se používá i v záložce „Pilotáž“ na stránce titulu —
 * tam přijde předvybraná řada (`presetSeries`). Na ročníky se neptáme (Vítek 30. 11. 2026).
 */
export function PilotSignupForm({ presetSeries, seriesTitles }: { presetSeries?: string | null; seriesTitles?: string[] } = {}) {
  const offered = seriesTitles ? SERIES.filter((s) => seriesTitles.includes(s.title)) : SERIES;
  const [form, setForm] = useState({ school: '', name: '', email: '', why: '', teaching: '', website: '', gdpr: false });
  const [subjects, setSubjects] = useState<string[]>(presetSeries ? [presetSeries] : []);
  const [state, setState] = useState<'idle' | 'sending' | 'done' | 'preview' | 'error'>('idle');
  const [error, setError] = useState('');

  const toggle = (list: string[], set: (v: string[]) => void, value: string) =>
    set(list.includes(value) ? list.filter((v) => v !== value) : [...list, value]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    if (!subjects.length) return setError('Vyberte aspoň jeden předmět.');
    // Vypínač: bez endpointu se nic neodesílá (akce ještě není zveřejněná).
    if (!PILOT_SIGNUP_ENDPOINT) return setState('preview');
    setState('sending');
    try {
      const res = await fetch(`https://${projectId}.supabase.co/functions/v1/${PILOT_SIGNUP_ENDPOINT}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${publicAnonKey}` },
        body: JSON.stringify({ ...form, subjects, source: window.location.pathname }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success) throw new Error(data.error || 'Odeslání se nepovedlo.');
      setState('done');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Odeslání se nepovedlo.');
      setState('error');
    }
  }

  if (state === 'done' || state === 'preview') {
    return (
      <div className="rounded-[26px] bg-white p-8 text-center text-[#001161]">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-[#6E3BF0]/15 text-[#6E3BF0]">
          <Check className="h-7 w-7" />
        </div>
        <h3 className="mt-5 text-[28px] leading-tight" style={{ fontFamily: COOPER }}>Děkujeme, ozveme se</h3>
        <p className="mx-auto mt-3 max-w-[420px] text-[15px] leading-relaxed text-[#001161]/62">
          <T>Ozveme se vám a zřídíme vám přístup do aplikace.</T>
        </p>
        {state === 'preview' ? (
          <p className="mx-auto mt-4 max-w-[420px] rounded-xl bg-[#FFE08A]/60 px-4 py-3 text-[13px] font-bold text-[#7a4b00]">
            Náhled: přihláška se nikam neodeslala, odesílání je zatím vypnuté.
          </p>
        ) : null}
      </div>
    );
  }

  const input = 'w-full rounded-xl border border-[#001161]/12 bg-white px-4 py-3 text-[15px] text-[#001161] outline-none transition focus:border-[#6E3BF0] focus:ring-2 focus:ring-[#6E3BF0]/20';
  const label = 'mb-1.5 block text-[13px] font-bold text-[#001161]/70';
  const chip = (on: boolean) =>
    `cursor-pointer select-none rounded-full border px-3.5 py-2 text-[14px] font-bold transition ${on ? 'border-[#6E3BF0] bg-[#6E3BF0] text-white' : 'border-[#001161]/15 bg-white text-[#001161]/75 hover:border-[#6E3BF0]/50'}`;

  return (
    <form onSubmit={submit} className="rounded-[26px] bg-white p-6 text-left text-[#001161] md:p-8" style={{ fontFamily: FF }}>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="sm:col-span-2">
          <span className={label}>Škola *</span>
          <input required className={input} value={form.school} onChange={(e) => setForm({ ...form, school: e.target.value })} placeholder="ZŠ …" />
        </label>
        <label>
          <span className={label}>Jméno a příjmení *</span>
          <input required className={input} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} autoComplete="name" />
        </label>
        <label>
          <span className={label}>E-mail *</span>
          <input required type="email" className={input} value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} autoComplete="email" />
        </label>
      </div>
      <fieldset className="mt-5">
        <legend className={label}>Které řady chcete pilotovat? *</legend>
        <div className="flex flex-wrap gap-2">
          {offered.map((s) => (
            <button type="button" key={s.key} aria-pressed={subjects.includes(s.title)} className={chip(subjects.includes(s.title))} onClick={() => toggle(subjects, setSubjects, s.title)}>
              {s.title}
            </button>
          ))}
        </div>
      </fieldset>
      {/* Proč chtějí pilotovat a jak předmět učí (Vítek 30. 11. 2026) — pomůže vybrat školy a doladit tituly */}
      <label className="mt-5 block">
        <span className={label}>Proč chcete nové tituly pilotovat? *</span>
        <textarea
          required
          rows={3}
          className={`${input} resize-y`}
          value={form.why}
          onChange={(e) => setForm({ ...form, why: e.target.value })}
          placeholder="Co od pilotování čekáte, co byste chtěli vyzkoušet…"
        />
      </label>
      <label className="mt-4 block">
        <span className={label}>Jak dnes výuku předmětu vnímáte?</span>
        <textarea
          rows={3}
          className={`${input} resize-y`}
          value={form.teaching}
          onChange={(e) => setForm({ ...form, teaching: e.target.value })}
          placeholder="Z čeho teď učíte, co vám funguje a co vám chybí…"
        />
      </label>
      <input type="text" name="website" tabIndex={-1} autoComplete="off" value={form.website} onChange={(e) => setForm({ ...form, website: e.target.value })} className="hidden" aria-hidden />
      <label className="mt-5 flex items-start gap-3 text-[13px] leading-relaxed text-[#001161]/60">
        <input type="checkbox" required checked={form.gdpr} onChange={(e) => setForm({ ...form, gdpr: e.target.checked })} className="mt-1 h-4 w-4 accent-[#6E3BF0]" />
        <span>Souhlasím, aby mě Vividbooks kontaktoval kvůli pilotování. Údaje použijeme jen k tomu.</span>
      </label>
      {error ? <p className="mt-3 text-[14px] font-bold text-[#c0392b]">{error}</p> : null}
      <button
        type="submit"
        disabled={state === 'sending'}
        className="mt-6 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#6E3BF0] px-6 py-4 text-[16px] font-bold text-white transition hover:bg-[#5a2fd6] disabled:opacity-60"
      >
        {state === 'sending' ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
        Přihlásit školu do pilotu
      </button>
    </form>
  );
}

function CtaLink({ label = 'Přihlásit školu', className = '' }: { label?: string; className?: string }) {
  return (
    <a href="#prihlaska" className={`inline-flex items-center justify-center gap-2 rounded-xl bg-[#6E3BF0] px-5 py-3 text-[15px] font-bold text-white shadow-sm transition hover:bg-[#5a2fd6] ${className}`}>
      {label}
      <ArrowRight className="h-4 w-4" />
    </a>
  );
}

export function PilotProgramPage() {
  const { products, isLoading } = useProducts();
  const all = (products || []) as Product[];

  const series = useMemo(
    () =>
      SERIES.map((s) => ({
        ...s,
        items: all
          // digitální učebnice dějepisu a zeměpisu jsou zatím schované (hiddenForNow v ProductsContext)
          .filter((p) => p && isNewTitle(p) && !(p as any).hiddenForNow && s.match(p))
          .sort((a, b) => a.name.localeCompare(b.name, 'cs', { numeric: true })),
      })).filter((s) => s.items.length > 0),
    [all],
  );
  // Ostatní řady (bez Zeměpisu) do obecné přihlášky; dokud se katalog načítá, nabídneme všechny.
  const otherTitles = (series.length ? series : SERIES).map((s) => s.title).filter((t) => t !== 'Zeměpis');
  const [signup, setSignup] = useState<'zemepis' | 'ostatni'>('zemepis');

  const steps: { title: string; body: React.ReactNode }[] = [
    { title: 'Přihlásíte školu', body: <T>Vyplníte krátký formulář: kdo jste, které řady vás zajímají a proč.</T> },
    { title: 'Dostanete přístup zdarma', body: <T>U Zeměpisu hned po přihlášce: online atlas a Zeměpis v aplikaci až do 30. 9. 2027. U ostatních řad vám přístup zřídíme my.</T> },
    { title: 'Učíte s novou řadou', body: <T>Lekce vám v aplikaci postupně odemykáme, Zeměpis od ledna 2027. Promítnete je v hodině, nebo si je vytisknete. Když si nebudete vědět rady, pomůžeme.</T> },
    { title: 'Řeknete nám, co zlepšit', body: <T>Občas se zeptáme, jak to ve třídě šlo: co fungovalo a co máme zlepšit.</T> },
  ];

  return (
    <div className="min-h-screen bg-white text-[#001161]" style={{ fontFamily: FF }}>
      <SEOHead title="Pilotujte s námi nové řady" path={PILOT_PROGRAM_PATH} noIndex />

      <header className="sticky top-0 z-50 border-b border-[#001161]/8 bg-white/90 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-[1200px] items-center justify-between gap-4 px-4 sm:px-6 md:px-10">
          <VividLogo />
          <nav className="hidden items-center gap-5 md:flex" aria-label="Navigace stránky">
            {[['#rady', 'Řady'], ['#podminky', 'Podmínky'], ['#jak', 'Jak to probíhá']].map(([href, text]) => (
              <a key={href} href={href} className="text-[14px] font-bold text-[#001161]/56 transition hover:text-[#001161]">{text}</a>
            ))}
          </nav>
          <CtaLink className="px-4 py-2.5 text-[13px]" />
        </div>
      </header>

      <main>
        <section className="relative mx-3 mt-3 overflow-hidden rounded-[36px] bg-[#E0E5F8] px-5 pb-16 pt-10 text-[#0F1B6B] sm:px-8 md:mx-6 md:px-12 md:pb-20 md:pt-14">
          <div className="absolute -right-28 -top-28 h-[460px] w-[460px] rounded-full bg-[#6E3BF0]/12 blur-3xl" />
          <div className="relative mx-auto max-w-[900px] text-center">
            <span className="inline-flex rounded-full bg-[#6E3BF0]/10 px-3 py-1 text-[12px] font-bold uppercase tracking-[0.14em] text-[#6E3BF0]">Pilotní školy</span>
            <h1 className="mt-5 text-[40px] leading-[1.0] tracking-[-0.035em] sm:text-[52px] md:text-[64px]" style={{ fontFamily: COOPER }}>
              Pilotujte s námi
              <br />
              <span className="text-[#6E3BF0]">nové řady Vividbooks</span>
            </h1>
            <p className="mx-auto mt-6 max-w-[640px] text-[17px] leading-relaxed text-[#0F1B6B]/70 md:text-[19px]">
              <T>Zeměpis, Dějepis, Člověk a jeho svět, Český jazyk, nová Fyzika krok za krokem a nová Chemie. Vyzkoušejte je ve třídě dřív než ostatní a pomozte nám je doladit.</T>
            </p>
            <div className="mx-auto mt-8 grid max-w-[720px] gap-3 text-left sm:grid-cols-2">
              <div className="rounded-[20px] bg-white p-5">
                <p className="text-[34px] leading-none" style={{ fontFamily: COOPER }}>Zdarma</p>
                <p className="mt-2 text-[15px] leading-snug text-[#0F1B6B]/70"><T>přístup do aplikace k pilotovaným řadám</T></p>
              </div>
              <div className="rounded-[20px] bg-white p-5">
                <p className="text-[34px] leading-none" style={{ fontFamily: COOPER }}>Zpětná vazba</p>
                <p className="mt-2 text-[15px] leading-snug text-[#0F1B6B]/70"><T>budeme od vás chtít vědět, jak se vám s titulem učí</T></p>
              </div>
            </div>
            <div className="mt-8 flex flex-wrap justify-center gap-3">
              <CtaLink />
              <a href="#rady" className="inline-flex items-center rounded-xl border border-[#0F1B6B]/15 bg-white/60 px-5 py-3 text-[15px] font-bold">Prohlédnout řady</a>
            </div>
          </div>
        </section>

        <section id="rady" className="mx-auto max-w-[1200px] scroll-mt-20 px-4 py-16 sm:px-6 md:px-10 md:py-20">
          <h2 className="text-[30px] leading-[1.08] tracking-[-0.02em] md:text-[42px]" style={{ fontFamily: COOPER }}>Které řady můžete pilotovat</h2>
          <p className="mt-3 max-w-[640px] text-[16px] leading-relaxed text-[#001161]/64">
            <T>Každá řada propojuje tištěný pracovní sešit s materiály v aplikaci pro stejné téma. Ukázku si prolistujete hned.</T>
          </p>
          {isLoading && !all.length ? (
            <p className="mt-8 text-[#001161]/60">Načítám řady…</p>
          ) : (
            <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {series.map((s) => <SeriesCard key={s.key} title={s.title} stage={s.stage} items={s.items} all={all} />)}
            </div>
          )}
        </section>

        <section id="podminky" className="scroll-mt-20 bg-[#F6F7FB] px-4 py-16 sm:px-6 md:px-10 md:py-20">
          <div className="mx-auto grid max-w-[1200px] gap-8 lg:grid-cols-2">
            <div>
              <h2 className="text-[30px] leading-[1.08] tracking-[-0.02em] md:text-[42px]" style={{ fontFamily: COOPER }}>Co dostanete</h2>
              <ul className="mt-6 grid gap-4 text-[16px] leading-relaxed">
                <li className="flex gap-3"><Check className="mt-1 h-5 w-5 shrink-0 text-[#03CA90]" /><span><b>Přístup do aplikace zdarma</b> <T>k pilotovaným řadám na</T> <a href={APP_URL} className="underline">nove.vividbooks.com</a>. <T>U Zeměpisu i s online atlasem až do 30. 9. 2027. Školy, které Vividbooks zatím nemají, dostanou k tomu měsíc celé aplikace.</T></span></li>
                <li className="flex gap-3"><Check className="mt-1 h-5 w-5 shrink-0 text-[#03CA90]" /><span><b>Lekce dřív než ostatní:</b> <T>v aplikaci je postupně odemykáme, Zeměpis od ledna 2027. Vytisknete si je a vyzkoušíte v hodině. Kdy vyjde tištěný sešit, vidíte u každého titulu výše.</T></span></li>
                <li className="flex gap-3"><Check className="mt-1 h-5 w-5 shrink-0 text-[#03CA90]" /><span><b>Webináře s autory zdarma:</b> <Link to="/webinar/predstaveni-zemepisu-od-vividbooks" className="underline">24. 2. 2027</Link> <T>Regionální zeměpis (Adam Čermák) a</T> <Link to="/webinar/predstaveni-obecneho-zemepisu" className="underline">14. 4. 2027</Link> <T>Obecný zeměpis (Tomáš Měkota), vždy v 18:00. S čímkoli dalším pomůžeme na</T> <a href="mailto:hello@vividbooks.com" className="underline">hello@vividbooks.com</a>.</span></li>
              </ul>
            </div>
            <div>
              <h2 className="text-[30px] leading-[1.08] tracking-[-0.02em] md:text-[42px]" style={{ fontFamily: COOPER }}>Co od vás potřebujeme</h2>
              <ul className="mt-6 grid gap-4 text-[16px] leading-relaxed">
                <li><b>Zpětnou vazbu:</b> <T>občas se zeptáme, jak to ve třídě šlo, co fungovalo a co máme zlepšit.</T></li>
                <li><b>Nic víc:</b> <T>žádné platby ani automatické prodloužení. Po skončení pilotu se přístup sám vypne.</T></li>
              </ul>
            </div>
          </div>
        </section>

        <section id="jak" className="mx-auto max-w-[1200px] scroll-mt-20 px-4 py-16 sm:px-6 md:px-10 md:py-20">
          <h2 className="text-[30px] leading-[1.08] tracking-[-0.02em] md:text-[42px]" style={{ fontFamily: COOPER }}>Jak to probíhá</h2>
          <ol className="mt-8 grid gap-4 md:grid-cols-4">
            {steps.map((s, i) => (
              <li key={s.title} className="rounded-[20px] border border-[#001161]/10 p-5">
                <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#6E3BF0]/12 text-[15px] font-bold text-[#6E3BF0]">{i + 1}</span>
                <h3 className="mt-3 text-[17px] font-bold leading-snug">{s.title}</h3>
                <p className="mt-2 text-[14px] leading-relaxed text-[#001161]/65">{s.body}</p>
              </li>
            ))}
          </ol>
        </section>

        <section id="prihlaska" className="scroll-mt-20 bg-[#0F1B6B] px-4 py-16 sm:px-6 md:px-10 md:py-20">
          <div className="mx-auto grid max-w-[1100px] items-start gap-10 lg:grid-cols-[0.9fr_1.1fr]">
            <div className="text-white">
              <h2 className="text-[32px] leading-[1.05] tracking-[-0.02em] md:text-[46px]" style={{ fontFamily: COOPER }}>Přihlaste svou školu</h2>
              <p className="mt-4 max-w-[440px] text-[17px] leading-relaxed text-white/75">
                <T>U Zeměpisu vyplníte přihlášku jednou a přístup máte hned. Stačí nechat zaškrtnuté „Chci pilotovat nový Vividbooks Zeměpis“. Pokud už vaše škola Vividbooks má, najdete Atlas a Zeměpis rovnou ve svém účtu.</T>
              </p>
              <p className="mt-4 max-w-[440px] text-[15px] leading-relaxed text-white/60">
                <T>U ostatních řad se vám po přihlášce ozveme a přístup zřídíme.</T>
              </p>
              <p className="mt-6 text-[14px] text-white/60">
                <T>Dotazy:</T> <a href="mailto:hello@vividbooks.com" className="underline">hello@vividbooks.com</a>
              </p>
            </div>
            <div>
              <div className="mb-4 inline-flex rounded-full bg-white/10 p-1" role="tablist" aria-label="Řada k pilotování">
                {([['zemepis', 'Zeměpis'], ['ostatni', 'Ostatní řady']] as const).map(([key, text]) => (
                  <button
                    key={key}
                    type="button"
                    role="tab"
                    aria-selected={signup === key}
                    onClick={() => setSignup(key)}
                    className={`rounded-full px-4 py-2 text-[14px] font-bold transition ${signup === key ? 'bg-white text-[#0F1B6B]' : 'text-white/75 hover:text-white'}`}
                  >
                    {text}
                  </button>
                ))}
              </div>
              {signup === 'zemepis' ? (
                <Suspense fallback={<div className="rounded-[26px] bg-white p-8 text-[#001161]/60">Načítám přihlášku…</div>}>
                  <AtlasForm />
                </Suspense>
              ) : (
                <PilotSignupForm seriesTitles={otherTitles} />
              )}
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}

export default PilotProgramPage;
