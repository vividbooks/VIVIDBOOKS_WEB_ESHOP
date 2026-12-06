import React, { useState } from 'react';
import { ImageWithFallback } from './figma/ImageWithFallback';

/**
 * Obálka tištěného sešitu v hero detailu produktu.
 * Na najetí myší se kniha nadzvedne a pootevře — stejné úhly a křivky jako načítání sešitu
 * v aplikaci (WorkbookViewPage: obálka rotateY −32°, listy −7°, kniha y −8 px / scale 1.035).
 * Klik (a na dotykovém zařízení ťuknutí) otevře prolistování ukázky; tlačítko pod knihou se při najetí zvýrazní.
 */

/** GSAP power2.inOut / sine.inOut jako CSS křivky. */
const EASE_POWER2_IN_OUT = 'cubic-bezier(0.45, 0, 0.55, 1)';
const EASE_SINE_IN_OUT = 'cubic-bezier(0.37, 0, 0.63, 1)';

export function ProductBookCover({
  src,
  alt,
  imgClassName,
  onOpen,
  onLoad,
  onOpenChange,
}: {
  src: string;
  alt: string;
  imgClassName: string;
  /** Bez handleru se kniha neotevírá a nenabízí prolistování. */
  onOpen?: () => void;
  onLoad?: (e: React.SyntheticEvent<HTMLImageElement>) => void;
  /** Hlásí najetí na knihu — rodič podle toho zvýrazní tlačítko „Prolistovat ukázku“. */
  onOpenChange?: (open: boolean) => void;
}) {
  const [open, setOpenState] = useState(false);
  const setOpen = (next: boolean) => {
    setOpenState(next);
    onOpenChange?.(next);
  };
  const interactive = Boolean(onOpen);
  const isOpen = interactive && open;

  const bookTransform = isOpen ? 'translateY(-8px) scale(1.035)' : 'none';
  const coverTransform = isOpen ? 'rotateY(-32deg) translateX(-2px)' : 'rotateY(0deg)';
  const pagesTransform = isOpen ? 'rotateY(-7deg)' : 'rotateY(0deg)';
  /** Zavřená kniha: listy schované celé pod obálkou, vysunou se až při otevření. */
  const pagesEdgeTransition = `right 0.3s ${EASE_POWER2_IN_OUT}`;

  const content = (
    <div
      className="relative inline-block [transform-style:preserve-3d]"
      style={{
        transform: bookTransform,
        transition: `transform 0.3s ${EASE_SINE_IN_OUT}`,
      }}
    >
      {/* Listy pod obálkou */}
      <div className="absolute inset-0 [transform-style:preserve-3d]" aria-hidden>
        <div className="absolute bottom-[10px] left-[11px] top-[7px] rounded-r-[6px] bg-slate-200/80 shadow-[18px_22px_50px_rgba(23,31,59,0.18)]" style={{ right: isOpen ? -12 : 2, transition: pagesEdgeTransition }} />
        <div className="absolute bottom-[7px] left-[8px] top-[4px] rounded-r-[6px] border-r border-slate-200 bg-white" style={{ right: isOpen ? -8 : 2, transition: pagesEdgeTransition }} />
        <div
          className="absolute bottom-[4px] left-[4px] top-[2px] overflow-hidden rounded-r-[6px] border border-slate-100 bg-white [backface-visibility:hidden]"
          style={{
            right: isOpen ? -4 : 2,
            transformOrigin: 'left center',
            transform: pagesTransform,
            transition: `transform 0.42s ${EASE_POWER2_IN_OUT} ${isOpen ? '0.03s' : '0s'}, ${pagesEdgeTransition}`,
          }}
        >
          <span className="absolute inset-y-6 left-[12%] w-px bg-slate-100" />
          <span className="absolute inset-x-8 top-[18%] h-px bg-slate-100" />
          <span className="absolute inset-x-8 top-[26%] h-px bg-slate-100" />
          <span className="absolute inset-x-8 top-[34%] h-px bg-slate-100" />
        </div>
      </div>

      {/* Obálka */}
      <div
        className="relative z-10 overflow-hidden rounded-[4px] shadow-[0_20px_55px_rgba(23,31,59,0.22)] [backface-visibility:hidden]"
        style={{
          transformOrigin: 'left center',
          transform: coverTransform,
          transition: `transform 0.45s ${EASE_POWER2_IN_OUT}`,
        }}
      >
        <ImageWithFallback
          src={src}
          alt={alt}
          priority
          className={`block ${imgClassName}`}
          onLoad={onLoad}
        />
        <span className="pointer-events-none absolute inset-y-0 left-0 w-4 bg-gradient-to-r from-slate-950/15 to-transparent" />
      </div>

    </div>
  );

  if (!interactive) {
    return <div className="relative z-10 [perspective:1400px]">{content}</div>;
  }

  return (
    <button
      type="button"
      onClick={onOpen}
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
      onFocus={() => setOpen(true)}
      onBlur={() => setOpen(false)}
      aria-label={`Prolistovat ukázku: ${alt}`}
      className="relative z-10 block cursor-pointer border-0 bg-transparent p-0 [perspective:1400px] focus:outline-none"
    >
      {content}
    </button>
  );
}
