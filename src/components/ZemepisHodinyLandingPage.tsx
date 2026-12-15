/**
 * 5 hotových datových hodin zeměpisu — lead magnet (T-574).
 *
 * Neveřejná stránka (noindex, mimo menu, odkaz jen z kampaní s utm). 4 pole (jméno, e-mail, škola
 * s našeptávačem z Kabinetu, co učím) a souhlas. Hned po odeslání stažení PDF s hodinami — nikdy odmítnutí,
 * na hodiny žádný kód není potřeba. Kontakt jde přes kabinet-trial/lead (magnet `zemepis-hodiny`) do Kabinetu:
 * osoba do registru, zdroj (UTM, vstupní stránka, odkazující web) a úkol „Ozvat se“ obchodníkovi školy přes
 * frontu CRM. Druhý krok: Atlas a Zeměpis zdarma do září 2027 na /atlas-zdarma (tam kód školy až po ověření).
 */
import React, { useState } from 'react';
import { Link } from 'react-router';
import { ArrowRight, CheckCircle2, Download, Loader2 } from 'lucide-react';
import { SEOHead } from './SEOHead';
import { SchoolField, VividLogo } from './AtlasZdarmaLandingPage';
import { formatTypography } from '../utils/formatTypography';
import { isValidEmailFormat, EMAIL_FORMAT_HINT_CS } from '../utils/emailValidation';
import { projectId, publicAnonKey } from '../utils/supabase/info';
import { visitSourceFields } from '../utils/marketingTouchpoints';
import { trackWebEvent } from '../utils/webAnalytics';

const FF = "'Fenomen Sans', sans-serif";
const COOPER = "'Cooper Light', serif";
const BLUE = '#001161';
const SCREEN = '#1e2533';
const VIOLET = '#7c3aed';
export const ZEMEPIS_HODINY_PATH = '/zemepis-hodiny-k3p9';
export const ZEMEPIS_HODINY_PDF = '/kampane/zemepis/5-datovych-hodin-zemepisu.pdf';
const ATLAS_ZDARMA = '/atlas-zdarma?utm_source=web&utm_medium=zemepis-hodiny&utm_campaign=atlas-zdarma';
const ATLAS = 'https://nove.vividbooks.com/atlas';
const KABINET_TRIAL_FN = `https://${projectId}.supabase.co/functions/v1/kabinet-trial`;
const MAGNET = 'zemepis-hodiny';

const TEACHING: { value: string; label: string }[] = [
  { value: 'zemepis', label: 'zeměpis na 2. stupni' },
  { value: 'vlastiveda', label: 'vlastivědu na 1. stupni' },
  { value: 'jiny-2', label: 'jiný předmět na 2. stupni' },
  { value: 'vedeni', label: 'vedu školu / metodik' },
];

/** Pět hodin: otázka, mapy v Atlasu (id tématu pro odkaz /atlas?tema=…) a na co žáci přijdou. */
const HODINY: { q: string; maps: [string, string][]; finding: string }[] = [
  {
    q: 'Proč se v Nigeru rodí víc dětí než v Česku?',
    maps: [['Plodnost', 'fertility-rate'], ['Děti do 14 let', 'children-share'], ['Úmrtnost dětí do 5 let', 'under-five-mortality'], ['Gramotnost', 'literacy-rate']],
    finding: 'Kde umírá víc malých dětí a méně lidí chodí do školy, rodí se víc dětí.',
  },
  {
    q: 'Kde na světě ubývá lesů a proč?',
    maps: [['Lesnatost', 'forest-area'], ['Chráněná území', 'protected-areas'], ['HDP na obyvatele', 'gdp-per-capita'], ['Zalidnění', 'population-density']],
    finding: 'Les mizí hlavně tam, kde roste počet lidí a potřeba půdy. Jak je na tom Evropa?',
  },
  {
    q: 'Proč dnes Češi žijí déle než jejich prarodiče?',
    maps: [['Střední délka života', 'life-expectancy'], ['Kojenecká úmrtnost', 'infant-mortality'], ['HDP na obyvatele', 'gdp-per-capita']],
    finding: 'Vývoj od roku 1960 žáci přehrají na mapě jako film: medicína, méně úmrtí dětí, bohatství.',
  },
  {
    q: 'Proč se lidé stěhují do měst?',
    maps: [['Urbanizace', 'urban-population'], ['Zalidnění', 'population-density'], ['Saldo migrace', 'net-migration']],
    finding: 'Práce a škola ve městech; odkud lidé ze světa odcházejí a kam.',
  },
  {
    q: 'Kdo nejvíc přispívá ke změně klimatu?',
    maps: [['Emise CO₂ na obyvatele', 'co2-per-capita'], ['Počet obyvatel', 'total-population'], ['Obnovitelné zdroje', 'renewable-energy']],
    finding: 'Na obyvatele vychází svět jinak než za celý stát. A kde je čistá energie?',
  },
];

