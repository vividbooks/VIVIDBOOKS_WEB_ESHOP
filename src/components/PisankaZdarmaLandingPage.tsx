/**
 * Písanka online — přístup za e-mail (lead magnet, T-573; Vítek 15. 12.: hodnota = přístup do Písanky online).
 *
 * Plnohodnotná stránka se skladbou jako /atlas-zdarma (Vítek 15. 12.: „ten lead magnet web přece má nějakou skladbu“):
 * menu s kotvami, hero s živou ukázkou z Písanky, namluvené video, karty „Co v Písance najdete“ se skutečnými snímky,
 * použití v hodině, formulář, poslat kolegyni, tištěné písanky z e-shopu a krátké otázky.
 *
 * Veřejná stránka /pisanka-zdarma (naostro 16. 12. 2026; stará neveřejná /pisanka-zdarma-v5k8 vede sem; odkaz i z tlačítka v Písance na /pisanka-online/): 4 pole (jméno, e-mail,
 * škola s našeptávačem z Kabinetu, co učím) a souhlas. Hned po odeslání se celá Písanka online odemkne na tomto
 * zařízení (localStorage `vb_pisanka_pristup`, zámek je v /pisanka-online/vb-web.js; bez e-mailu jen ukázka M, A, L). Kontakt jde přes kabinet-trial/lead do Kabinetu: osoba do registru a úkol „Ozvat se“ obchodníkovi
 * školy přes frontu CRM; zdroj návštěvy (UTM, vstupní stránka, odkazující web) jde s ním. Rodič obchodníkovi
 * nejde, dostane odkaz na písanky v e-shopu. Kód školy ani přístup do aplikace Vividbooks stránka nedává.
 *
 * Snímky a smyčka ukázky (public/kampane/pisanka/*) jsou natočené z živé Písanky online (Playwright, 15. 12. 2026).
 */
import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router';
import { ArrowRight, Check, CheckCircle2, ChevronDown, Copy, Loader2, Mail, PenLine } from 'lucide-react';
import { SEOHead } from './SEOHead';
import { SchoolField, VividLogo } from './AtlasZdarmaLandingPage';
import { formatTypography } from '../utils/formatTypography';
import { isValidEmailFormat, EMAIL_FORMAT_HINT_CS } from '../utils/emailValidation';
import { projectId, publicAnonKey } from '../utils/supabase/info';
import { visitSourceFields } from '../utils/marketingTouchpoints';
import { trackLeadConversion, trackWebEvent } from '../utils/webAnalytics';

const FF = "'Fenomen Sans', sans-serif";
const COOPER = "'Cooper Light', serif";
const SCRIPT = "'Vividbooks Script 2026', cursive";
const NAVY = '#0b0b6b';
const INDIGO = '#4f46e5';
const CREAM = '#fefbe8';
export const PISANKA_FORM_PATH = '/pisanka-zdarma';
const PISANKA_APP = '/pisanka-online/';
const IMG = (name: string) => `/kampane/pisanka/${name}`;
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

function SectionTitle({ eyebrow, title, body, align = 'left', dark = false }: { eyebrow?: string; title: string; body?: string; align?: 'left' | 'center'; dark?: boolean }) {
  return (
    <div className={align === 'center' ? 'mx-auto max-w-[760px] text-center' : 'max-w-[700px]'}>
      {eyebrow ? (
        <p className={`mb-2 text-[12px] font-bold uppercase tracking-[0.14em] ${dark ? 'text-white/50' : 'text-[#4f46e5]'}`} style={{ fontFamily: FF }}>
          <T>{eyebrow}</T>
        </p>
      ) : null}
      <h2 className={`text-[30px] leading-[1.08] tracking-[-0.02em] md:text-[42px] ${dark ? 'text-white' : 'text-[#0b0b6b]'}`} style={{ fontFamily: COOPER }}>
        <T>{title}</T>
      </h2>
      {body ? (
        <p
          className={`mt-4 text-[16px] leading-relaxed md:text-[17px] ${dark ? 'text-white/75' : 'text-[#0b0b6b]/70'} ${align === 'center' ? 'mx-auto max-w-[640px]' : ''}`}
          style={{ fontFamily: FF }}
        >
          <T>{body}</T>
        </p>
      ) : null}
    </div>
  );
}

