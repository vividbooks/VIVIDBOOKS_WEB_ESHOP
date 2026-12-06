import React, { useState } from 'react';
import { SEOHead, faqJsonLd } from './SEOHead';
import { TrialRegistrationForm } from './TrialPage';
import { projectId, publicAnonKey } from '../utils/supabase/info';

/**
 * Landing revizervp.cz — „RVP říká co, my ukazujeme jak“.
 * Na doméně revizervp.cz se renderuje na `/` (viz CatalogLayout), na hlavním webu na `/revize-rvp`.
 * Texty: návrh z 24. 11. 2026. Box „Co teď platí“ aktualizovat vždy i s datem.
 */

const FF = "'Fenomen Sans', sans-serif";
const COOPER = "'Cooper Light', serif";
const NAVY = '#001161';
const ORANGE = '#E8942A';

export const REVIZE_RVP_HOST = 'revizervp.cz';
export const REVIZE_RVP_PATH = '/revize-rvp';

/** Aktualizovat při každé změně boxu „Co teď platí“. */
const STATUS_UPDATED = '24. 11. 2026';

const ZDIREC_PUBLIC_SVP_URL = 'https://app.vividbooks.com/svp/zs-zdirec-nad-doubravou';
const KOSMONOSY_VIDEO_URL = 'https://www.youtube.com/watch?v=e59AnUsORr0';

export function isRevizeRvpHost(): boolean {
  if (typeof window === 'undefined') return false;
  return window.location.hostname.replace(/^www\./, '').toLowerCase() === REVIZE_RVP_HOST;
}

/** Na revizervp.cz vedou odkazy na hlavní web; na vividbooks.com zůstávají relativní. */
function site(path: string, standalone: boolean) {
  return standalone ? `https://www.vividbooks.com${path}` : path;
}