const INPUT =
  'w-full rounded-xl border border-[#001161]/15 bg-white px-4 py-3.5 text-[16px] text-[#001161] outline-none transition placeholder:text-[#001161]/40 focus:border-[#7c3aed] focus:ring-2 focus:ring-[#7c3aed]/15';

function T({ children }: { children: string }) {
  return <>{formatTypography(children)}</>;
}

function Hero() {
  return (
    <section className="relative mx-3 mt-3 overflow-hidden rounded-[36px] px-5 pb-14 pt-10 text-white sm:px-8 md:mx-6 md:px-12 md:pb-16 md:pt-12" style={{ background: SCREEN }}>
      <div className="relative mx-auto grid max-w-[1200px] items-center gap-10 lg:grid-cols-[1.15fr_0.85fr]">
        <div className="text-center lg:text-left">
          <span className="inline-flex rounded-full bg-[#32f4ab]/15 px-3 py-1 text-[12px] font-bold uppercase tracking-[0.14em] text-[#32f4ab]" style={{ fontFamily: FF }}>
            5 hodin zeměpisu zdarma
          </span>
          <h1 className="mt-5 text-[36px] leading-[1.04] tracking-[-0.03em] text-white sm:text-[48px] md:text-[54px]" style={{ fontFamily: COOPER }}>
            <T>Zítřejší hodina zeměpisu je hotová.</T>
            <br />
            <span className="text-[#a78bfa]">
              <T>Žáci na odpověď přijdou sami z dat.</T>
            </span>
          </h1>
          <p className="mx-auto mt-5 max-w-[560px] text-[17px] leading-relaxed text-white/75 md:text-[19px] lg:mx-0" style={{ fontFamily: FF }}>
            <T>5 hodin na otázkách, které žáky zajímají. Stačí projektor.</T>
          </p>
          <div className="mt-7 flex flex-wrap justify-center gap-3 lg:justify-start">
            <a href="#hodiny-na-email" className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#32f4ab] px-6 py-3.5 text-[16px] font-bold text-[#001161] transition hover:bg-[#5ff7bf]" style={{ fontFamily: FF }}>
              Poslat hodiny na e‑mail <ArrowRight className="h-4 w-4" />
            </a>
          </div>
          <p className="mx-auto mt-6 max-w-[560px] text-[14px] leading-relaxed text-white/55 lg:mx-0" style={{ fontFamily: FF }}>
            <T>Každá hodina: list A4 pro žáky (otázka, tip předem, úkoly nad mapami, závěr vlastními slovy) a strana pro učitele s průběhem na 45 minut.</T>
          </p>
        </div>
        <img src="/kampane/zemepis/hodina-1.png" alt="Ukázka listu: Proč se v Nigeru rodí víc dětí než v Česku?" width={1191} height={1684} className="mx-auto w-full max-w-[380px] rotate-[1.5deg] rounded-[14px] shadow-[0_24px_60px_rgba(0,0,0,0.45)]" />
      </div>
    </section>
  );
}

