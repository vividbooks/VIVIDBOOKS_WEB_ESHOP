import React from 'react';
import { Link } from 'react-router';
import { ArrowRight, Check, FileText } from 'lucide-react';
import { RVP_BIG_CHANGE, RVP_CHANGE, RVP_METHOD } from '../data/noveRvp';
import { RVP_SAMPLE_PAGES } from '../data/rvpSamplePages';
import {
  FYZIKA_CHEMIE_PRINCIPLES,
  MATEMATIKA_2_STUPEN_PRINCIPLES,
  PRIRODOPIS_PRINCIPLES,
  type SubjectMethodPrinciple,
} from '../data/subjectMethodPrinciples';

/**
 * Záložka „Nové RVP“ v detailu sešitu (Vítek 30. 11. 2026): nahoře co nové RVP mění, princip, stavba lekce
 * a příklad výstupu (stejné údaje jako „Po předmětech“ na /nove-rvp), pod tím „ŠVP uděláme za vás“.
 * Video a rámeček okna jsou stejné jako na /nove-rvp — žádné nové assety.
 * Nadpis „Tento sešit je podle nové revize RVP ZV“ chtěl Vítek (30. 11. 2026); termín náběhu tu záměrně není.
 */

const FF = "'Fenomen Sans', sans-serif";
const COOPER = "'Cooper Light', serif";

const SUBJECT: Record<string, { name: string; locative: string; principles: SubjectMethodPrinciple[] }> = {
  fyzika: { name: 'Fyzika', locative: 've fyzice', principles: FYZIKA_CHEMIE_PRINCIPLES },
  chemie: { name: 'Chemie', locative: 'v chemii', principles: FYZIKA_CHEMIE_PRINCIPLES },
  prirodopis: { name: 'Přírodopis', locative: 'v přírodopisu', principles: PRIRODOPIS_PRINCIPLES },
  'matematika-2': { name: 'Matematika', locative: 'v matematice', principles: MATEMATIKA_2_STUPEN_PRINCIPLES },
};

/** Jak titul oslovit: sešit, učebnice, nebo badatelský deník (podle názvu produktu). */
export function rvpProductKind(name?: string) {
  const n = String(name || '');
  if (/badatelsk/i.test(n)) return { this: 'Tento deník', thisLower: 'tento deník', badge: 'Deník', sample: 'Ukázka z deníku' };
  if (/učebnice/i.test(n)) return { this: 'Tato učebnice', thisLower: 'tato učebnice', badge: 'Učebnice', sample: 'Ukázka z učebnice' };
  return { this: 'Tento sešit', thisLower: 'tento sešit', badge: 'Sešit', sample: 'Ukázka ze sešitu' };
}

function Eyebrow({ children, className = '' }: { children: React.ReactNode; className?: string }) {
  return <p className={`m-0 text-[12px] font-extrabold uppercase tracking-[0.12em] text-[#001161]/55 ${className}`}>{children}</p>;
}

