import React from 'react';
import { Link } from 'react-router';
import { SEOHead, breadcrumbJsonLd } from './SEOHead';

/**
 * Vividbooks v kostce: fakta na jednom místě a srovnání tištěného sešitu s digitálním přístupem.
 * Hlavně pro vyhledávače a AI asistenty (ChatGPT, Perplexity, AI Overviews) — citují konkrétní,
 * ověřitelná fakta. Každé číslo tu musí sedět s tím, co tvrdí zbytek webu (Vítek 7. 12. 2026).
 */
export const FAKTA_PATH = '/o-vividbooks';

const FF = "'Fenomen Sans', sans-serif";
const COOPER = "'Cooper Light', serif";
const SECTION = 'px-4 py-10 md:px-8 md:py-14';
const INNER = 'mx-auto flex max-w-5xl flex-col gap-6';

const STATS: { value: string; label: string }[] = [
  { value: '700+', label: 'škol pracuje s Vividbooks' },
  { value: '7 let', label: 'tvoříme učební materiály' },
  { value: '1.–9.', label: 'ročník základní školy' },
  { value: '15 ks', label: 'sešitů a škola má základní digitální přístup zdarma' },
];

const SUBJECTS: { stage: string; items: { label: string; to: string; note?: string }[] }[] = [
  {
    stage: '2. stupeň (6.–9. ročník)',
    items: [
      { label: 'Matematika', to: '/predmet/matematika-2-stupen' },
      { label: 'Fyzika', to: '/predmet/fyzika' },
      { label: 'Chemie', to: '/predmet/chemie' },
      { label: 'Přírodopis', to: '/predmet/prirodopis' },
      { label: 'Dějepis', to: '/predmet/dejepis' },
      { label: 'Zeměpis', to: '/predmet/zemepis' },
    ],
  },
  {
    stage: '1. stupeň (1.–5. ročník)',
    items: [
      { label: 'Matematika', to: '/predmet/matematika-1-stupen' },
      { label: 'Český jazyk', to: '/predmet/cesky-jazyk', note: 'písanky, čtení' },
      { label: 'Člověk a jeho svět', to: '/predmet/prvouka', note: 'prvouka, vlastivěda, přírodověda' },
      { label: 'Informatika', to: '/predmet/informatika', note: '4. ročník, od května 2027' },
    ],
  },
];

type Cell = string;
const COMPARE_COLS = ['Tištěný pracovní sešit', 'Základní digitální přístup', 'Rozšířený digitální přístup'] as const;
const COMPARE_ROWS: { label: string; cells: [Cell, Cell, Cell] }[] = [
  {
    label: 'Co to je',
    cells: [
      'Sešit, do kterého žák píše, kreslí a řeší úlohy přímo v hodině.',
      'Online podpora k sešitům pro učitele i žáky.',
      'Celá digitální výuka předmětu nad rámec sešitů.',
    ],
  },
  {
    label: 'Cena',
    cells: [
      'Za kus podle titulu (ceny v katalogu).',
      'Zdarma pro školu od 15 kusů sešitů.',
      'Od 290 Kč měsíčně.',
    ],
  },
  {
    label: 'Co v něm najdete',
    cells: [
      'Úlohy a zadání po lekcích, místo na odpovědi, doložka MŠMT.',
      'Typicky učební text, pracovní listy, metodiky a miniaplikace.',
      'Navíc například lekce s animacemi, testy a procvičování a tvorbu vlastních materiálů.',
    ],
  },
  {
    label: 'Pro koho',
    cells: [
      'Pro každého žáka ve třídě.',
      'Pro školy, které učí z našich sešitů.',
      'Pro učitele, kteří chtějí předmět učit i digitálně.',
    ],
  },
];

const FAQ: { q: string; a: React.ReactNode }[] = [
  {
    q: 'Co je Vividbooks?',
    a: 'České nakladatelství učebních materiálů pro základní školy. Pracovní sešity a tiskoviny propojujeme s online podporou — digitální část výuku doplňuje, nenahrazuje papír.',
  },
  {
    q: 'Kolik stojí digitální přístup?',
    a: 'Základní digitální přístup dostane škola zdarma, když objedná aspoň 15 kusů sešitů. Rozšířený přístup stojí od 290 Kč měsíčně. Co přesně obsahuje, se liší podle předmětu a stupně.',
  },
  {
    q: 'Jsou materiály podle nového RVP?',
    a: (
      <>
        Ano, materiály rozvíjejí kompetence podle revize RVP ZV. Co se mění a co platí k 1. 9. 2028, shrnujeme na stránce{' '}
        <Link to="/nove-rvp" className="font-bold underline underline-offset-2">Nové RVP</Link>.
      </>
    ),
  },
  {
    q: 'Jde to vyzkoušet?',
    a: (
      <>
        Ano, digitální učebnice si učitel vyzkouší zdarma po{' '}
        <Link to="/vyzkousejte" className="font-bold underline underline-offset-2">registraci</Link>. Pravidelně pořádáme také webináře pro učitele zdarma.
      </>
    ),
  },
  {
    q: 'Jak se objednává pro školu?',
    a: (
      <>
        Sešity a licence objednáte přes{' '}
        <Link to="/objednat" className="font-bold underline underline-offset-2">objednávku pro školu</Link>, nebo nám zavolejte na +420 602 227 674.
      </>
    ),
  },
];