function HodinySection() {
  return (
    <section className="px-4 py-16 sm:px-6 md:px-12 md:py-20">
      <div className="mx-auto max-w-[1100px]">
        <p className="text-[12px] font-bold uppercase tracking-[0.14em] text-[#7c3aed]" style={{ fontFamily: FF }}>
          Co dostanete
        </p>
        <h2 className="mt-2 text-[30px] leading-[1.08] tracking-[-0.02em] text-[#001161] md:text-[42px]" style={{ fontFamily: COOPER }}>
          Pět otázek, pět hodin
        </h2>
        <ol className="mt-8 grid gap-4">
          {HODINY.map((h, i) => (
            <li key={h.q} className="grid gap-3 rounded-[20px] border border-[#001161]/10 bg-white p-5 md:grid-cols-[48px_1fr] md:p-6" style={{ fontFamily: FF }}>
              <span className="grid h-10 w-10 place-items-center rounded-full bg-[#001161] text-[17px] font-bold text-white">{i + 1}</span>
              <div>
                <h3 className="text-[20px] font-bold leading-snug text-[#001161]">
                  <T>{h.q}</T>
                </h3>
                <p className="mt-1.5 text-[15px] leading-relaxed text-[#001161]/70">
                  <T>{h.finding}</T>
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  {h.maps.map(([label, tema]) => (
                    <a
                      key={tema}
                      href={`${ATLAS}?tema=${tema}`}
                      target="_blank"
                      rel="noreferrer"
                      className="rounded-full bg-[#ede9fe] px-3 py-1 text-[13px] font-semibold text-[#5b21b6] transition hover:bg-[#ddd6fe]"
                    >
                      {label}
                    </a>
                  ))}
                </div>
              </div>
            </li>
          ))}
        </ol>
        <p className="mt-5 text-[14px] leading-relaxed text-[#001161]/60" style={{ fontFamily: FF }}>
          <T>Mapy jsou z Atlasu světa Vividbooks (data Světové banky, vývoj od roku 1960). Otevřete je s účtem Vividbooks; Atlas a Zeměpis mají školy zdarma do září 2027.</T>
        </p>
      </div>
    </section>
  );
}