export function WorkbookSvpRvp({
  subjectId,
  grade,
  productName,
  sampleSlug,
  planHref,
  svpHref,
}: {
  subjectId: string;
  grade: number;
  /** Název produktu — podle něj věta k řadě (Krok za krokem, Badatelský deník…). */
  productName?: string;
  /** Slug ukázky sešitu (/ukazka/<slug>) — podle něj ukázková stránka s popisky. */
  sampleSlug?: string | null;
  planHref: string;
  svpHref: string;
}) {
  const change = RVP_CHANGE[subjectId];
  const method = RVP_METHOD[subjectId];
  const subject = SUBJECT[subjectId];
  const principle = subject?.principles[0];
  const kind = rvpProductKind(productName);
  const samplePage = sampleSlug ? RVP_SAMPLE_PAGES[sampleSlug] : undefined;
  const bigChange = RVP_BIG_CHANGE[subjectId];
  const seriesNote = bigChange?.series.find((x) => x.match.test(productName || ''))?.text;

  return (
    <div className="flex flex-col gap-5 text-[#001161]" style={{ fontFamily: FF }}>
      {/* 1 Nové RVP v předmětu */}
      <div className="rounded-[24px] bg-white p-5 sm:p-8">
        <Eyebrow className="mb-3 !text-[#ff3b30]">{'Nové RVP'}</Eyebrow>
        <h3 className="mb-3 max-w-3xl text-[28px] leading-[1.15] md:text-[36px] text-balance" style={{ fontFamily: COOPER }}>
          {`${kind.this} je podle nové revize RVP\u00a0ZV`}
        </h3>
        <p className="mb-1 text-[18px] font-bold">{'Co to pro vás znamená?'}</p>
        {change && subject && (
          <p className="mb-5 max-w-2xl text-[16px] leading-relaxed text-[#001161]/75">
            <b className="font-bold text-[#001161]">{`Co nové RVP ${subject.locative} mění: `}</b>
            {change}{' '}
            {`Níže je popsané, jak s\u00a0tím ${kind.thisLower} pracuje: z\u00a0jakého principu vychází, jak je složená lekce a\u00a0k\u00a0jakým výstupům z\u00a0RVP vede.`}
          </p>
        )}


        {bigChange && (
          <div className="mb-8 rounded-[20px] border border-[#ff3b30]/15 bg-[#FFF3F2] p-4 sm:p-6">
            <Eyebrow className="mb-2 !text-[#ff3b30]">{'Velká změna'}</Eyebrow>
            <h4 className="m-0 mb-2 text-[22px] leading-tight md:text-[26px]" style={{ fontFamily: COOPER }}>
              {bigChange.title}
            </h4>
            <p className="m-0 mb-5 max-w-3xl text-[15px] leading-relaxed text-[#001161]/80">{bigChange.lead}</p>
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {bigChange.items.map((it) => (
                <div key={it.title} className="rounded-[14px] bg-white px-4 py-3.5">
                  <p className="m-0 mb-1 text-[15px] font-bold leading-snug">{it.title}</p>
                  <p className="m-0 text-[14px] leading-relaxed text-[#001161]/75">{it.body}</p>
                </div>
              ))}
            </div>
            <div className="mt-5 border-t border-[#ff3b30]/15 pt-4">
              <p className="m-0 mb-1 text-[15px] font-bold">{'Jak je na to postavený tento titul'}</p>
              <p className="m-0 max-w-3xl text-[15px] leading-relaxed text-[#001161]/80">
                {bigChange.seriesLead}
                {seriesNote ? ` ${seriesNote}` : ''}
              </p>
              {bigChange.webinar && (
                <Link
                  to={bigChange.webinar.href}
                  className="mt-3 inline-flex items-center gap-1.5 text-[14px] font-bold text-[#5b4fd8] no-underline hover:underline"
                >
                  {bigChange.webinar.label}
                  <ArrowRight className="h-4 w-4" aria-hidden />
                </Link>
              )}
            </div>
          </div>
        )}

        {samplePage && (
          <div className="mb-8 grid items-start gap-6 rounded-[20px] bg-[#f8f9fc] p-4 sm:p-6 xl:grid-cols-[minmax(0,480px)_1fr] xl:gap-10">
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
                <Eyebrow className="mb-1">{kind.sample}</Eyebrow>
                <h4 className="m-0 text-[22px] leading-tight md:text-[24px]" style={{ fontFamily: COOPER }}>
                  {samplePage.title}
                </h4>
              </div>
              <p className="m-0 text-[15px] leading-relaxed text-[#001161]/75">
                {samplePage.lead}
              </p>
              <ol className="m-0 flex list-none flex-col gap-3.5 p-0">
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
            </div>
          </div>
        )}

        {method && (
          <div className="grid gap-6 md:grid-cols-2 md:gap-10">
            <div className="flex flex-col gap-6">
              {principle && (
                <div className="flex flex-col gap-2">
                  <Eyebrow>{'Princip'}</Eyebrow>
                  <h4 className="m-0 text-[22px] leading-tight md:text-[24px]" style={{ fontFamily: COOPER }}>
                    {principle.title}
                  </h4>
                  <p className="m-0 text-[15px] leading-relaxed text-[#001161]/80">{principle.body}</p>
                </div>
              )}
              <div className="flex flex-col gap-2">
                <Eyebrow>{'Příklad výstupu z RVP, ke kterému to může vést'}</Eyebrow>
                <span className="self-start rounded-lg bg-[#E8EBF4] px-2 py-0.5 font-mono text-[13px]">{method.ovuCode}</span>
                <p className="m-0 text-[18px] leading-snug" style={{ fontFamily: COOPER }}>
                  {`„${method.ovuText}“`}
                </p>
              </div>
            </div>
            <div className="flex flex-col gap-2">
              <Eyebrow>{'Jak je složená lekce'}</Eyebrow>
              <ol className="m-0 flex list-none flex-col gap-2.5 p-0">
                {method.lesson.map((step, i) => (
                  <li key={step} className="flex gap-3 text-[16px] leading-snug">
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#001161] text-[13px] font-bold text-white">
                      {i + 1}
                    </span>
                    <span>{step}</span>
                  </li>
                ))}
              </ol>
            </div>
          </div>
        )}
      </div>

      {/* 2 ŠVP uděláme za vás */}
      <div className="rounded-[24px] bg-white p-5 sm:p-8">
        <Eyebrow className="mb-3 !text-[#E8942A]">{'Moje ŠVP'}</Eyebrow>
        <h3 className="mb-3 max-w-3xl text-[28px] leading-[1.15] md:text-[36px] text-balance" style={{ fontFamily: COOPER }}>
          {'ŠVP uděláme za vás'}
        </h3>
        <p className="mb-6 max-w-2xl text-[16px] leading-relaxed text-[#001161]/75">
          {`Kvůli revizi RVP musí každá škola přepsat ŠVP. Pro ${grade}. ročník ho máte připravené: rozvržení učiva, ŠVP, tematický plán i systém hodnocení podle RVP ZV 2025.`}
        </p>

        <div className="grid items-start gap-6 xl:grid-cols-[1.15fr_1fr] xl:gap-8">
          <div className="overflow-hidden rounded-[20px] border border-[#001161]/15 bg-white shadow-[0_18px_48px_-24px_rgba(0,17,97,0.4)]">
            <div className="flex items-center gap-1.5 border-b border-[#001161]/10 bg-[#F3F4FA] px-4 py-2.5" aria-hidden>
              <span className="h-2.5 w-2.5 rounded-full bg-[#001161]/20" />
              <span className="h-2.5 w-2.5 rounded-full bg-[#001161]/20" />
              <span className="h-2.5 w-2.5 rounded-full bg-[#001161]/20" />
              <span className="ml-3 text-[12px] font-bold text-[#001161]/50">{'Moje ŠVP'}</span>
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
              aria-label="Ukázka Moje ŠVP: rozvržení učiva, ŠVP a tematický plán v aplikaci"
            />
          </div>

          <div className="flex flex-col gap-5">
            <ul className="m-0 flex list-none flex-col gap-2.5 p-0">
              {[
                'Každé téma plánu je napojené na stránky tištěného titulu a na lekce v aplikaci.',
                'Výstupy učení jsou v doslovném znění z nového RVP.',
                'Plán upravíte podle své školy, vytisknete nebo zveřejníte jako stránku školy.',
              ].map((t) => (
                <li key={t} className="flex items-start gap-2.5 text-[15px] leading-snug">
                  <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#5b4fd8]/12">
                    <Check className="h-3.5 w-3.5 text-[#5b4fd8]" aria-hidden />
                  </span>
                  {t}
                </li>
              ))}
            </ul>
            <div className="flex flex-col gap-2 sm:flex-row">
              <Link
                to={svpHref}
                className="flex flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-[14px] bg-[#5b4fd8] px-4 py-3.5 text-center text-[15px] font-bold text-white no-underline shadow-[0_4px_14px_rgba(91,79,216,0.35)] transition-all hover:bg-[#4c40c7] active:scale-[0.98]"
              >
                <FileText className="h-4 w-4 shrink-0" aria-hidden />
                {`Otevřít ŠVP pro ${grade}. ročník`}
              </Link>
              <Link
                to={planHref}
                className="flex flex-1 items-center justify-center gap-2 rounded-[14px] border border-[#5b4fd8]/25 bg-white px-4 py-3.5 text-center text-[15px] font-bold text-[#5b4fd8] no-underline transition-all hover:bg-[#5b4fd8]/10 active:scale-[0.98]"
              >
                {'Tematický plán'}
              </Link>
            </div>
            <p className="-mt-2 m-0 text-center text-[12px] text-[#001161]/50">
              {'Zdarma po registraci, spolu se 14denním zkušebním přístupem do aplikace.'}
            </p>
          </div>
        </div>

        <Link
          to="/nove-rvp"
          className="mt-6 inline-flex items-center gap-1.5 text-[14px] font-bold text-[#5b4fd8] no-underline hover:underline"
        >
          {'Co přináší nové RVP a kdy se mění který ročník'}
          <ArrowRight className="h-4 w-4" aria-hidden />
        </Link>
      </div>
    </div>
  );
}