function PrimaryCta({ label = 'Chci celou Písanku', href = '#pristup', className = '' }: { label?: string; href?: string; className?: string }) {
  return (
    <a
      href={href}
      className={`inline-flex items-center justify-center gap-2 rounded-xl px-6 py-3.5 text-[16px] font-bold text-white shadow-sm transition hover:scale-[1.03] hover:opacity-95 active:scale-[0.98] ${className}`}
      style={{ fontFamily: FF, background: INDIGO }}
    >
      {label}
      <ArrowRight className="h-4 w-4" />
    </a>
  );
}

/* ─────────────────────────── hero s živou ukázkou ─────────────────────────── */

/** Smyčka z Písanky online: tahy písmene „a“ po krocích, pak obtažení se sbíráním obrázků (natočeno z živé aplikace). */
function PisankaClip() {
  const ref = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    const v = ref.current;
    if (!v || !('IntersectionObserver' in window)) return undefined;
    const io = new IntersectionObserver(([e]) => (e.isIntersecting ? v.play().catch(() => undefined) : v.pause()), { threshold: 0.25 });
    io.observe(v);
    return () => io.disconnect();
  }, []);
  return (
    <div className="overflow-hidden rounded-[24px] border-[6px] border-white bg-white shadow-[0_30px_80px_-24px_rgba(11,11,107,0.35)]">
      <video
        ref={ref}
        src={IMG('ukazka.webm')}
        poster={IMG('ukazka-poster.jpg')}
        muted
        loop
        playsInline
        preload="metadata"
        aria-label="Ukázka z Písanky online: písmeno a se napíše tah po tahu, pak ho dítě obtáhne a cestou sbírá obrázky"
        className="block aspect-[16/9] w-full"
      />
    </div>
  );
}

function Hero() {
  return (
    <section className="relative mx-3 mt-3 overflow-hidden rounded-[36px] px-5 pb-14 pt-10 sm:px-8 md:mx-6 md:px-12 md:pb-16 md:pt-12" style={{ background: CREAM }}>
      <div className="relative mx-auto grid max-w-[1200px] items-center gap-10 lg:grid-cols-[1fr_1.1fr]">
        <div className="text-center lg:text-left">
          <span className="inline-flex rounded-full bg-[#4f46e5]/10 px-3 py-1 text-[12px] font-bold uppercase tracking-[0.14em] text-[#4f46e5]" style={{ fontFamily: FF }}>
            Písanka online zdarma pro 1. třídu
          </span>
          <h1 className="mt-5 text-[38px] leading-[1.05] tracking-[-0.03em] text-[#0b0b6b] sm:text-[48px] md:text-[54px]" style={{ fontFamily: COOPER }}>
            Ukažte dětem, jak se písmeno{' '}
            <span className="whitespace-nowrap text-[#4f46e5]" style={{ fontFamily: SCRIPT, fontSize: '1.12em', letterSpacing: 0 }}>
              píše
            </span>
          </h1>
          <p className="mx-auto mt-5 max-w-[560px] text-[17px] leading-relaxed text-[#0b0b6b]/75 md:text-[19px] lg:mx-0" style={{ fontFamily: FF }}>
            <T>Na tabuli pustíte tah po tahu, děti písmeno obtáhnou prstem na tabletu a list vytisknete tomu, kdo ho potřebuje ještě jednou. Vázané i nevázané písmo.</T>
          </p>
          <div className="mt-7 flex flex-col justify-center gap-3 sm:flex-row sm:flex-wrap lg:justify-start">
            <PrimaryCta />
            <a
              href={PISANKA_APP}
              className="inline-flex items-center justify-center rounded-xl border border-[#0b0b6b]/20 bg-white px-5 py-3.5 text-[15px] font-bold text-[#0b0b6b] transition hover:border-[#0b0b6b]/40"
              style={{ fontFamily: FF }}
              onClick={() => trackWebEvent({ event: 'cta_click', path: window.location.pathname, props: { magnet: 'pisanka', cta: 'ukazka-hero' } })}
            >
              <T>Vyzkoušet ukázku (M, A, L)</T>
            </a>
          </div>
          <div className="mt-10 grid grid-cols-2 gap-x-6 gap-y-5 border-t border-[#0b0b6b]/10 pt-6 text-left md:grid-cols-4 lg:grid-cols-2" style={{ fontFamily: FF }}>
            {[
              ['2 písma', 'vázané i nevázané, velká, malá i číslice'],
              ['tah po tahu', 'každé písmeno se napíše před dětmi'],
              ['5 her a cvičení', 'od uvolňovacích cviků po skládání slov'],
              ['bez přihlašování', 'vyplníte e-mail a Písanka se otevře hned'],
            ].map(([value, text]) => (
              <div key={value}>
                <p className="text-[20px] font-bold leading-none text-[#0b0b6b] md:text-[22px]">
                  <T>{value}</T>
                </p>
                <p className="mt-1 text-[13px] leading-snug text-[#0b0b6b]/60">
                  <T>{text}</T>
                </p>
              </div>
            ))}
          </div>
        </div>
        <PisankaClip />
      </div>
    </section>
  );
}

