/**
 * Písanka online — přístup za e-mail (lead magnet, T-573; Vítek 15. 12.: hodnota = přístup do Písanky online).
 *
 * Neveřejná stránka (noindex, odkaz jen z tlačítka v Písance na /pisanka-online/): 4 pole (jméno, e-mail,
 * škola s našeptávačem z Kabinetu, co učím) a souhlas. Hned po odeslání se celá Písanka online odemkne na tomto
 * zařízení (localStorage `vb_pisanka_pristup`, zámek je v /pisanka-online/vb-web.js; bez e-mailu jen ukázka M, A, L). Kontakt jde přes kabinet-trial/lead do Kabinetu: osoba do registru a úkol „Ozvat se“ obchodníkovi
 * školy přes frontu CRM; zdroj návštěvy (UTM, vstupní stránka, odkazující web) jde s ním. Rodič obchodníkovi
 * nejde, dostane odkaz na písanky v e-shopu. Kód školy ani přístup do aplikace Vividbooks stránka nedává.
 */
import React, { useState } from 'react';
import { Link } from 'react-router';
import { CheckCircle2, Loader2, PenLine } from 'lucide-react';
import { SEOHead } from './SEOHead';
import { SchoolField, VividLogo } from './AtlasZdarmaLandingPage';
import { formatTypography } from '../utils/formatTypography';
import { isValidEmailFormat, EMAIL_FORMAT_HINT_CS } from '../utils/emailValidation';
import { projectId, publicAnonKey } from '../utils/supabase/info';
import { visitSourceFields } from '../utils/marketingTouchpoints';
import { trackWebEvent } from '../utils/webAnalytics';

const FF = "'Fenomen Sans', sans-serif";
const NAVY = '#0b0b6b';
const INDIGO = '#4f46e5';
const CREAM = '#fefbe8';
export const PISANKA_FORM_PATH = '/pisanka-zdarma-v5k8';
const PISANKA_APP = '/pisanka-online/';
/** Odemčení Písanky na zařízení — stejný klíč čte zámek ve /pisanka-online/vb-web.js. */
const ACCESS_KEY = 'vb_pisanka_pristup';
/** Kam se vrátit po odeslání: obrazovka Písanky, ze které učitel přišel (?z=/pisanka-online/?pismo=…). */
function returnUrl(): string {
  try {
    const z = new URLSearchParams(window.location.search).get('z') || '';
    if (z.startsWith('/pisanka-online/')) return z;
  } catch {
    /* bez adresy jdeme na úvod Písanky */
  }
  return PISANKA_APP;
}
const ESHOP_URL = '/predmet/cesky-jazyk';
const KABINET_TRIAL_FN = `https://${projectId}.supabase.co/functions/v1/kabinet-trial`;

const TEACHING: { value: string; label: string }[] = [
  { value: 'pripravna', label: 'přípravná třída' },
  { value: '1', label: '1. třída' },
  { value: '2', label: '2. třída' },
  { value: 'jine', label: 'jiný ročník / vedení školy' },
  { value: 'specped', label: 'speciální pedagog / asistent' },
  { value: 'rodic', label: 'jsem rodič' },
];

const INPUT =
  'w-full rounded-xl border border-[#0b0b6b]/15 bg-white px-4 py-3.5 text-[16px] text-[#0b0b6b] outline-none transition placeholder:text-[#0b0b6b]/40 focus:border-[#4f46e5] focus:ring-2 focus:ring-[#4f46e5]/15';

function T({ children }: { children: string }) {
  return <>{formatTypography(children)}</>;
}

