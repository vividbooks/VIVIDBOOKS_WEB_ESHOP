import { useEffect, useRef, useState } from 'react';

/**
 * Vějíř obálek pro hero slide (pole CMS `heroFanCovers`): obálky stojí v oblouku a každé ~2,2 s se celý vějíř
 * pootočí o jednu obálku. Vyplní rodiče (absolute inset-0), obálky jsou vidět celé.
 * `compact` = úzký telefon (menší obálky, vidět jen ±1 sousední).
 */
export function HeroRotatingFan({
  covers,
  compact = false,
  active = true,
  priority = false,
  intervalMs = 2200,
}: {
  covers: string[];
  compact?: boolean;
  /** Otáčí se jen viditelný slide. */
  active?: boolean;
  priority?: boolean;
  intervalMs?: number;
}) {
  const hostRef = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  const [k, setK] = useState(0);
  const [ready, setReady] = useState(false);
  const n = covers.length;

  useEffect(() => {
    const el = hostRef.current;
    if (!el) return;
    const measure = () => setSize({ w: el.clientWidth, h: el.clientHeight });
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  /* První rozložení bez přechodu, ať obálky „neletí“ z jednoho bodu. */
  useEffect(() => {
    if (!size.w || ready) return;
    const id = requestAnimationFrame(() => requestAnimationFrame(() => setReady(true)));
    return () => cancelAnimationFrame(id);
  }, [size.w, ready]);

  useEffect(() => {
    if (!active || n < 2) return;
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reduce) return;
    const id = window.setInterval(() => {
      if (document.visibilityState === 'hidden') return;
      setK((x) => (x + 1) % n);
    }, intervalMs);
    return () => window.clearInterval(id);
  }, [active, n, intervalMs]);

  if (!n) return null;

  /* Celé obálky ve slidu, nic se neořezává (Vítek 11. 12. 2026: „slider je oříznutý“). Obálka ~1 : 1,41. */
  const bw = compact
    ? Math.max(70, Math.min(size.h * 0.56, size.w * 0.4))
    : Math.max(100, Math.min(size.h * 0.52, size.w * 0.42));
  const stepDeg = compact ? 12 : 15;
  const maxSide = compact ? 1 : 2;
  const bottom = size.h * (compact ? 0.08 : 0.1);

  return (
    <div ref={hostRef} className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden>
      {size.w > 0 &&
        covers.map((src, i) => {
          let p = (((i - k) % n) + n) % n;
          if (p > n / 2) p -= n;
          const a = Math.abs(p);
          return (
            <div
              key={`${i}-${src}`}
              className="absolute left-1/2"
              style={{
                width: bw,
                bottom,
                transformOrigin: '50% 150%',
                transform: `translateX(-50%) rotate(${p * stepDeg}deg) translateY(${a * 8}px) scale(${1 - a * 0.08})`,
                opacity: a > maxSide ? 0 : 1,
                zIndex: 10 - a,
                transition: ready ? 'transform 1s cubic-bezier(.6,.05,.3,1), opacity 1s' : 'none',
                willChange: 'transform',
              }}
            >
              <img
                src={src}
                alt=""
                draggable={false}
                loading={priority || a <= 1 ? 'eager' : 'lazy'}
                decoding="async"
                className="block w-full rounded-[4px]"
                style={{ boxShadow: '0 14px 30px rgba(0,17,97,.25)' }}
              />
            </div>
          );
        })}
    </div>
  );
}
