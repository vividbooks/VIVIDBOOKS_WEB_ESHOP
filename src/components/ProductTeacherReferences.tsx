import React, { useCallback, useEffect, useRef, useState } from 'react';
import type { TeacherReference } from '../data/teacherReferences';

/**
 * Sekce „Co říkají učitelé“ na stránce sešitu. Karty jedou v pásu se scroll-snapem:
 * na desktopu tři vedle sebe, na mobilu jedna (posun prstem). Šipky a tečky přepínají po stránkách.
 */
/** Podpis recenze: „Lukáš P., ZŠ Nezamyslice“, kde jméno a škola nejsou, původní podpis. */
export const referenceSignature = (r: TeacherReference) => (r.name ? [r.name, r.school].filter(Boolean).join(', ') : r.signature);

/**
 * Recenze v záložce stránky sešitu — klasický seznam jako v e-shopu, bez souhrnu (Vítek 29. 11. 2026).
 * Hvězdičky ani hodnocení nejsou — data je nemají, nic se nevymýšlí.
 */
function TeacherReferencesList({ items, bestseller }: { items: TeacherReference[]; bestseller?: string }) {
  const ff = { fontFamily: "'Fenomen Sans', sans-serif" } as const;
  return (
    <section aria-label="Recenze učitelů" style={ff}>
      {bestseller && (
        <div className="mb-5 flex flex-wrap items-center gap-3 border-b border-[#001161]/8 pb-5">
          <span className="rounded-[8px] bg-[#ff9900] px-2.5 py-1 text-[12px] font-bold uppercase tracking-[0.1em] text-white">{'Bestseller'}</span>
        </div>
      )}
      <ul className="flex flex-col">
        {items.map((r, i) => {
          const sig = referenceSignature(r);
          const role = r.name ? r.signature.split(',').slice(1).join(',').trim() : '';
          return (
            <li key={r.quote} className={`flex gap-4 py-5 ${i > 0 ? 'border-t border-[#001161]/8' : 'pt-0'}`}>
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[12px] bg-[#e9e6ff] text-[16px] font-bold text-[#5b4fd8]" aria-hidden>
                {sig.charAt(0).toUpperCase()}
              </span>
              <div className="min-w-0">
                <p className="text-[15px] font-bold text-[#001161]">{sig}</p>
                {role && <p className="text-[13px] text-[#001161]/50">{role}</p>}
                <p className="mt-2 text-[16px] leading-relaxed text-[#001161]/85">{`„${r.quote}“`}</p>
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

export function ProductTeacherReferences({ lead, items, variant = 'slider', bestseller }: { lead: string; items: TeacherReference[]; variant?: 'slider' | 'list'; bestseller?: string }) {
  if (variant === 'list') return <TeacherReferencesList items={items} bestseller={bestseller} />;
  return <ProductTeacherReferencesSlider lead={lead} items={items} />;
}

function ProductTeacherReferencesSlider({ lead, items }: { lead: string; items: TeacherReference[] }) {
  const trackRef = useRef<HTMLUListElement>(null);
  const [page, setPage] = useState(0);
  const [pages, setPages] = useState(1);

  const measure = useCallback(() => {
    const el = trackRef.current;
    if (!el) return;
    const w = el.clientWidth || 1;
    const total = Math.max(1, Math.ceil(el.scrollWidth / w - 0.05));
    const atEnd = el.scrollLeft >= el.scrollWidth - w - 2;
    setPages(total);
    setPage(atEnd ? total - 1 : Math.min(total - 1, Math.round(el.scrollLeft / w)));
  }, []);

  useEffect(() => {
    measure();
    const el = trackRef.current;
    if (!el) return;
    el.addEventListener('scroll', measure, { passive: true });
    window.addEventListener('resize', measure);
    return () => {
      el.removeEventListener('scroll', measure);
      window.removeEventListener('resize', measure);
    };
  }, [measure, items.length]);

  const goTo = (p: number) => {
    const el = trackRef.current;
    if (!el) return;
    const target = Math.max(0, Math.min(pages - 1, p));
    el.scrollTo({ left: target * el.clientWidth, behavior: 'smooth' });
  };

  const arrow =
    'flex h-10 w-10 items-center justify-center rounded-full border border-[#001161]/15 bg-white text-[#001161] transition hover:border-[#5b4fd8] hover:text-[#5b4fd8] disabled:cursor-default disabled:opacity-30';

  return (
    <section className="max-w-[1240px] mx-auto px-3 sm:px-4 lg:pl-3 lg:pr-6 mt-6 lg:mt-12" aria-label="Reference učitelů">
      <div className="flex items-end justify-between gap-4">
        <div>
          <h2 className="font-['Cooper_Light',serif] text-[30px] leading-tight text-[#001161] md:text-[38px]">
            {'Co říkají učitelé'}
          </h2>
          <p className="mt-2 max-w-[640px] font-['Fenomen_Sans',sans-serif] text-[15px] leading-relaxed text-[#001161]/60">
            {lead}
          </p>
        </div>
        {pages > 1 && (
          <div className="hidden shrink-0 gap-2 md:flex">
            <button type="button" className={arrow} onClick={() => goTo(page - 1)} disabled={page === 0} aria-label="Předchozí reference">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                <path d="M15 18l-6-6 6-6" />
              </svg>
            </button>
            <button type="button" className={arrow} onClick={() => goTo(page + 1)} disabled={page >= pages - 1} aria-label="Další reference">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                <path d="M9 18l6-6-6-6" />
              </svg>
            </button>
          </div>
        )}
      </div>

      <ul
        ref={trackRef}
        className="mt-7 -mx-2 flex snap-x snap-mandatory overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {items.map((r) => (
          <li key={r.quote} className="w-full shrink-0 snap-start px-2 md:w-1/3">
            <div className="flex h-full flex-col rounded-[24px] bg-[#f5f3ff] p-6" style={{ fontFamily: "'Fenomen Sans', sans-serif" }}>
              <span className="font-['Cooper_Light',serif] text-[56px] leading-[0.6] text-[#5b4fd8]/40" aria-hidden>
                {'„'}
              </span>
              <blockquote className="mt-3 flex-1 text-[16px] leading-[1.55] text-[#001161]">{r.quote}</blockquote>
              <p className="mt-5 text-[13px] font-semibold text-[#001161]/55">{referenceSignature(r)}</p>
            </div>
          </li>
        ))}
      </ul>

      {pages > 1 && (
        <div className="mt-5 flex justify-center gap-2" aria-label="Stránky referencí">
          {Array.from({ length: pages }, (_, i) => (
            <button
              key={i}
              type="button"
              aria-current={i === page}
              aria-label={`Reference ${i + 1} z ${pages}`}
              onClick={() => goTo(i)}
              className={`h-2.5 rounded-full transition-all ${i === page ? 'w-7 bg-[#5b4fd8]' : 'w-2.5 bg-[#001161]/20 hover:bg-[#001161]/35'}`}
            />
          ))}
        </div>
      )}
    </section>
  );
}