function Hero() {
  return (
    <section className="px-4 pt-6 sm:px-6 md:px-10">
      <div className="mx-auto grid max-w-[1200px] items-center gap-8 rounded-[28px] px-6 py-10 md:grid-cols-[1.1fr_1fr] md:px-12 md:py-14" style={{ background: CREAM }}>
        <div>
          <p className="mb-3 text-[14px] font-bold uppercase tracking-wide text-[#4f46e5]" style={{ fontFamily: FF }}>
            Písanka online · zdarma
          </p>
          <h1 className="text-[32px] font-semibold leading-[1.12] sm:text-[42px]" style={{ fontFamily: FF, color: NAVY }}>
            <T>Ukažte dětem, jak se písmeno píše, a vytiskněte list přesně pro to, které potřebuje.</T>
          </h1>
          <p className="mt-5 max-w-[560px] text-[18px] leading-relaxed text-[#0b0b6b]/75" style={{ fontFamily: FF }}>
            <T>Celá Písanka online zdarma za e-mail: všechna písmena vázaného i nevázaného písma, hry a tisk listů. Na projektoru přehrajete tah písmene, pak vytisknete list. Bez přihlašování.</T>
          </p>
          <div className="mt-7 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
            <a href="#pristup" className="rounded-xl px-6 py-4 text-center text-[16px] font-bold text-white transition hover:opacity-90" style={{ fontFamily: FF, background: INDIGO }}>
              Otevřít celou Písanku zdarma
            </a>
            <a href={PISANKA_APP} className="rounded-xl border border-[#0b0b6b]/20 bg-white px-6 py-4 text-center text-[16px] font-bold transition hover:border-[#0b0b6b]/40" style={{ fontFamily: FF, color: NAVY }}>
              Vyzkoušet ukázku
            </a>
          </div>
        </div>
        <img src="/kampane/pisanka/sesity.jpg" alt="Písanky, Čáranka a Čárymáry od Vividbooks" className="w-full rounded-[20px]" width={920} height={440} />
      </div>
    </section>
  );
}