/* ─────────────────────────── namluvené video ─────────────────────────── */

function ShowcaseSection() {
  return (
    <section id="ukazky" className="scroll-mt-20 bg-white px-4 pb-6 pt-16 sm:px-6 md:px-12 md:pt-20">
      <div className="mx-auto max-w-[1000px]">
        <SectionTitle
          align="center"
          eyebrow="Podívejte se do Písanky"
          title="Jak písmeno projdete s celou třídou"
          body="Minutové video: ukázka tahu, obtahování s odměnami a hry s písmeny."
        />
        <div className="mt-10 overflow-hidden rounded-[24px] border-[6px] border-white bg-[#f6f1d8] shadow-[0_30px_80px_-24px_rgba(11,11,107,0.3)]">
          <video
            src="/videa/pisanka.mp4"
            poster="/videa/pisanka.jpg"
            controls
            playsInline
            preload="none"
            aria-label="Namluvené video: Písanka online, ukázka tahu, obtahování s odměnami a hry s písmeny"
            className="block aspect-[16/9] w-full"
            onPlay={() => trackWebEvent({ event: 'video_play', path: window.location.pathname, props: { magnet: 'pisanka', video: 'pisanka' } })}
          />
        </div>
        <ol className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4" style={{ fontFamily: FF }}>
          {[
            'Vyberete písmeno, velké, malé nebo číslici.',
            'Na tabuli pustíte tah po tahu.',
            'Děti ho obtáhnou prstem a sbírají obrázky.',
            'Komu to ještě nejde, dostane list k tisku.',
          ].map((t, i) => (
            <li key={t} className="flex gap-3 rounded-[18px] bg-[#f5f4ff] p-4">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[15px] font-bold text-white" style={{ background: INDIGO }}>
                {i + 1}
              </span>
              <span className="pt-1 text-[15px] leading-snug text-[#0b0b6b]/85">
                <T>{t}</T>
              </span>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

/* ─────────────────────────── co v Písance je ─────────────────────────── */

const FEATURES = [
  {
    img: 'pismena.jpg',
    title: 'Všechna písmena a číslice',
    body: 'Vázané i nevázané písmo, velká, malá písmena a číslice. Každé písmeno se napíše před dětmi tah po tahu, v linkách jako v sešitě.',
  },
  {
    img: 'obtahovani.jpg',
    title: 'Obtahování s odměnou',
    body: 'Dítě obtahuje písmeno prstem na tabletu nebo na dotykové tabuli a cestou sbírá obrázky. Na konci čeká vlajka.',
  },
  {
    img: 'napis-a-obtahni.jpg',
    title: 'Napiš a obtáhni',
    body: 'Napíšete jakékoli slovo, třeba jméno dítěte nebo slovo z dnešní hodiny, a děti ho obtahují vázaným nebo nevázaným písmem.',
  },
  {
    img: 'grafomotorika.jpg',
    title: 'Uvolňovací cviky',
    body: 'Rozcvička pro ruce a prsty s hudbou a grafomotorické dráhy: krasobruslaři, skokani, gymnasté. Než přijdou na řadu písmena.',
  },
  {
    img: 'dopln-pismeno.jpg',
    title: 'Hry s písmeny',
    body: 'Skládání slov z rozsypaných písmen a doplňování chybějícího písmene k obrázku. Hodí se na rychlé opakování na začátku hodiny.',
  },
  {
    img: 'list-k-tisku.jpg',
    title: 'Listy k tisku',
    body: 'Každé písmeno vytisknete v lince, čárkovaně nebo jako obrys. List dáte tomu, kdo ho zrovna potřebuje, ne celé třídě.',
  },
];

function FeaturesSection() {
  return (
    <section id="co-umi" className="scroll-mt-20 bg-white px-4 py-16 sm:px-6 md:px-12 md:py-24">
      <div className="mx-auto max-w-[1200px]">
        <SectionTitle eyebrow="Co v Písance najdete" title="Na tabuli, na tabletu i na papíře" body="Snímky jsou přímo z Písanky online. Za e-mail se odemkne všechno, co tu vidíte." />
        <div className="mt-12 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map((f) => (
            <article key={f.title} className="overflow-hidden rounded-[22px] bg-[#f7f7fc] ring-1 ring-[#0b0b6b]/6">
              <div className="aspect-[16/10] overflow-hidden bg-white">
                <img src={IMG(f.img)} alt={f.title} loading="lazy" className="h-full w-full object-cover object-center" />
              </div>
              <div className="p-6">
                <h3 className="text-[20px] font-bold text-[#0b0b6b]" style={{ fontFamily: FF }}>
                  <T>{f.title}</T>
                </h3>
                <p className="mt-2 text-[15px] leading-relaxed text-[#0b0b6b]/68" style={{ fontFamily: FF }}>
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

/* ─────────────────────────── v hodině ─────────────────────────── */

function LessonSection() {
  const items = [
    {
      title: 'Na projektoru nebo tabuli',
      body: 'Celá třída sleduje, kde písmeno začíná a kudy vede tah. Děti ho zkusí prstem ve vzduchu, než vezmou tužku.',
    },
    {
      title: 'Na tabletu ve dvojicích',
      body: 'Kdo je hotový dřív, obtahuje písmena a sbírá obrázky. Nic se neinstaluje, Písanka běží v prohlížeči.',
    },
    {
      title: 'Na papíře',
      body: 'Pro dítě, kterému písmeno ještě nejde, vytisknete list v lince, čárkovaně nebo jako obrys.',
    },
  ];
  return (
    <section id="v-hodine" className="scroll-mt-20 mx-3 rounded-[36px] bg-[#f5f4ff] px-4 py-16 sm:px-6 md:mx-6 md:px-12 md:py-20">
      <div className="mx-auto max-w-[1200px]">
        <SectionTitle align="center" eyebrow="V hodině" title="Jak Písanku zapojit do psaní" />
        <div className="mt-10 grid gap-5 md:grid-cols-3">
          {items.map((it) => (
            <div key={it.title} className="rounded-[22px] bg-white p-6 ring-1 ring-[#0b0b6b]/6" style={{ fontFamily: FF }}>
              <h3 className="text-[19px] font-bold text-[#0b0b6b]">
                <T>{it.title}</T>
              </h3>
              <p className="mt-2 text-[15px] leading-relaxed text-[#0b0b6b]/70">
                <T>{it.body}</T>
              </p>
            </div>
          ))}
        </div>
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
      trackLeadConversion('pisanka', { teaching });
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
    <section id="pristup" className="scroll-mt-20 bg-white px-4 py-16 sm:px-6 md:px-12 md:py-24">
      <div className="mx-auto grid max-w-[1100px] items-start gap-10 lg:grid-cols-[0.9fr_1.1fr] lg:gap-14">
        <div className="lg:sticky lg:top-28">
          <SectionTitle eyebrow="Zdarma za e-mail" title="Otevřete si celou Písanku" body="V ukázce jsou písmena M, A a L. Po vyplnění se hned odemkne všechno ostatní." />
          <ul className="mt-6 grid gap-3" style={{ fontFamily: FF }}>
            {[
              'Všechna písmena vázaného i nevázaného písma, velká, malá i číslice',
              'Uvolňovací cviky, obtahování a hry s písmeny',
              'Tisk listů v lince, čárkovaně nebo jako obrys',
            ].map((t) => (
              <li key={t} className="flex items-start gap-3 text-[16px] text-[#0b0b6b]/80">
                <span className="mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full bg-[#03CA90]/15">
                  <Check className="h-4 w-4 text-[#017d5b]" />
                </span>
                <T>{t}</T>
              </li>
            ))}
          </ul>
          <p className="mt-5 text-[14px] text-[#0b0b6b]/55" style={{ fontFamily: FF }}>
            <T>Stačí čtyři údaje, žádný účet ani heslo.</T>
          </p>
        </div>
        <LeadForm />
      </div>
    </section>
  );
}

/* ─────────────────────────── poslat kolegyni ─────────────────────────── */

function shareUrl(medium: string): string {
  const origin = typeof window !== 'undefined' ? window.location.origin : 'https://www.vividbooks.com';
  return `${origin}${PISANKA_FORM_PATH}?utm_source=doporuceni&utm_medium=${medium}&utm_campaign=pisanka-online`;
}

function ShareSection() {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    const url = shareUrl('odkaz');
    try {
      await navigator.clipboard.writeText(url);
    } catch {
      window.prompt('Zkopírujte odkaz:', url);
    }
    setCopied(true);
    trackWebEvent({ event: 'share', path: window.location.pathname, props: { magnet: 'pisanka', via: 'odkaz' } });
    setTimeout(() => setCopied(false), 2500);
  };
  const subject = 'Písanka online zdarma';
  const body = `Ahoj, posílám ti Písanku online od Vividbooks. Na tabuli ukáže, jak se písmeno píše, děti ho obtahují na tabletu a listy se dají vytisknout. Je zdarma:\n${shareUrl('email')}`;
  const mailto = `mailto:?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  return (
    <section id="kolegyne" className="scroll-mt-20 mx-3 rounded-[36px] px-4 py-16 sm:px-6 md:mx-6 md:px-12 md:py-20" style={{ background: NAVY }}>
      <div className="mx-auto grid max-w-[1100px] items-center gap-10 lg:grid-cols-[1.1fr_0.9fr] lg:gap-14">
        <div>
          <SectionTitle
            dark
            eyebrow="Pošlete dál"
            title="Znáte někoho, kdo učí v první třídě?"
            body="Pošlete odkaz na tuhle stránku. Písanku si každý otevře sám, stejně jako vy."
          />
          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            <button
              type="button"
              onClick={copy}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-white px-6 py-3.5 text-[16px] font-bold text-[#0b0b6b] transition hover:bg-white/85"
              style={{ fontFamily: FF }}
            >
              {copied ? <CheckCircle2 className="h-5 w-5 text-emerald-600" /> : <Copy className="h-5 w-5" />}
              {copied ? 'Odkaz je zkopírovaný' : 'Zkopírovat odkaz'}
            </button>
            <a
              href={mailto}
              onClick={() => trackWebEvent({ event: 'share', path: window.location.pathname, props: { magnet: 'pisanka', via: 'email' } })}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-white/30 px-6 py-3.5 text-[16px] font-bold text-white transition hover:border-white/60"
              style={{ fontFamily: FF }}
            >
              <Mail className="h-5 w-5" />
              Poslat e-mailem
            </a>
          </div>
        </div>
        <img src={IMG('pismena.jpg')} alt="Písmena vázaného písma v Písance online" loading="lazy" className="w-full rounded-[20px] ring-1 ring-white/10" />
      </div>
    </section>
  );
}

/* ─────────────────────────── tištěné písanky ─────────────────────────── */

/** Tištěné písanky z e-shopu (obálky a ceny z katalogu webu, 15. 12. 2026). Písanky pro leváky jsou skryté z katalogu, proto tu nejsou. */
const SHOP_BOOKS = [
  {
    id: '6978d59fc91ca2be0885905b',
    title: 'Čárymáry pro předškoláky',
    cover: 'https://iekkundgizzdbmkzatdl.supabase.co/storage/v1/object/public/make-93a20b6f-images/1773606245020-7a8ggnnmrlq.png',
    price: '85 Kč',
  },
  {
    id: '6978d5ec11a51e62aaf9e233',
    title: 'Čáranka pro vázané písmo',
    cover: 'https://iekkundgizzdbmkzatdl.supabase.co/storage/v1/object/public/make-93a20b6f-images/1773606263931-abjwg821jz.png',
    price: '65 Kč',
  },
  {
    id: '6978dd91cb54fc1c0716667c',
    title: 'Čáranka pro nevázané písmo',
    cover: 'https://iekkundgizzdbmkzatdl.supabase.co/storage/v1/object/public/make-93a20b6f-images/1773606435174-ofzbyqstrm.png',
    price: '65 Kč',
  },
  {
    id: '6978d9a8fc84d8cb8d96e127',
    title: 'Písanka pro vázané písmo, 1. díl',
    cover: 'https://iekkundgizzdbmkzatdl.supabase.co/storage/v1/object/public/make-93a20b6f-images/1773606281525-ufa9y7sb809.png',
    price: '39 Kč',
  },
  {
    id: '6978da503c0ff6a73143f95e',
    title: 'Písanka pro nevázané písmo, 1. díl',
    cover: 'https://iekkundgizzdbmkzatdl.supabase.co/storage/v1/object/public/make-93a20b6f-images/1773606385447-m4fpz9o3y9m.png',
    price: '39 Kč',
  },
];

function PrintedSection() {
  return (
    <section id="tistene" className="scroll-mt-20 mx-3 mt-3 rounded-[36px] px-4 py-16 sm:px-6 md:mx-6 md:px-12 md:py-20" style={{ background: CREAM }}>
      <div className="mx-auto max-w-[1200px]">
        <SectionTitle
          eyebrow="Na e-shopu"
          title="Tištěné písanky do lavice"
          body="Navazují na Písanku online: Čárymáry a Čáranky na uvolnění ruky, písanky pro vázané i nevázané písmo ve třech dílech."
          align="center"
        />
        <div className="mt-12 grid grid-cols-2 gap-x-5 gap-y-8 sm:grid-cols-3 lg:grid-cols-5">
          {SHOP_BOOKS.map((a) => (
            <Link key={a.id} to={`/produkt/${a.id}`} className="group block" style={{ fontFamily: FF }}>
              <img src={a.cover} alt={a.title} loading="lazy" className="aspect-[561/810] w-full rounded-[14px] object-cover shadow-[0_10px_28px_rgba(11,11,107,0.18)] transition group-hover:-translate-y-1" />
              <strong className="mt-3 block text-[15px] leading-snug text-[#0b0b6b]">
                <T>{a.title}</T>
              </strong>
              <span className="text-[13px] text-[#0b0b6b]/60">{a.price}</span>
            </Link>
          ))}
        </div>
        <div className="mt-10 text-center">
          <Link to={ESHOP_URL} className="inline-flex items-center gap-2 text-[16px] font-bold text-[#4f46e5] hover:underline" style={{ fontFamily: FF }}>
            Všechny písanky a Český jazyk pro 1. třídu
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </div>
    </section>
  );
}

/* ─────────────────────────── otázky ─────────────────────────── */

const FAQ = [
  {
    q: 'Je Písanka online opravdu zdarma?',
    a: 'Ano. Bez e-mailu si vyzkoušíte písmena M, A a L. Po vyplnění formuláře se zdarma odemkne všechno: písmena, hry i tisk listů.',
  },
  {
    q: 'Musím si zakládat účet?',
    a: 'Ne. Vyplníte jméno, e-mail, školu a co učíte, a Písanka se hned otevře v prohlížeči. Žádné heslo ani instalace.',
  },
  {
    q: 'Na kolika zařízeních ji můžu používat?',
    a: 'Odemčení platí v prohlížeči, ve kterém formulář vyplníte. Na dalším počítači nebo tabletu ho vyplňte znovu, klidně se stejným e-mailem.',
  },
  {
    q: 'Funguje na interaktivní tabuli a tabletu?',
    a: 'Ano, Písanka běží v prohlížeči. Na dotykové tabuli a tabletu děti obtahují prstem, na počítači myší.',
  },
  {
    q: 'Co uděláte s mým e-mailem?',
    a: 'Uložíme si ho k vaší škole. Může se vám ozvat kolega z Vividbooks, který má vaši školu na starosti, a občas vám pošleme novinky k psaní a češtině.',
  },
];

function FaqSection() {
  return (
    <section id="otazky" className="scroll-mt-20 bg-white px-4 py-16 sm:px-6 md:px-12 md:py-24">
      <div className="mx-auto max-w-[820px]">
        <SectionTitle align="center" eyebrow="Otázky" title="Časté otázky" />
        <div className="mt-10 grid gap-3" style={{ fontFamily: FF }}>
          {FAQ.map((f) => (
            <details key={f.q} className="group rounded-[18px] bg-[#f7f7fc] px-6 py-5 ring-1 ring-[#0b0b6b]/6">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-[17px] font-bold text-[#0b0b6b]">
                <T>{f.q}</T>
                <ChevronDown className="h-5 w-5 shrink-0 transition group-open:rotate-180" />
              </summary>
              <p className="mt-3 text-[15px] leading-relaxed text-[#0b0b6b]/72">
                <T>{f.a}</T>
              </p>
            </details>
          ))}
        </div>
        <div className="mt-10 text-center">
          <PrimaryCta />
        </div>
      </div>
    </section>
  );
}

/* ─────────────────────────── stránka ─────────────────────────── */

function Header() {
  return (
    <header className="sticky top-0 z-50 border-b border-[#0b0b6b]/8 bg-white/90 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-[1200px] items-center justify-between gap-4 px-4 sm:px-6 md:px-10">
        <VividLogo color={NAVY} />
        <nav className="hidden items-center gap-5 md:flex" aria-label="Navigace stránky" style={{ fontFamily: FF }}>
          {[
            ['#ukazky', 'Ukázka'],
            ['#co-umi', 'Co Písanka umí'],
            ['#kolegyne', 'Poslat kolegyni'],
            ['#tistene', 'Tištěné písanky'],
          ].map(([href, label]) => (
            <a key={href} href={href} className="text-[14px] font-bold text-[#0b0b6b]/56 transition hover:text-[#0b0b6b]">
              {label}
            </a>
          ))}
        </nav>
        <PrimaryCta className="px-4 py-2.5 text-[13px]" label="Chci Písanku" />
      </div>
    </header>
  );
}

function Footer() {
  return (
    <footer className="mt-3 bg-[#06124F] px-4 py-10 sm:px-6 md:px-12">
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

export function PisankaZdarmaLandingPage() {
  return (
    <div className="min-h-screen bg-white">
      <SEOHead
        title="Písanka online zdarma: všechna písmena, hry a tisk listů"
        description="Ukažte dětem, jak se písmeno píše: tah po tahu na tabuli, obtahování na tabletu a listy k tisku. Vázané i nevázané písmo, celá Písanka online zdarma za e-mail."
        path={PISANKA_FORM_PATH}
        image="https://www.vividbooks.com/og/pisanka-zdarma.png"
        imageAlt="Písanka online zdarma: písmeno a napsané tah po tahu"
      />
      <Header />
      <main>
        <Hero />
        <ShowcaseSection />
        <FeaturesSection />
        <LessonSection />
        <FormSection />
        <ShareSection />
        <PrintedSection />
        <FaqSection />
      </main>
      <Footer />
    </div>
  );
}