function LeadForm() {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [schoolName, setSchoolName] = useState('');
  const [ico, setIco] = useState('');
  const [teaching, setTeaching] = useState('');
  const [consent, setConsent] = useState(false);
  const [website, setWebsite] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return setError('Vyplňte prosím jméno a příjmení.');
    if (!isValidEmailFormat(email.trim())) return setError(EMAIL_FORMAT_HINT_CS);
    if (!schoolName.trim()) return setError('Vyplňte prosím školu.');
    if (!teaching) return setError('Vyberte prosím, co učíte.');
    if (!consent) return setError('Potřebujeme váš souhlas se zpracováním osobních údajů.');
    setSubmitting(true);
    setError('');
    try {
      const res = await fetch(`${KABINET_TRIAL_FN}/lead`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${publicAnonKey}` },
        body: JSON.stringify({
          ...visitSourceFields(),
          magnet: MAGNET,
          name: name.trim(),
          email: email.trim(),
          schoolName: schoolName.trim(),
          ico,
          teaching,
          consent: true,
          page: window.location.pathname,
          website,
        }),
      });
      const data = (await res.json().catch(() => null)) as { ok?: boolean; error?: string } | null;
      if (!res.ok || !data?.ok) throw new Error(data?.error || `Odeslání se nepovedlo (HTTP ${res.status}).`);
      trackWebEvent({ event: 'lead_submit', path: window.location.pathname, props: { magnet: MAGNET, teaching } });
      setDone(true);
    } catch (err) {
      setError(`${err instanceof Error ? err.message : 'Odeslání se nepovedlo.'} Zkuste to prosím znovu, nebo napište na hello@vividbooks.com.`);
    } finally {
      setSubmitting(false);
    }
  };

  if (done) {
    return (
      <div className="rounded-[24px] border border-green-200 bg-[#F0FDF4] p-7 md:p-9" style={{ fontFamily: FF }}>
        <CheckCircle2 className="h-11 w-11 text-green-500" />
        <h3 className="mt-3 text-[26px] font-bold text-[#001161]">Hotovo. Hodiny máte v e‑mailu a tady.</h3>
        <p className="mt-2 text-[16px] leading-relaxed text-[#001161]/70">
          <T>Všech 5 listů pro žáky i strany pro učitele jsou v jednom PDF.</T>
        </p>
        <a
          href={ZEMEPIS_HODINY_PDF}
          download
          className="mt-5 inline-flex items-center gap-2 rounded-xl bg-[#0F1B6B] px-6 py-3.5 text-[16px] font-bold text-white transition hover:bg-[#1a2a8a]"
          onClick={() => trackWebEvent({ event: 'lead_download', path: window.location.pathname, props: { magnet: MAGNET } })}
        >
          <Download className="h-5 w-5" /> Stáhnout 5 hodin (PDF)
        </a>
        <div className="mt-7 rounded-[18px] bg-white p-5">
          <p className="text-[16px] font-bold text-[#001161]">
            <T>Chcete to se třídou celý rok?</T>
          </p>
          <p className="mt-1 text-[15px] leading-relaxed text-[#001161]/70">
            <T>Zeměpis a Atlas světa máte zdarma do září 2027.</T>
          </p>
          <Link to={ATLAS_ZDARMA} className="mt-3 inline-flex items-center gap-1.5 text-[15px] font-bold text-[#7c3aed] hover:underline">
            Odemknout Atlas a Zeměpis <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="grid gap-4 rounded-[24px] border border-[#001161]/10 bg-white p-6 shadow-[0_18px_50px_rgba(0,17,97,0.08)] sm:p-8" noValidate>
      <input className={INPUT} placeholder="Jméno a příjmení *" autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} />
      <input className={INPUT} placeholder="E-mail *" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
      <SchoolField
        schoolName={schoolName}
        ico={ico}
        onChange={(n, i) => {
          setSchoolName(n);
          setIco(i);
        }}
      />
      <fieldset>
        <legend className="mb-2 text-[15px] font-bold text-[#001161]" style={{ fontFamily: FF }}>
          Učím *
        </legend>
        <div className="flex flex-wrap gap-2">
          {TEACHING.map((t) => (
            <button
              key={t.value}
              type="button"
              aria-pressed={teaching === t.value}
              onClick={() => setTeaching(t.value)}
              className={`rounded-full border px-4 py-2.5 text-[15px] transition ${teaching === t.value ? 'border-[#7c3aed] bg-[#7c3aed] text-white' : 'border-[#001161]/20 bg-white text-[#001161] hover:border-[#001161]/40'}`}
              style={{ fontFamily: FF }}
            >
              {t.label}
            </button>
          ))}
        </div>
      </fieldset>
      {/* Skryté pole proti robotům. */}
      <input type="text" name="website" tabIndex={-1} autoComplete="off" value={website} onChange={(e) => setWebsite(e.target.value)} className="hidden" aria-hidden="true" />
      <label className="mt-1 flex cursor-pointer items-start gap-3" style={{ fontFamily: FF }}>
        <input type="checkbox" className="mt-1 h-4 w-4 accent-[#7c3aed]" checked={consent} onChange={(e) => setConsent(e.target.checked)} />
        <span className="text-[13px] leading-snug text-[#001161]/65">
          Souhlasím se{' '}
          <a href="/kontakt" target="_blank" rel="noreferrer" className="underline">
            zpracováním osobních údajů
          </a>{' '}
          pro zaslání hodin a nabídky materiálů Vividbooks. *
        </span>
      </label>
      {error ? (
        <p className="rounded-[12px] bg-red-50 px-4 py-3 text-[14px] text-red-700" style={{ fontFamily: FF }}>
          {error}
        </p>
      ) : null}
      <button
        type="submit"
        disabled={submitting}
        className="mt-1 inline-flex items-center justify-center gap-2 rounded-xl bg-[#0F1B6B] px-6 py-4 text-[16px] font-bold text-white transition hover:bg-[#1a2a8a] disabled:opacity-60"
        style={{ fontFamily: FF }}
      >
        {submitting ? <Loader2 className="h-5 w-5 animate-spin" /> : null}
        Poslat hodiny na e‑mail
      </button>
    </form>
  );
}

function FormSection() {
  return (
    <section id="hodiny-na-email" className="scroll-mt-20 bg-[#f5f3ff] px-4 py-16 sm:px-6 md:px-12 md:py-20">
      <div className="mx-auto grid max-w-[1100px] items-start gap-10 lg:grid-cols-[0.9fr_1.1fr] lg:gap-14">
        <div className="pt-2" style={{ fontFamily: FF }}>
          <h2 className="text-[30px] leading-[1.08] tracking-[-0.02em] text-[#001161] md:text-[40px]" style={{ fontFamily: COOPER }}>
            Hodiny hned, zdarma
          </h2>
          <p className="mt-4 text-[17px] leading-relaxed text-[#001161]/75">
            <T>Vyplňte čtyři údaje: PDF se všemi pěti hodinami vám pošleme e‑mailem a hned si ho můžete i stáhnout. Žádný kód ani registrace do aplikace.</T>
          </p>
        </div>
        <LeadForm />
      </div>
    </section>
  );
}

function NextStepSection() {
  return (
    <section className="mx-3 mb-3 rounded-[36px] px-5 py-14 text-center text-white sm:px-8 md:mx-6 md:py-16" style={{ background: SCREEN, fontFamily: FF }}>
      <h2 className="mx-auto max-w-[760px] text-[28px] leading-[1.1] md:text-[38px]" style={{ fontFamily: COOPER }}>
        <T>Chcete to se třídou celý rok?</T>
      </h2>
      <p className="mx-auto mt-3 max-w-[600px] text-[17px] text-white/70">
        <T>Zeměpis a Atlas světa máte zdarma do září 2027.</T>
      </p>
      <Link to={ATLAS_ZDARMA} className="mt-6 inline-flex items-center gap-2 rounded-xl bg-white px-6 py-3.5 text-[16px] font-bold text-[#1e2533] transition hover:bg-white/85">
        Atlas a Zeměpis zdarma <ArrowRight className="h-4 w-4" />
      </Link>
    </section>
  );
}

export function ZemepisHodinyLandingPage() {
  return (
    <div className="min-h-screen bg-white">
      <SEOHead
        title="5 hotových hodin zeměpisu zdarma"
        description="Zítřejší hodina zeměpisu je hotová. Žáci na odpověď přijdou sami z dat: 5 hodin na otázkách, které žáky zajímají, s mapami z Atlasu světa. Stačí projektor."
        path={ZEMEPIS_HODINY_PATH}
        image="/kampane/zemepis/hodina-1.png"
        imageAlt="List hodiny zeměpisu: Proč se v Nigeru rodí víc dětí než v Česku?"
        noIndex
      />
      <header className="bg-white">
        <div className="mx-auto flex h-16 max-w-[1200px] items-center justify-between px-4 sm:px-6 md:px-10">
          <VividLogo color={BLUE} />
          <a href="#hodiny-na-email" className="text-[15px] font-bold text-[#7c3aed]" style={{ fontFamily: FF }}>
            Poslat hodiny na e‑mail →
          </a>
        </div>
      </header>
      <main>
        <Hero />
        <HodinySection />
        <FormSection />
        <NextStepSection />
      </main>
      <footer className="bg-[#001161] px-4 py-8 text-center text-[14px] text-white/70" style={{ fontFamily: FF }}>
        Vividbooks s.r.o. ·{' '}
        <a href="mailto:hello@vividbooks.com" className="underline hover:text-white">
          hello@vividbooks.com
        </a>
      </footer>
    </div>
  );
}