function HowItWorks() {
  const steps = [
    ['1', 'Vyberte písmeno.'],
    ['2', 'Děti sledují, jak se píše, a zkusí ho prstem ve vzduchu.'],
    ['3', 'Vytiskněte list tomu, kdo ho potřebuje ještě jednou.'],
  ];
  return (
    <section className="px-4 py-12 sm:px-6 md:px-10">
      <div className="mx-auto max-w-[1200px]">
        <h2 className="text-[26px] font-semibold sm:text-[30px]" style={{ fontFamily: FF, color: NAVY }}>
          Jak to funguje
        </h2>
        <ol className="mt-6 grid gap-4 md:grid-cols-3">
          {steps.map(([n, text]) => (
            <li key={n} className="flex gap-4 rounded-[20px] border border-[#0b0b6b]/10 bg-white p-6">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-[18px] font-bold text-white" style={{ background: INDIGO, fontFamily: FF }}>
                {n}
              </span>
              <span className="pt-1.5 text-[17px] leading-snug text-[#0b0b6b]/85" style={{ fontFamily: FF }}>
                <T>{text}</T>
              </span>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

type Done = { parent: boolean };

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
  const [done, setDone] = useState<Done | null>(null);
  const parent = teaching === 'rodic';

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return setError('Vyplňte prosím jméno a příjmení.');
    if (!isValidEmailFormat(email.trim())) return setError(EMAIL_FORMAT_HINT_CS);
    if (!teaching) return setError('Vyberte prosím, co učíte.');
    if (!parent && !schoolName.trim()) return setError('Vyplňte prosím školu.');
    if (!consent) return setError('Potřebujeme váš souhlas se zpracováním osobních údajů.');
    setSubmitting(true);
    setError('');
    try {
      const src = visitSourceFields();
      const res = await fetch(`${KABINET_TRIAL_FN}/lead`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${publicAnonKey}` },
        body: JSON.stringify({
          ...src,
          magnet: 'pisanka',
          name: name.trim(),
          email: email.trim(),
          schoolName: parent ? null : schoolName.trim(),
          ico: parent ? null : ico,
          teaching,
          consent: true,
          page: window.location.pathname,
          website,
        }),
      });
      const data = (await res.json().catch(() => null)) as { ok?: boolean; error?: string } | null;
      if (!res.ok || !data?.ok) throw new Error(data?.error || `Odeslání se nepovedlo (HTTP ${res.status}).`);
      trackWebEvent({ event: 'lead_submit', path: window.location.pathname, props: { magnet: 'pisanka', teaching } });
      try {
        localStorage.setItem(ACCESS_KEY, JSON.stringify({ at: new Date().toISOString(), via: 'formular' }));
      } catch {
        /* bez úložiště (anonymní okno) — odkaz níže odemkne parametrem ?pristup=1 */
      }
      setDone({ parent });
    } catch (err) {
      setError(`${err instanceof Error ? err.message : 'Odeslání se nepovedlo.'} Zkuste to prosím znovu, nebo napište na hello@vividbooks.com.`);
    } finally {
      setSubmitting(false);
    }
  };

  if (done) {
    return (
      <div className="rounded-[24px] border border-[#0b0b6b]/10 bg-white p-6 sm:p-8" style={{ fontFamily: FF }}>
        <CheckCircle2 className="h-10 w-10 text-emerald-600" />
        <h3 className="mt-3 text-[24px] font-semibold" style={{ color: NAVY }}>
          Hotovo, Písanku máte otevřenou
        </h3>
        <p className="mt-2 text-[16px] leading-relaxed text-[#0b0b6b]/75">
          <T>Všechna písmena, hry i tisk listů máte na tomto zařízení odemčené. Vyberte písmeno a pusťte dětem, jak se píše.</T>
        </p>
        <a
          href={`${returnUrl()}${returnUrl().includes('?') ? '&' : '?'}pristup=1`}
          className="mt-5 inline-flex items-center gap-2 rounded-xl px-6 py-4 text-[16px] font-bold text-white transition hover:opacity-90"
          style={{ background: INDIGO }}
          onClick={() => trackWebEvent({ event: 'lead_open', path: window.location.pathname, props: { magnet: 'pisanka' } })}
        >
          <PenLine className="h-5 w-5" />
          Otevřít Písanku online
        </a>
        {done.parent ? (
          <p className="mt-6 text-[15px] leading-relaxed text-[#0b0b6b]/70">
            <T>Na celý rok: písanky, čáranky a Čárymáry najdete v</T>{' '}
            <Link to={ESHOP_URL} className="font-bold underline">
              e-shopu
            </Link>
            .
          </p>
        ) : (
          <p className="mt-6 text-[15px] leading-relaxed text-[#0b0b6b]/70">
            <T>Na celý rok: písanky, čáranky a Čárymáry pro celou třídu najdete u</T>{' '}
            <Link to={ESHOP_URL} className="font-bold underline">
              Českého jazyka
            </Link>
            .
          </p>
        )}
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="grid gap-4 rounded-[24px] border border-[#0b0b6b]/10 bg-white p-6 sm:p-8" noValidate>
      <input className={INPUT} placeholder="Jméno a příjmení *" autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} />
      <input className={INPUT} placeholder="E-mail *" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
      <fieldset>
        <legend className="mb-2 text-[15px] font-bold" style={{ fontFamily: FF, color: NAVY }}>
          Co učíte? *
        </legend>
        <div className="flex flex-wrap gap-2">
          {TEACHING.map((t) => (
            <button
              key={t.value}
              type="button"
              aria-pressed={teaching === t.value}
              onClick={() => setTeaching(t.value)}
              className={`rounded-full border px-4 py-2.5 text-[15px] transition ${teaching === t.value ? 'border-[#4f46e5] bg-[#4f46e5] text-white' : 'border-[#0b0b6b]/20 bg-white text-[#0b0b6b] hover:border-[#0b0b6b]/40'}`}
              style={{ fontFamily: FF }}
            >
              {t.label}
            </button>
          ))}
        </div>
      </fieldset>
      {parent ? null : (
        <SchoolField
          schoolName={schoolName}
          ico={ico}
          onChange={(n, i) => {
            setSchoolName(n);
            setIco(i);
          }}
        />
      )}
      {/* Skryté pole proti robotům. */}
      <input type="text" name="website" tabIndex={-1} autoComplete="off" value={website} onChange={(e) => setWebsite(e.target.value)} className="hidden" aria-hidden="true" />
      <label className="mt-1 flex cursor-pointer items-start gap-3" style={{ fontFamily: FF }}>
        <input type="checkbox" className="mt-1 h-4 w-4 accent-[#4f46e5]" checked={consent} onChange={(e) => setConsent(e.target.checked)} />
        <span className="text-[13px] leading-snug text-[#0b0b6b]/65">
          Souhlasím se{' '}
          <a href="/kontakt" target="_blank" rel="noreferrer" className="underline">
            zpracováním osobních údajů
          </a>{' '}
          pro zpřístupnění Písanky a nabídku materiálů Vividbooks. *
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
        className="mt-1 inline-flex items-center justify-center gap-2 rounded-xl px-6 py-4 text-[16px] font-bold text-white transition hover:opacity-90 disabled:opacity-60"
        style={{ fontFamily: FF, background: INDIGO }}
      >
        {submitting ? <Loader2 className="h-5 w-5 animate-spin" /> : null}
        Otevřít celou Písanku
      </button>
    </form>
  );
}

function FormSection() {
  return (
    <section id="pristup" className="scroll-mt-20 px-4 pb-16 sm:px-6 md:px-10">
      <div className="mx-auto grid max-w-[1200px] gap-8 md:grid-cols-[1fr_1.1fr] md:items-start">
        <div className="pt-2">
          <h2 className="text-[26px] font-semibold sm:text-[30px]" style={{ fontFamily: FF, color: NAVY }}>
            Celá Písanka online zdarma
          </h2>
          <p className="mt-4 text-[17px] leading-relaxed text-[#0b0b6b]/75" style={{ fontFamily: FF }}>
            <T>V ukázce jsou písmena M, A a L. Za e-mail vám otevřeme všechna písmena vázaného i nevázaného písma, hry na procvičení a tisk listů. Každé dítě píše jinak rychle: list vytisknete jen tomu, kdo ho potřebuje.</T>
          </p>
          <p className="mt-4 text-[15px] text-[#0b0b6b]/60" style={{ fontFamily: FF }}>
            <T>Stačí vyplnit čtyři údaje, Písanka se otevře hned.</T>
          </p>
        </div>
        <LeadForm />
      </div>
    </section>
  );
}

export function PisankaZdarmaLandingPage() {
  return (
    <div className="min-h-screen bg-white">
      <SEOHead
        title="Písanka online zdarma: všechna písmena, hry a tisk listů"
        description="Ukažte dětem, jak se písmeno píše, a vytiskněte list přesně pro to, které potřebuje. Celá Písanka online zdarma pro celou třídu."
        path={PISANKA_FORM_PATH}
        image="/kampane/pisanka/sesity.jpg"
        imageAlt="Písanky, Čáranka a Čárymáry od Vividbooks"
        noIndex
      />
      <header className="border-b border-[#0b0b6b]/8 bg-white">
        <div className="mx-auto flex h-16 max-w-[1200px] items-center justify-between px-4 sm:px-6 md:px-10">
          <VividLogo color={NAVY} />
          <a href={PISANKA_APP} className="text-[15px] font-bold text-[#4f46e5]" style={{ fontFamily: FF }}>
            Otevřít Písanku online →
          </a>
        </div>
      </header>
      <main>
        <Hero />
        <HowItWorks />
        <FormSection />
      </main>
      <footer className="bg-[#0b0b6b] px-4 py-8 text-center text-[14px] text-white/70" style={{ fontFamily: FF }}>
        Vividbooks s.r.o. ·{' '}
        <a href="mailto:hello@vividbooks.com" className="underline hover:text-white">
          hello@vividbooks.com
        </a>
      </footer>
    </div>
  );
}