function H2({ children }: { children: React.ReactNode }) {
  return (
    <h2 className="text-[28px] leading-[1.1] md:text-[38px] text-balance" style={{ fontFamily: COOPER }}>
      {children}
    </h2>
  );
}

export function FaktaPage() {
  return (
    <div className="w-full bg-white text-[#001161]" style={{ fontFamily: FF }}>
      <SEOHead
        title="Vividbooks v kostce: fakta, předměty a ceny"
        path={FAKTA_PATH}
        description="Vividbooks v kostce: přes 700 škol, učební materiály pro 1.–9. ročník ZŠ, pracovní sešity s doložkou MŠMT a online podpora. Srovnání tištěného sešitu a digitálního přístupu včetně cen."
        jsonLd={[breadcrumbJsonLd([{ name: 'Vividbooks v kostce', url: FAKTA_PATH }])]}
      />

      <section className="m-3 rounded-[36px] bg-[#E8EBF4] md:m-6">
        <div className={`${INNER} px-5 py-10 md:px-10 md:py-14`}>
          <p className="text-[12px] font-extrabold uppercase tracking-[0.12em] text-[#001161]/55">Vividbooks v kostce</p>
          <h1 className="max-w-3xl text-[32px] leading-[1.1] md:text-[46px] text-balance" style={{ fontFamily: COOPER }}>
            Učební materiály pro základní školy: sešity s online podporou
          </h1>
          <p className="max-w-2xl text-[18px] leading-relaxed">
            Vividbooks je české nakladatelství pro 1. i 2. stupeň ZŠ. Žáci pracují v tištěných pracovních sešitech
            s doložkou MŠMT, učitelé mají k nim online podporu: učební texty, lekce, metodiky a nástroje do hodiny.
          </p>
          <dl className="mt-2 grid grid-cols-2 gap-3 md:grid-cols-4">
            {STATS.map((s) => (
              <div key={s.label} className="rounded-[20px] bg-white p-5">
                <dt className="sr-only">{s.label}</dt>
                <dd className="text-[34px] leading-none md:text-[40px]" style={{ fontFamily: COOPER }}>{s.value}</dd>
                <dd className="mt-2 text-[14px] leading-snug text-[#001161]/70">{s.label}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      <section className={SECTION}>
        <div className={INNER}>
          <H2>Předměty</H2>
          <div className="grid gap-4 md:grid-cols-2">
            {SUBJECTS.map((g) => (
              <div key={g.stage} className="rounded-[24px] bg-[#f8f9fc] p-6">
                <h3 className="text-[13px] font-extrabold uppercase tracking-[0.1em] text-[#001161]/55">{g.stage}</h3>
                <ul className="mt-3 flex flex-col gap-2 text-[17px]">
                  {g.items.map((i) => (
                    <li key={i.to}>
                      <Link to={i.to} className="font-bold hover:underline underline-offset-2">{i.label}</Link>
                      {i.note && <span className="text-[#001161]/60"> — {i.note}</span>}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
          <p className="text-[15px] text-[#001161]/70">
            Všechny tituly a ceny najdete v <Link to="/katalog" className="font-bold underline underline-offset-2">katalogu 2027/2028</Link>.
          </p>
        </div>
      </section>

      <section className={SECTION}>
        <div className={INNER}>
          <H2>Tištěný sešit, nebo digitální učebnice?</H2>
          <p className="max-w-2xl text-[17px] leading-relaxed text-[#001161]/80">
            Nejde o volbu jedno, nebo druhé: sešit a online podpora se doplňují. Obsah digitální části se liší podle předmětu a stupně.
          </p>
          <div className="overflow-x-auto rounded-[24px] ring-1 ring-[#001161]/10">
            <table className="w-full min-w-[720px] border-collapse text-left text-[15px] leading-snug">
              <thead>
                <tr className="bg-[#f8f9fc]">
                  <th scope="col" className="w-[160px] p-4" />
                  {COMPARE_COLS.map((c) => (
                    <th key={c} scope="col" className="p-4 text-[16px] font-bold">{c}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {COMPARE_ROWS.map((r) => (
                  <tr key={r.label} className="border-t border-[#001161]/10 align-top">
                    <th scope="row" className="p-4 text-[13px] font-extrabold uppercase tracking-[0.08em] text-[#001161]/55">{r.label}</th>
                    {r.cells.map((c, i) => (
                      <td key={i} className="p-4">{c}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      <section className={SECTION}>
        <div className={INNER}>
          <H2>Časté otázky</H2>
          <div className="flex flex-col divide-y divide-[#001161]/10 rounded-[24px] bg-[#f8f9fc] px-6">
            {FAQ.map((f) => (
              <div key={f.q} className="py-5">
                <h3 className="text-[18px] font-bold">{f.q}</h3>
                <p className="mt-2 text-[16px] leading-relaxed text-[#001161]/80">{f.a}</p>
              </div>
            ))}
          </div>
          <p className="text-[15px] text-[#001161]/70">
            Vividbooks s.r.o. · <a href="tel:+420602227674" className="font-bold">+420 602 227 674</a> ·{' '}
            <a href="mailto:hello@vividbooks.com" className="font-bold">hello@vividbooks.com</a> ·{' '}
            <Link to="/kontakt" className="font-bold underline underline-offset-2">Kontakt</Link>
          </p>
        </div>
      </section>
    </div>
  );
}