function scrollToId(id: string) {
  document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

const PAINS = [
  'Čtu výsledky učení z RVP a nevím, jak z nich udělat zítřejší hodinu.',
  'ŠVP píšu po večerech a stejně pak leží v šuplíku.',
  'Nevím, jestli mám začít, nebo počkat, až se RVP zase změní.',
  'K novému RVP nemáme učebnice a do hodin skládám listy z pěti zdrojů.',
  'Chci, aby žáci v hodině přemýšleli, a ne jen opisovali z tabule.',
  'Hodnocení podle nového RVP mi pořád připadá jako teorie.',
];

const STATUS: { when: string; what: string }[] = [
  { when: 'Teď', what: 'Podle nového RVP můžete učit dobrovolně. Starý RVP platí dál.' },
  { when: '1. 9. 2028', what: 'Povinně se začíná v 1. a 6. ročníku. Ministerstvo termín v únoru 2026 posunulo o rok.' },
  { when: 'do 2032', what: 'Postupně přejdou všechny ročníky.' },
  {
    when: 'Jazyky',
    what: 'Angličtina už nemusí začínat v 1. třídě. Druhý cizí jazyk je povinně volitelný a škola ho nabízí nejpozději od 7. ročníku.',
  },
  { when: 'Jaro 2027', what: 'Do RVP má přibýt doporučené učivo. Závazné zůstanou výsledky učení.' },
];

const WEBINARS: { slug: string; title: string; tag: string }[] = [
  {
    slug: 'jak-tvorit-svp-tak-aby-byl-uzitecny-pro-kazdeho-ve-skole---z-pohledu-reditele',
    title: 'Jak tvořit ŠVP, aby byl užitečný pro každého ve škole? Z pohledu ředitele',
    tag: 'Pro vedení školy',
  },
  {
    slug: 'jak-tvorit-svp-tak-aby-byl-uzitecny-pro-kazdeho-ve-skole---z-pohledu-ucitele',
    title: 'Jak tvořit ŠVP, aby byl užitečný pro každého ve škole? Z pohledu učitele',
    tag: 'Pro učitele',
  },
  {
    slug: 'nove-rvp-a-matematika-jak-ucebnice-vividbooks-pomohou-ucitelum-s-revidovanymi-rvp-pro-zv',
    title: 'Nové RVP a matematika: jak učebnice Vividbooks pomohou s revidovaným RVP',
    tag: 'Matematika',
  },
  {
    slug: 'nove-rvp-a-prirodopis-jak-ucebnice-vividbooks-pomohou-ucitelum-s-revidovanymi-rvp-pro-zv',
    title: 'Nové RVP a přírodopis: jak učebnice Vividbooks pomohou s revidovaným RVP',
    tag: 'Přírodopis',
  },
  {
    slug: 'jak-na-nova-temata-podle-noveho-rvp',
    title: 'Jak na nová témata podle nového RVP',
    tag: 'Matematika',
  },
  {
    slug: 'matika-cesku-predstaveni-metodiky-aktivni-matematiky-vividbooks',
    title: 'Matika Česku: metodika aktivní matematiky Vividbooks',
    tag: 'Matematika',
  },
];

const PRINCIPLES: { rvp: string; quoted: boolean; title: string; body: string }[] = [
  {
    rvp: 'K podpoře smysluplného a aktivního učení žáků škola využívá široké spektrum vzdělávacích strategií.',
    quoted: true,
    title: 'Žák objevuje, ne opisuje',
    body: 'Sešity vedou žáka k tomu, aby na pravidlo přišel sám, a ne aby ho jen převzal. Na vlastní postup má v sešitu místo. V řadě Krok za krokem ho je víc, aby žáci mohli zkoušet různé cesty.',
  },
  {
    rvp: 'Pracují s chybou tak, aby byla chyba žáky vnímána jako nedílná součást učení.',
    quoted: true,
    title: 'Chyba je krok, ne trest',
    body: 'K pracovním listům jsou v aplikaci řešení, takže se s třídou snadno vrátíte k tomu, kde se chybovalo. Testy se v aplikaci opraví samy a uvidíte, které otázky byly pro třídu nejtěžší.',
  },
  {
    rvp: 'Poskytují žákům průběžnou popisnou zpětnou vazbu.',
    quoted: true,
    title: 'Hodnotíte pokrok, ne jen písemku',
    body: 'V Moje ŠVP je ke každému tématu připravený systém hodnocení ve třech úrovních a k němu písemky a testy.',
  },
  {
    rvp: 'Diferenciace a minimální doporučená úroveň pro žáky s podpůrnými opatřeními',
    quoted: false,
    title: 'Každý žák na své úrovni',
    body: 'Matematika pro všechny má úlohy ve třech úrovních obtížnosti: zelené, oranžové a červené. Adaptivní Početník podrží slabší a rychlejší popožene.',
  },
  {
    rvp: 'Badatelské vzdělávání a digitální kompetence',
    quoted: false,
    title: 'Bádání i tam, kde nejsou pomůcky',
    body: 'Ve fyzice, chemii a přírodopise jsou interaktivní lekce, simulace pokusů a stovky 3D modelů. Promítnete je na tabuli, i když žáci nemají telefony.',
  },
];

const FAQ: { q: string; a: React.ReactNode; plain: string }[] = [
  {
    q: 'Nemám počkat, až se RVP zase změní?',
    plain:
      'Výsledky učení zůstávají závazné. Ohlášené změny se týkají hlavně jazyků a doporučeného učiva. Způsob výuky, o který revizi jde, se nemění.',
    a: 'Výsledky učení zůstávají závazné. Změny, které ministerstvo ohlásilo, se týkají hlavně jazyků a doporučeného učiva. Způsob výuky, o který revizi jde, se nemění. Aktivní hodina dnes bude aktivní hodinou i v roce 2028.',
  },
  {
    q: 'Odpovídají vaše sešity novému RVP?',
    plain: 'Všechny předměty Vividbooks mají doložku MŠMT nebo jsou v doložkovém řízení.',
    a: 'Všechny naše předměty mají doložku MŠMT nebo jsou v doložkovém řízení. V Moje ŠVP u každého tématu vidíte, ke kterému výsledku učení z RVP vede.',
  },
  {
    q: 'Kolik to stojí?',
    plain:
      'Online část 2. stupně stojí 94 Kč na žáka a rok, při pětileté licenci zhruba 58 Kč za rok. Na 1. stupni je licence zdarma při odběru nad 15 sešitů.',
    a: 'Online část 2. stupně stojí 94 Kč na žáka a rok. Při pětileté licenci vychází zhruba na 58 Kč za rok. Na 1. stupni stojí sešit kolem 75 Kč za díl a při odběru nad 15 kusů je licence zdarma. Přesnou kalkulaci pro vaši školu vám připravíme.',
  },
  {
    q: 'Můžeme si ŠVP z Moje ŠVP upravit a vydat jako svoje?',
    plain: 'Ano. Je to vzor, ne povinnost. Oficiální znění výsledků učení z RVP zůstává beze změny.',
    a: 'Ano. Je to vzor, ne povinnost. Texty ŠVP, rozvržení, hodiny i hodnocení si upravíte. Oficiální znění výsledků učení z RVP zůstává beze změny.',
  },
  {
    q: 'Musíme kupovat celou řadu?',
    plain: 'Ne. Můžete začít jedním předmětem a jedním ročníkem.',
    a: 'Ne. Můžete začít jedním předmětem a jedním ročníkem. Řady Krok za krokem a Matematika pro všechny se dají kombinovat.',
  },
  {
    q: 'Je to oficiální stránka MŠMT?',
    plain: 'Ne. Web provozuje Vividbooks. Oficiální informace o revizi jsou na revize.rvp.cz.',
    a: (
      <>
        Ne. Web revizervp.cz provozuje Vividbooks, vydavatel pracovních sešitů. Oficiální informace o revizi najdete na{' '}
        <a href="https://revize.rvp.cz" target="_blank" rel="noopener noreferrer" className="font-bold underline">
          revize.rvp.cz
        </a>{' '}
        a znění RVP na{' '}
        <a href="https://prohlednout.rvp.cz" target="_blank" rel="noopener noreferrer" className="font-bold underline">
          prohlednout.rvp.cz
        </a>
        .
      </>
    ),
  },
];

function Eyebrow({ children }: { children: React.ReactNode }) {
  return <p className="text-[12px] font-extrabold uppercase tracking-[0.12em] text-[#001161]/55">{children}</p>;
}

function H2({ children }: { children: React.ReactNode }) {
  return (
    <h2 className="text-[32px] leading-[1.1] md:text-[44px] text-balance" style={{ fontFamily: COOPER }}>
      {children}
    </h2>
  );
}

function CtaButton({ children, onClick, href, ghost = false }: {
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
    const external = href.startsWith('http');
    return (
      <a href={href} className={cls} style={style} {...(external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}>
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

function NewsletterForm() {
  const [email, setEmail] = useState('');
  const [state, setState] = useState<'idle' | 'loading' | 'success' | 'error'>('idle');
  const [error, setError] = useState('');

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || state === 'loading') return;
    setState('loading');
    setError('');
    try {
      const res = await fetch(`https://${projectId}.supabase.co/functions/v1/make-server-93a20b6f/newsletter/subscribe`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${publicAnonKey}` },
        body: JSON.stringify({ email: email.trim(), source: 'revizervp-novinky' }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.error ?? 'Přihlášení se nepovedlo.');
      setState('success');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Přihlášení se nepovedlo.');
      setState('error');
    }
  };

  if (state === 'success') {
    return (
      <p className="rounded-2xl bg-white px-5 py-4 text-[16px] font-bold">
        Hotovo. Do e-mailu vám přišel odkaz pro potvrzení odběru.
      </p>
    );
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-3 sm:flex-row sm:items-end">
      <label htmlFor="revize-news-email" className="flex flex-1 flex-col gap-1.5 text-[14px] font-bold">
        Novinky o RVP e-mailem, jednou za měsíc
        <input
          id="revize-news-email"
          type="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="jana.novakova@skola.cz"
          className="rounded-xl border border-[#001161]/15 bg-white px-4 py-3 text-[16px] font-normal outline-none focus:border-[#001161]/50"
        />
      </label>
      <button
        type="submit"
        disabled={state === 'loading'}
        className="rounded-2xl border-2 border-[#001161]/70 px-6 py-3 text-[16px] font-bold transition hover:bg-[#001161]/5 disabled:opacity-60"
      >
        {state === 'loading' ? 'Odesílám…' : 'Chci novinky'}
      </button>
      {state === 'error' && <p className="text-[14px] font-bold text-[#C2410C] sm:basis-full">{error}</p>}
    </form>
  );
}

export function RevizeRvpLandingPage() {
  const standalone = isRevizeRvpHost();
  const goTrial = () => scrollToId('ukazka');

  return (
    <main className="min-h-screen bg-white text-[#001161]" style={{ fontFamily: FF }}>
      <SEOHead
        title="Revize RVP: učební materiály a Moje ŠVP"
        path={REVIZE_RVP_PATH}
        description="Nové RVP mění hlavně to, jak se učí. Pracovní sešity Vividbooks staví na aktivitě žáka. K nim Moje ŠVP podle RVP ZV 2025, napojené na materiály."
        jsonLd={[faqJsonLd(FAQ.map(({ q, plain }) => ({ question: q, answer: plain })))]}
      />

      {/* Lišta */}
      <div className="bg-[#001161] px-4 py-2.5 text-center text-[14px] text-white">
        Co teď platí k revizi RVP: shrnutí aktualizované {STATUS_UPDATED}.{' '}
        <button type="button" onClick={() => scrollToId('co-plati')} className="font-bold underline underline-offset-2">
          Přečíst za 2 minuty
        </button>
      </div>

      {standalone && (
        <header className="border-b border-[#001161]/10 px-4 md:px-8">
          <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 py-4">
            <a href="/" className="text-[22px]" style={{ fontFamily: COOPER }}>
              revizervp.cz <span className="ml-1 text-[13px] font-bold text-[#001161]/55" style={{ fontFamily: FF }}>od Vividbooks</span>
            </a>
            <nav className="flex flex-wrap gap-2 text-[14px] font-bold">
              {[
                ['co-plati', 'Co platí'],
                ['webinare', 'Webináře'],
                ['ucebnice', 'Učebnice a RVP'],
                ['moje-svp', 'Moje ŠVP'],
              ].map(([id, label]) => (
                <button key={id} type="button" onClick={() => scrollToId(id)} className="rounded-xl bg-[#E8EBF4] px-3 py-1.5 hover:bg-[#dde1ee]">
                  {label}
                </button>
              ))}
            </nav>
          </div>
        </header>
      )}

      {/* 1 Hero */}
      <section className="px-4 py-14 md:px-8 md:py-20">
        <div className="mx-auto flex max-w-6xl flex-col gap-6">
          <Eyebrow>Učební materiály pro revizi RVP</Eyebrow>
          <h1 className="max-w-4xl text-[40px] leading-[1.05] md:text-[64px] text-balance" style={{ fontFamily: COOPER }}>
            Nové RVP mění hlavně to, jak se učí. Naše sešity to umí od první stránky.
          </h1>
          <p className="max-w-2xl text-[19px] leading-relaxed text-[#001161]/75">
            Revize neříká jen, co mají žáci umět. Chce, aby se to naučili tak, že sami přemýšlejí, zkoušejí a chybují. Pracovní
            sešity Vividbooks jsou na tom postavené. K nim dostanete Moje ŠVP, kde je každé téma napojené na konkrétní stránky
            sešitu.
          </p>
          <div className="flex flex-wrap gap-3">
            <CtaButton onClick={goTrial}>Ano, chci ukázku pro svůj ročník</CtaButton>
            <CtaButton ghost onClick={() => scrollToId('moje-svp')}>Jak vypadá Moje ŠVP</CtaButton>
          </div>
          <p className="flex flex-wrap gap-x-6 gap-y-1 text-[15px] text-[#001161]/65">
            <span><b className="text-[#001161]">600+</b> základních škol</span>
            <span><b className="text-[#001161]">doložka MŠMT</b> nebo doložkové řízení</span>
            <span><b className="text-[#001161]">tištěné sešity</b> a online podpora</span>
          </p>
        </div>
      </section>

      {/* 2 Kvalifikace */}
      <section className="bg-[#F3F4FA] px-4 py-14 md:px-8 md:py-20">
        <div className="mx-auto flex max-w-6xl flex-col gap-6">
          <Eyebrow>Poznáváte se?</Eyebrow>
          <H2>Zaškrtněte, co platí i pro vás</H2>
          <ul className="grid gap-3 md:grid-cols-2">
            {PAINS.map((pain, i) => (
              <li key={pain}>
                <label htmlFor={`revize-pain-${i}`} className="flex cursor-pointer items-start gap-3 rounded-2xl border border-[#001161]/10 bg-white px-5 py-4 text-[17px]">
                  <input id={`revize-pain-${i}`} type="checkbox" className="mt-1 h-5 w-5 shrink-0 accent-[#001161]" />
                  <span>{pain}</span>
                </label>
              </li>
            ))}
          </ul>
          <p className="max-w-2xl text-[17px]">Pokud jste zaškrtli aspoň dvě věci, nejste v tom sami. Přesně kvůli tomu tahle stránka vznikla.</p>
          <div><CtaButton onClick={goTrial}>Ukažte mi, jak to vypadá v praxi</CtaButton></div>
        </div>
      </section>

      {/* 3 Co vs. jak */}
      <section className="px-4 py-14 md:px-8 md:py-20">
        <div className="mx-auto flex max-w-6xl flex-col gap-6">
          <Eyebrow>Co se revizí opravdu mění</Eyebrow>
          <H2>RVP říká co. My ukazujeme jak.</H2>
          <p className="max-w-2xl text-[18px] leading-relaxed text-[#001161]/75">
            Tuhle větu si nevymysleli jsme my, stojí na oficiálním webu revize. Výsledky učení (OVU) stanoví, kam mají žáci v 5. a
            9. ročníku dojít. Cestu k nim nechává na škole a na vás.
          </p>
          <div className="grid overflow-hidden rounded-3xl border border-[#001161]/10 md:grid-cols-2">
            <div className="flex flex-col gap-3 p-6 md:p-8">
              <Eyebrow>Co říká RVP</Eyebrow>
              <span className="self-start rounded-lg bg-[#E8EBF4] px-2 py-0.5 font-mono text-[13px]">MAT-MAT-001-ZV9-001</span>
              <p className="text-[26px] leading-tight" style={{ fontFamily: COOPER }}>„Řeší problémy se zlomky v kontextu reálných situací.“</p>
              <p className="text-[16px] leading-relaxed">
                Klíčové je sloveso. Nestačí, že žák zná postup na sčítání zlomků. Má umět vzít situaci ze života, převést ji na
                zlomky a výsledek posoudit.
              </p>
            </div>
            <div className="flex flex-col gap-3 border-t border-[#001161]/10 bg-[#F3F4FA] p-6 md:border-l md:border-t-0 md:p-8">
              <Eyebrow>Jak to vypadá v sešitu</Eyebrow>
              <p className="text-[26px] leading-tight" style={{ fontFamily: COOPER }}>
                Žák zlomky nejdřív modeluje, pak porovnává a nakonec řeší úlohy ze života.
              </p>
              <p className="text-[16px] leading-relaxed">
                Kapitoly Zlomky I a II v 7. ročníku vedou žáka od modelu k výpočtu a k úlohám ze života. Metodika vám poradí, kdy
                nechat třídu přemýšlet a kdy jí pomoct. Úlohy ve třech úrovních obtížnosti vám pomohou s tím, že každý žák je jinde.
              </p>
            </div>
          </div>
          <div className="grid gap-3 md:grid-cols-3">
            {[
              ['Na začátku', 'Zlomek chápe jako část celku a umí ho nakreslit.', '#C2410C'],
              ['Na cestě', 'V připravené úloze porovná a sečte zlomky a vysvětlí proč.', '#B45309'],
              ['Splněno', 'Sám převede situaci ze života na zlomky a ověří, jestli výsledek dává smysl.', '#047857'],
            ].map(([phase, text, color]) => (
              <div key={phase} className="flex flex-col gap-1.5 rounded-2xl border border-[#001161]/10 p-5">
                <span className="text-[12px] font-extrabold uppercase tracking-[0.1em]" style={{ color }}>{phase}</span>
                <span className="text-[16px]">{text}</span>
              </div>
            ))}
          </div>
          <p className="max-w-3xl text-[14px] text-[#001161]/60">
            Revidovaný RVP popisuje cestu k výsledku ve fázích Na začátku, Na cestě a Splněno. Podle nich hodnotíte pokrok žáka, ne
            jen výsledek písemky. Popis fází výše je ilustrační, oficiální metodickou podporu najdete na{' '}
            <a href="https://prohlednout.rvp.cz" target="_blank" rel="noopener noreferrer" className="underline">prohlednout.rvp.cz</a>.
          </p>
        </div>
      </section>

      {/* 4 Novinky */}
      <section id="co-plati" className="scroll-mt-6 bg-[#F3F4FA] px-4 py-14 md:px-8 md:py-20">
        <div className="mx-auto flex max-w-6xl flex-col gap-6">
          <Eyebrow>Novinky o RVP</Eyebrow>
          <H2>Co teď platí</H2>
          <div className="flex flex-col gap-4 rounded-3xl border-2 border-[#001161]/70 bg-white p-6 md:p-8">
            <p className="text-[14px] text-[#001161]/60">Aktualizováno {STATUS_UPDATED}. Jakmile se něco změní, upravíme to tady.</p>
            <dl className="grid gap-x-8 gap-y-3 md:grid-cols-[max-content_1fr]">
              {STATUS.map(({ when, what }) => (
                <React.Fragment key={when}>
                  <dt className="font-mono text-[15px] font-semibold">{when}</dt>
                  <dd className="mb-2 text-[17px] md:mb-0">{what}</dd>
                </React.Fragment>
              ))}
            </dl>
            <p className="text-[14px] text-[#001161]/60">
              Oficiální informace najdete na{' '}
              <a href="https://revize.rvp.cz" target="_blank" rel="noopener noreferrer" className="underline">revize.rvp.cz</a>.
            </p>
          </div>
          <a
            href={site('/blog/odlozeni-revize-rvp-ocima-odbornika-dekana-a-reditele', standalone)}
            className="flex max-w-2xl flex-col gap-1.5 rounded-2xl border border-[#001161]/10 bg-white p-5 transition hover:border-[#001161]/30"
          >
            <span className="text-[13px] font-bold text-[#001161]/55">Z blogu</span>
            <span className="text-[20px] leading-snug" style={{ fontFamily: COOPER }}>Odložení revize RVP očima odborníka, děkana a ředitele</span>
          </a>
          <NewsletterForm />
        </div>
      </section>

      {/* 5 Webináře */}
      <section id="webinare" className="scroll-mt-6 px-4 py-14 md:px-8 md:py-20">
        <div className="mx-auto flex max-w-6xl flex-col gap-6">
          <Eyebrow>Naše webináře</Eyebrow>
          <H2>Hodina záznamu a odcházíte s nápady na příští týden</H2>
          <p className="max-w-2xl text-[18px] text-[#001161]/75">Zdarma, se záznamem a s certifikátem DVPP. Mluvíme o předmětu a dětech, ne o teorii.</p>
          <div className="grid gap-4 md:grid-cols-3">
            {WEBINARS.map((w) => (
              <a
                key={w.slug}
                href={site(`/webinar/${w.slug}`, standalone)}
                className="flex flex-col gap-2 rounded-2xl border border-[#001161]/10 p-5 transition hover:border-[#001161]/30"
              >
                <span className="text-[13px] font-bold text-[#001161]/55">{w.tag} · DVPP</span>
                <span className="text-[18px] font-bold leading-snug">{w.title}</span>
              </a>
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-4">
            <CtaButton href={site('/webinare', standalone)}>Pustit si záznam zdarma</CtaButton>
            <a href="https://dvppzdarma.cz" className="text-[15px] font-bold underline">Další záznamy na dvppzdarma.cz</a>
          </div>
        </div>
      </section>

      {/* 6 Učebnice a RVP */}
      <section id="ucebnice" className="scroll-mt-6 bg-[#F3F4FA] px-4 py-14 md:px-8 md:py-20">
        <div className="mx-auto flex max-w-6xl flex-col gap-6">
          <Eyebrow>Naše učebnice a RVP</Eyebrow>
          <H2>Aktivita žáka na prvním místě</H2>
          <p className="max-w-2xl text-[18px] text-[#001161]/75">
            Učivo najdete v každé učebnici. To, co revize chce navíc, je způsob výuky. Tady je pět věcí z RVP a to, jak je děláme my.
          </p>
          <div className="flex flex-col border-t border-[#001161]/10">
            {PRINCIPLES.map((p) => (
              <div key={p.title} className="grid gap-2 border-b border-[#001161]/10 py-5 md:grid-cols-[1fr_1.4fr] md:gap-8">
                <p className="text-[15px] text-[#001161]/65">{p.quoted ? <i>„{p.rvp}“</i> : p.rvp}</p>
                <div className="flex flex-col gap-1.5">
                  <h3 className="text-[20px] font-bold">{p.title}</h3>
                  <p className="text-[16px] leading-relaxed">{p.body}</p>
                </div>
              </div>
            ))}
          </div>
          <div><CtaButton onClick={goTrial}>Ano, chci ukázku pro svůj předmět</CtaButton></div>
        </div>
      </section>

      {/* 7 Moje ŠVP */}
      <section id="moje-svp" className="scroll-mt-6 px-4 py-14 md:px-8 md:py-20">
        <div className="mx-auto flex max-w-6xl flex-col gap-6">
          <Eyebrow>Moje ŠVP</Eyebrow>
          <H2>ŠVP, které učitelé opravdu otevřou</H2>
          <p className="max-w-2xl text-[18px] leading-relaxed text-[#001161]/75">
            Hotový plán podle RVP ZV 2025 pro váš předmět a ročník. Ke každému tématu jsou připojené konkrétní stránky sešitu,
            metodika a testy. Neleží v šuplíku, protože podle něj zítra učíte.
          </p>
          <div className="flex flex-wrap gap-2">
            {['Rozvržení učiva', 'ŠVP', 'Tématický plán', 'Systém hodnocení', 'Co učím tento měsíc'].map((t) => (
              <span key={t} className={`rounded-xl px-4 py-2 text-[15px] font-bold ${t === 'ŠVP' ? 'bg-[#4A5370] text-white' : 'bg-[#E3E6F2]'}`}>{t}</span>
            ))}
          </div>
          <div className="grid gap-3 md:grid-cols-3">
            {[
              ['Matematika', '1., 2. a 6.–9. ročník'],
              ['Fyzika', '6.–9. ročník'],
              ['Prvouka', '1. a 2. ročník'],
            ].map(([subject, grades]) => (
              <div key={subject} className="rounded-2xl border border-[#001161]/10 px-5 py-4">
                <p className="text-[18px] font-bold">{subject}</p>
                <p className="text-[15px] text-[#001161]/65">{grades}</p>
              </div>
            ))}
          </div>
          <p className="max-w-2xl text-[17px]">
            Plán si upravíte ve svém účtu Vividbooks. Škola ho může zveřejnit jako vlastní stránku, tak jako ZŠ Ždírec nad Doubravou.
          </p>
          <div className="flex flex-wrap gap-3">
            <CtaButton onClick={goTrial}>Chci zkušební přístup zdarma</CtaButton>
            <CtaButton ghost href={ZDIREC_PUBLIC_SVP_URL}>Prohlédnout ŠVP ZŠ Ždírec</CtaButton>
          </div>
        </div>
      </section>

      {/* 8 Kdo za tím stojí */}
      <section className="bg-[#F3F4FA] px-4 py-14 md:px-8 md:py-20">
        <div className="mx-auto flex max-w-6xl flex-col gap-6">
          <Eyebrow>Kdo za tím stojí</Eyebrow>
          <H2>Sešity, ve kterých se žák učí tím, že dělá</H2>
          <p className="max-w-2xl text-[18px] leading-relaxed">
            Jsme Vividbooks. Píšeme pracovní sešity pro základní školy a online podporu k nim. Od začátku stavíme na jednom
            principu: žáci informace nepřijímají pasivně, ale objevují je spolu s učitelem. Když přišla revize RVP, nemuseli jsme
            měnit směr. Revize šla tím směrem, kterým jdeme my.
          </p>
          <a
            href={KOSMONOSY_VIDEO_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="flex max-w-xl flex-col gap-1.5 rounded-2xl border border-[#001161]/10 bg-white p-5 transition hover:border-[#001161]/30"
          >
            <span className="text-[13px] font-bold text-[#001161]/55">Video · 8:31</span>
            <span className="text-[20px] font-bold">Vzorová hodina: ZŠ Kosmonosy</span>
            <span className="text-[16px]">Marcela Červová a třída, která s Vividbooks prošla celou fyziku 2. stupně.</span>
          </a>
        </div>
      </section>

      {/* 9 FAQ */}
      <section className="px-4 py-14 md:px-8 md:py-20">
        <div className="mx-auto flex max-w-3xl flex-col gap-4">
          <Eyebrow>Otázky</Eyebrow>
          <H2>Na co se nás učitelé ptají</H2>
          <div>
            {FAQ.map(({ q, a }, i) => (
              <details key={q} open={i === 0} className="group border-b border-[#001161]/10 py-4">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-[18px] font-bold">
                  {q}
                  <span className="text-[22px] text-[#001161]/50 group-open:rotate-45 transition" aria-hidden>+</span>
                </summary>
                <p className="mt-3 text-[16px] leading-relaxed">{a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      {/* 10 Závěr + formulář */}
      <section id="ukazka" className="scroll-mt-6 bg-[#F3F4FA] px-4 py-14 md:px-8 md:py-20">
        <div className="mx-auto flex max-w-6xl flex-col gap-8">
          <div className="flex flex-col gap-4">
            <Eyebrow>Do 1. 9. 2028 zbývají necelé dva školní roky</Eyebrow>
            <H2>Teď máte dvě možnosti</H2>
          </div>
          <div className="grid items-start gap-6 lg:grid-cols-[1fr_520px]">
            <div className="flex flex-col gap-4">
              <div className="rounded-3xl border border-[#001161]/10 bg-white p-6">
                <h3 className="text-[22px] font-bold">Počkat</h3>
                <p className="mt-2 text-[16px] leading-relaxed">
                  Počkat na finální modelové ŠVP, na doporučené učivo a na další úpravy. Pak všechno přepsat za jedno léto.
                </p>
              </div>
              <div className="rounded-3xl border-2 bg-white p-6" style={{ borderColor: ORANGE }}>
                <h3 className="text-[22px] font-bold">Vyzkoušet hodinu, která RVP splňuje</h3>
                <p className="mt-2 text-[16px] leading-relaxed">
                  Vyplňte formulář a dostanete zkušební přístup k materiálům na 14 dní. Zkuste je ve třídě a
                  podle toho se rozhodněte. Zdarma a bez závazku.
                </p>
              </div>
              <p className="text-[15px] text-[#001161]/70">
                Chcete školení pro celou sborovnu? Je zdarma, akreditované a s certifikátem DVPP.{' '}
                <a href={site('/kontakt', standalone)} className="font-bold underline">Napište nám</a>.
              </p>
            </div>
            <div className="rounded-3xl bg-white p-2 shadow-[0_12px_36px_-18px_rgba(0,17,97,0.35)]">
              <TrialRegistrationForm embedded />
            </div>
          </div>
        </div>
      </section>

      {/* Patička */}
      <footer className="px-4 py-8 md:px-8">
        <p className="mx-auto max-w-6xl text-[14px] text-[#001161]/60">
          revizervp.cz provozuje Vividbooks, vydavatel pracovních sešitů a učebních materiálů pro základní školy. Nejsme MŠMT ani NPI
          ČR. Oficiální informace o revizi RVP najdete na{' '}
          <a href="https://revize.rvp.cz" target="_blank" rel="noopener noreferrer" className="underline">revize.rvp.cz</a>. Kontakt:
          hello@vividbooks.com ·{' '}
          <a href="https://www.vividbooks.com" className="underline">vividbooks.com</a>
        </p>
      </footer>
    </main>
  );
}
