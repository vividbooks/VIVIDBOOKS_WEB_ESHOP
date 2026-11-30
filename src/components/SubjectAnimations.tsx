import React from 'react';
import { PulleyAnimation } from './PulleyAnimation';

/**
 * Malé animace do karty „Od 15 ks sešitů máte … zdarma“ — jedna za předmět. Každá ukazuje
 * kousek toho, co v aplikaci je (minihra, početník, kvíz, mapa bitvy, Atlas, kresba z učebnice),
 * ve stylu kladkostroje u fyziky: ploché barvy, černé linky, kurzor jako ve Figmě.
 * Všechny mají viewBox 120 × 130, běží v CSS smyčce a při prefers-reduced-motion stojí.
 *
 * Pozor: animovaný prvek nesmí mít atribut `transform` (CSS animace by ho přepsala) —
 * pozice se proto dává obalovému <g>.
 */
const INK = '#1d1d1b';
const NAVY = '#001161';
const VIOLET = '#5b4fd8';
const RED = '#F03B50';
const BLUE = '#58A1FF';
const GRAY = '#858585';
const GREEN = '#05BA84';
const YELLOW = '#FFC94D';
const ORANGE = '#F5A623';
const WOOD = '#8B5E3C';
const PINK = '#FF8FB1';
const FONT = "'Fenomen Sans', sans-serif";

/** Černý kurzor ve tvaru Figmy, hrot v (x, y). */
function Cursor({ x = 0, y = 0 }: { x?: number; y?: number }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <path d="M0 0 L9.6 25.5 L13.6 14.2 L24.9 10.4 Z" fill={INK} stroke="#fff" strokeWidth="1.8" strokeLinejoin="round" />
    </g>
  );
}

type AnimProps = { className?: string };

function Svg({ className, css, children }: { className?: string; css: string; children: React.ReactNode }) {
  return (
    <svg viewBox="0 0 120 130" className={`vb-anim ${className || ''}`} aria-hidden>
      <style>{`${css}\n@media (prefers-reduced-motion: reduce) { .vb-anim * { animation: none !important; } }`}</style>
      {children}
    </svg>
  );
}

/** Keyframes posunu: [procento, x, y] — kurzor (hrot v 0, 0) jede po absolutních bodech. */
function moveKf(name: string, frames: [number, number, number][]): string {
  return `@keyframes ${name} { ${frames.map(([p, x, y]) => `${p}% { transform: translate(${x}px, ${y}px); }`).join(' ')} }`;
}

/** Keyframes průhlednosti: [procento, opacity]. */
function opacityKf(name: string, frames: [number, number][]): string {
  return `@keyframes ${name} { ${frames.map(([p, o]) => `${p}% { opacity: ${o}; }`).join(' ')} }`;
}

/** Kroužek kliknutí v daném procentu smyčky. */
function rippleKf(name: string, at: number): string {
  return `@keyframes ${name} { 0%, ${at}% { transform: scale(0.3); opacity: 0; } ${at + 1}% { opacity: 0.55; } ${at + 7}%, 100% { transform: scale(1.5); opacity: 0; } }`;
}
function Ripple({ cls, x, y }: { cls: string; x: number; y: number }) {
  return <circle className={cls} cx={x} cy={y} r="7" fill="none" stroke={INK} strokeWidth="1.6" style={{ transformBox: 'fill-box', transformOrigin: 'center' }} />;
}

function Check({ x, y, r = 6.5 }: { x: number; y: number; r?: number }) {
  return (
    <g>
      <circle cx={x} cy={y} r={r} fill={GREEN} />
      <path d={`M${x - r * 0.42} ${y} l${r * 0.3} ${r * 0.32} l${r * 0.58} -${r * 0.62}`} fill="none" stroke="#fff" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </g>
  );
}

/* ── Matematika 1. stupeň: minihra „Kde je víc?“ — kurzor klikne na kartu s víc věcmi ─ */
export function MoreLessAnimation({ className = '' }: AnimProps) {
  const card = { y: 34, w: 46, h: 76 };
  const L = 9;
  const R = 65;
  const spots = (n: number, x0: number) => {
    const out: [number, number][] = [];
    const rows = Math.ceil(n / 2);
    const top = card.y + card.h / 2 - ((rows - 1) * 15) / 2;
    for (let i = 0; i < n; i++) {
      const row = Math.floor(i / 2);
      const lastOdd = n % 2 === 1 && i === n - 1;
      out.push([x0 + card.w / 2 + (lastOdd ? 0 : i % 2 === 0 ? -9 : 9), top + row * 15]);
    }
    return out;
  };
  const apple = ([x, y]: [number, number], k: string) => (
    <g key={k}>
      <circle cx={x} cy={y + 1} r="5.6" fill={RED} />
      <path d={`M${x} ${y - 4} q1 -3 3 -3.6`} stroke={WOOD} strokeWidth="1.2" fill="none" strokeLinecap="round" />
      <ellipse cx={x + 3} cy={y - 5} rx="2.6" ry="1.4" fill={GREEN} />
    </g>
  );
  const ball = ([x, y]: [number, number], k: string) => (
    <g key={k}>
      <circle cx={x} cy={y} r="5.6" fill={BLUE} />
      <circle cx={x - 1.8} cy={y - 1.8} r="1.6" fill="#fff" fillOpacity="0.7" />
    </g>
  );
  const css = `
    .vb-ml { animation-duration: 5.2s; animation-iteration-count: infinite; animation-timing-function: cubic-bezier(0.45, 0, 0.55, 1); }
    .vb-ml-r1 { animation-name: vb-ml-r1; } .vb-ml-r2 { animation-name: vb-ml-r2; }
    .vb-ml-ok1 { animation-name: vb-ml-ok1; } .vb-ml-ok2 { animation-name: vb-ml-ok2; }
    .vb-ml-cur { animation-name: vb-ml-cur; }
    .vb-ml-rip1 { animation-name: vb-ml-rip1; } .vb-ml-rip2 { animation-name: vb-ml-rip2; }
    ${opacityKf('vb-ml-r1', [[0, 1], [46, 1], [50, 0], [96, 0], [100, 1]])}
    ${opacityKf('vb-ml-r2', [[0, 0], [46, 0], [50, 1], [96, 1], [100, 0]])}
    ${opacityKf('vb-ml-ok1', [[0, 0], [23, 0], [25, 1], [45, 1], [48, 0], [100, 0]])}
    ${opacityKf('vb-ml-ok2', [[0, 0], [65, 0], [67, 1], [88, 1], [92, 0], [100, 0]])}
    ${moveKf('vb-ml-cur', [[0, 66, 116], [8, 66, 116], [20, 90, 76], [40, 90, 76], [52, 70, 112], [62, 34, 76], [82, 34, 76], [96, 66, 116], [100, 66, 116]])}
    ${rippleKf('vb-ml-rip1', 21)} ${rippleKf('vb-ml-rip2', 63)}`;
  const box = (x: number) => <rect x={x} y={card.y} width={card.w} height={card.h} rx="9" fill="#fff" stroke="#e2dcb3" strokeWidth="2.5" />;
  const ok = (x: number, cls: string) => (
    <g className={`vb-ml ${cls}`}>
      <rect x={x} y={card.y} width={card.w} height={card.h} rx="9" fill="none" stroke={GREEN} strokeWidth="3" />
      <Check x={x + card.w - 3} y={card.y + 3} />
    </g>
  );
  return (
    <Svg className={className} css={css}>
      <rect x="2" y="4" width="116" height="122" rx="14" fill="#F5F1E8" />
      <text x="60" y="24" textAnchor="middle" fontFamily={FONT} fontSize="11" fontWeight="700" fill={INK}>
        {'Kde je víc?'}
      </text>
      {box(L)}
      {box(R)}
      <g className="vb-ml vb-ml-r1">
        {spots(3, L).map((p, i) => apple(p, `a${i}`))}
        {spots(5, R).map((p, i) => apple(p, `b${i}`))}
      </g>
      <g className="vb-ml vb-ml-r2">
        {spots(4, L).map((p, i) => ball(p, `c${i}`))}
        {spots(2, R).map((p, i) => ball(p, `d${i}`))}
      </g>
      {ok(R, 'vb-ml-ok1')}
      {ok(L, 'vb-ml-ok2')}
      <Ripple cls="vb-ml vb-ml-rip1" x={90} y={76} />
      <Ripple cls="vb-ml vb-ml-rip2" x={34} y={76} />
      <g className="vb-ml vb-ml-cur">
        <Cursor />
      </g>
    </Svg>
  );
}

/* ── Matematika 2. stupeň: početník — příklad se vyťuká na matematické klávesnici ─── */
export function PocetnikAnimation({ className = '' }: AnimProps) {
  const KEYS = [
    ['7', '8', '9', ':'],
    ['4', '5', '6', ','],
    ['1', '2', '3', '−'],
    ['0', '.', '=', '+'],
  ];
  const kx = (c: number) => 11 + c * 25;
  const ky = (r: number) => 46 + r * 20;
  const center = (r: number, c: number): [number, number] => [kx(c) + 10.5, ky(r) + 8.5];
  const taps: { key: [number, number]; at: number }[] = [
    { key: [1, 0], at: 20 }, // 4
    { key: [0, 1], at: 34 }, // 8
    { key: [3, 2], at: 48 }, // =
  ];
  const [k4, k8, kEq] = taps.map((t) => center(...t.key));
  const flash = (n: number, at: number) => opacityKf(`vb-pc-f${n}`, [[0, 0], [at - 1, 0], [at, 0.9], [at + 5, 0], [100, 0]]);
  const css = `
    .vb-pc { animation-duration: 5.4s; animation-iteration-count: infinite; animation-timing-function: cubic-bezier(0.45, 0, 0.55, 1); }
    .vb-pc-cur { animation-name: vb-pc-cur; }
    .vb-pc-d1 { animation-name: vb-pc-d1; } .vb-pc-d2 { animation-name: vb-pc-d2; }
    .vb-pc-ok { animation-name: vb-pc-ok; }
    .vb-pc-f0 { animation-name: vb-pc-f0; } .vb-pc-f1 { animation-name: vb-pc-f1; } .vb-pc-f2 { animation-name: vb-pc-f2; }
    ${moveKf('vb-pc-cur', [[0, 104, 122], [8, 104, 122], [18, ...k4], [22, ...k4], [32, ...k8], [36, ...k8], [46, ...kEq], [56, ...kEq], [70, 104, 122], [100, 104, 122]])}
    ${opacityKf('vb-pc-d1', [[0, 0], [20, 0], [21, 1], [90, 1], [94, 0], [100, 0]])}
    ${opacityKf('vb-pc-d2', [[0, 0], [34, 0], [35, 1], [90, 1], [94, 0], [100, 0]])}
    ${opacityKf('vb-pc-ok', [[0, 0], [48, 0], [51, 1], [88, 1], [93, 0], [100, 0]])}
    ${taps.map((t, i) => flash(i, t.at)).join(' ')}`;
  return (
    <Svg className={className} css={css}>
      {/* zadání */}
      <rect x="6" y="6" width="108" height="32" rx="9" fill="#f5f3ff" />
      <text x="13" y="27.5" fontFamily={FONT} fontSize="14" fontWeight="700" fill={NAVY}>
        {'12 · 4 ='}
      </text>
      <rect x="72" y="12" width="36" height="20" rx="5" fill="#fff" stroke={VIOLET} strokeWidth="1.5" />
      <g className="vb-pc vb-pc-ok">
        <rect x="72" y="12" width="36" height="20" rx="5" fill="#e9f7ef" stroke={GREEN} strokeWidth="2" />
      </g>
      <text className="vb-pc vb-pc-d1" x="83" y="27.5" fontFamily={FONT} fontSize="14" fontWeight="700" fill={NAVY}>
        {'4'}
      </text>
      <text className="vb-pc vb-pc-d2" x="91.5" y="27.5" fontFamily={FONT} fontSize="14" fontWeight="700" fill={NAVY}>
        {'8'}
      </text>
      <g className="vb-pc vb-pc-ok">
        <Check x={108} y={12} r={6} />
      </g>
      {/* klávesnice */}
      {KEYS.map((row, r) =>
        row.map((label, c) => {
          const op = c === 3 || label === '=';
          return (
            <g key={`${r}-${c}`}>
              <rect x={kx(c)} y={ky(r)} width="21" height="17" rx="4.5" fill={op ? '#eeecff' : '#fff'} stroke="#d8dbe8" strokeWidth="1" />
              <text x={kx(c) + 10.5} y={ky(r) + 12.2} textAnchor="middle" fontFamily={FONT} fontSize="9.5" fontWeight="700" fill={op ? VIOLET : NAVY}>
                {label}
              </text>
            </g>
          );
        }),
      )}
      {taps.map((t, i) => (
        <rect
          key={i}
          className={`vb-pc vb-pc-f${i}`}
          x={kx(t.key[1])}
          y={ky(t.key[0])}
          width="21"
          height="17"
          rx="4.5"
          fill={VIOLET}
          fillOpacity="0.3"
          opacity="0"
        />
      ))}
      <g className="vb-pc vb-pc-cur">
        <Cursor />
      </g>
    </Svg>
  );
}

/* ── Chemie: Lottie animace z materiálů (Koroze, Krok za krokem) ─────────────────── */
const KOROZE_LOTTIE =
  'https://qypiuvqglsmxdsnyazih.supabase.co/storage/v1/object/public/platform-admin/files/assets/48d19b2f-442d-4816-ae2b-a3ca6910ee8e/lottie/85d0ce78f558cae9b5aa824ce573b5bb11725fd2.json';

/**
 * Lottie z knihovny (Eiffelovka rezne v dešti, rovnice vzniku rzi). Pod ní plakát z posledního
 * snímku: ukáže se při načítání, bez JS a u prefers-reduced-motion. lottie-web se stáhne až tady
 * a animace běží, jen když je karta vidět.
 */
export function MaterialLottie({ src, poster, className = '' }: { src: string; poster: string; className?: string }) {
  const boxRef = React.useRef<HTMLDivElement | null>(null);
  const [ready, setReady] = React.useState(false);
  React.useEffect(() => {
    const box = boxRef.current;
    if (!box || typeof window === 'undefined') return;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    let cancelled = false;
    let anim: { play: () => void; pause: () => void; destroy: () => void; addEventListener?: (e: string, f: () => void) => void } | null = null;
    let visible = false;
    let io: IntersectionObserver | null = null;
    const sync = () => {
      if (!anim) return;
      if (visible && document.visibilityState === 'visible') anim.play();
      else anim.pause();
    };
    (async () => {
      try {
        const [{ default: lottie }, res] = await Promise.all([import('lottie-web/build/player/lottie_light'), fetch(src)]);
        if (!res.ok) return;
        const data = await res.json();
        if (cancelled || !boxRef.current) return;
        anim = lottie.loadAnimation({
          container: boxRef.current,
          renderer: 'svg',
          loop: true,
          autoplay: false,
          animationData: data,
          rendererSettings: { preserveAspectRatio: 'xMidYMid meet', progressiveLoad: false },
        }) as typeof anim;
        anim?.addEventListener?.('DOMLoaded', () => {
          if (cancelled) return;
          setReady(true);
          sync();
        });
        io = new IntersectionObserver(
          (entries) => {
            visible = entries.some((e) => e.isIntersecting);
            sync();
          },
          { threshold: [0, 0.3] },
        );
        io.observe(boxRef.current);
        document.addEventListener('visibilitychange', sync);
      } catch {
        /* animace je jen bonus — při chybě zůstane plakát */
      }
    })();
    return () => {
      cancelled = true;
      io?.disconnect();
      document.removeEventListener('visibilitychange', sync);
      anim?.destroy();
    };
  }, [src]);
  return (
    <span className={`relative block ${className}`} aria-hidden>
      <img
        src={poster}
        alt=""
        loading="lazy"
        className="absolute inset-0 size-full object-contain transition-opacity duration-300"
        style={{ opacity: ready ? 0 : 1 }}
      />
      <span ref={boxRef} className="absolute inset-0 block size-full transition-opacity duration-300" style={{ opacity: ready ? 1 : 0 }} />
    </span>
  );
}

export function CorrosionAnimation({ className = '' }: AnimProps) {
  return <MaterialLottie src={KOROZE_LOTTIE} poster="/animace/koroze-eiffelovka.webp" className={className} />;
}

/* ── Přírodopis: poznávačka — obrázek zvířete a pod ním tři možnosti ──────────────── */
export function QuizAnimation({ className = '' }: AnimProps) {
  const rounds = [
    { emoji: '🦔', options: ['krtek', 'ježek', 'myš'], correct: 1 },
    { emoji: '🦉', options: ['sova', 'čáp', 'datel'], correct: 0 },
  ];
  const optY = (i: number) => 68 + i * 18;
  const css = `
    .vb-qz { animation-duration: 6s; animation-iteration-count: infinite; animation-timing-function: cubic-bezier(0.45, 0, 0.55, 1); }
    .vb-qz-r0 { animation-name: vb-qz-r0; } .vb-qz-r1 { animation-name: vb-qz-r1; }
    .vb-qz-ok0 { animation-name: vb-qz-ok0; } .vb-qz-ok1 { animation-name: vb-qz-ok1; }
    .vb-qz-cur { animation-name: vb-qz-cur; }
    .vb-qz-rip0 { animation-name: vb-qz-rip0; } .vb-qz-rip1 { animation-name: vb-qz-rip1; }
    ${opacityKf('vb-qz-r0', [[0, 1], [46, 1], [50, 0], [96, 0], [100, 1]])}
    ${opacityKf('vb-qz-r1', [[0, 0], [46, 0], [50, 1], [96, 1], [100, 0]])}
    ${opacityKf('vb-qz-ok0', [[0, 0], [24, 0], [26, 1], [46, 1], [48, 0], [100, 0]])}
    ${opacityKf('vb-qz-ok1', [[0, 0], [66, 0], [68, 1], [88, 1], [92, 0], [100, 0]])}
    ${moveKf('vb-qz-cur', [[0, 100, 124], [8, 100, 124], [20, 76, optY(1) + 9], [40, 76, optY(1) + 9], [52, 96, 124], [62, 76, optY(0) + 9], [82, 76, optY(0) + 9], [96, 100, 124], [100, 100, 124]])}
    ${rippleKf('vb-qz-rip0', 22)} ${rippleKf('vb-qz-rip1', 64)}`;
  const option = (label: string, i: number, active: boolean) => {
    const y = optY(i);
    const letter = 'ABC'[i];
    return (
      <g key={label}>
        <rect x="8" y={y} width="104" height="15" rx="7.5" fill={active ? GREEN : '#fff'} stroke={active ? GREEN : '#dfe3ee'} strokeWidth="1.2" />
        <circle cx="17" cy={y + 7.5} r="5" fill={active ? '#fff' : '#f0eeff'} />
        <text x="17" y={y + 10.4} textAnchor="middle" fontFamily={FONT} fontSize="7.5" fontWeight="700" fill={active ? GREEN : VIOLET}>
          {letter}
        </text>
        <text x="27" y={y + 10.8} fontFamily={FONT} fontSize="9.5" fontWeight="700" fill={active ? '#fff' : NAVY}>
          {label}
        </text>
      </g>
    );
  };
  return (
    <Svg className={className} css={css}>
      <rect x="8" y="6" width="104" height="56" rx="10" fill="#e6f7f0" />
      {rounds.map((r, ri) => (
        <g key={ri} className={`vb-qz vb-qz-r${ri}`}>
          <text x="60" y="49" textAnchor="middle" fontSize="38">
            {r.emoji}
          </text>
          {r.options.map((o, i) => option(o, i, false))}
          <g className={`vb-qz vb-qz-ok${ri}`}>{option(r.options[r.correct], r.correct, true)}</g>
        </g>
      ))}
      <Ripple cls="vb-qz vb-qz-rip0" x={76} y={optY(1) + 9} />
      <Ripple cls="vb-qz vb-qz-rip1" x={76} y={optY(0) + 9} />
      <g className="vb-qz vb-qz-cur">
        <Cursor />
      </g>
    </Svg>
  );
}

/* ── Dějepis: mapa bitvy — dvě armády jako komety se střetnou, jedna ustoupí ───────── */
export function BattleAnimation({ className = '' }: AnimProps) {
  const ARMY_A = RED;
  const ARMY_B = '#2F6FE0';
  const a0 = [20, 98];
  const a1 = [54, 64];
  const b0 = [104, 36];
  const b1 = [68, 58];
  const b2 = [96, 84];
  const css = `
    .vb-bt { animation-duration: 5.6s; animation-iteration-count: infinite; animation-timing-function: cubic-bezier(0.45, 0, 0.55, 1); }
    .vb-bt-tr { animation-name: vb-bt-tr; animation-timing-function: linear; }
    .vb-bt-a { animation-name: vb-bt-a; } .vb-bt-b { animation-name: vb-bt-b; }
    .vb-bt-boom { transform-box: fill-box; transform-origin: center; animation-name: vb-bt-boom; }
    .vb-bt-ret { animation-name: vb-bt-ret; }
    .vb-bt-all { animation-name: vb-bt-all; }
    @keyframes vb-bt-tr { 0%, 10% { stroke-dashoffset: 1; } 44%, 100% { stroke-dashoffset: 0; } }
    ${moveKf('vb-bt-a', [[0, 0, 0], [10, 0, 0], [44, a1[0] - a0[0], a1[1] - a0[1]], [64, a1[0] - a0[0], a1[1] - a0[1]], [78, a1[0] - a0[0] + 4, a1[1] - a0[1] + 1], [100, a1[0] - a0[0] + 4, a1[1] - a0[1] + 1]])}
    ${moveKf('vb-bt-b', [[0, 0, 0], [10, 0, 0], [44, b1[0] - b0[0], b1[1] - b0[1]], [62, b1[0] - b0[0], b1[1] - b0[1]], [80, b2[0] - b0[0], b2[1] - b0[1]], [100, b2[0] - b0[0], b2[1] - b0[1]]])}
    @keyframes vb-bt-boom { 0%, 44% { transform: scale(0) rotate(0deg); opacity: 0; } 48% { transform: scale(1.2) rotate(20deg); opacity: 1; } 53% { transform: scale(0.8) rotate(35deg); opacity: 1; } 58% { transform: scale(1.1) rotate(50deg); opacity: 1; } 64%, 100% { transform: scale(0) rotate(70deg); opacity: 0; } }
    @keyframes vb-bt-ret { 0%, 62% { stroke-dashoffset: 1; opacity: 1; } 80%, 100% { stroke-dashoffset: 0; opacity: 1; } }
    ${opacityKf('vb-bt-all', [[0, 1], [88, 1], [95, 0], [100, 0]])}`;
  const star = (cx: number, cy: number, r1: number, r2: number) =>
    Array.from({ length: 16 }, (_, i) => {
      const r = i % 2 === 0 ? r1 : r2;
      const a = (i * Math.PI) / 8;
      return `${i === 0 ? 'M' : 'L'}${(cx + Math.cos(a) * r).toFixed(1)} ${(cy + Math.sin(a) * r).toFixed(1)}`;
    }).join(' ') + ' Z';
  const mid = [(a1[0] + b1[0]) / 2, (a1[1] + b1[1]) / 2];
  return (
    <Svg className={className} css={css}>
      {/* mapa */}
      <rect x="4" y="6" width="112" height="118" rx="12" fill="#F3EBD8" stroke="#E4D7B8" />
      <path d="M78 6 C70 30 88 46 78 66 C70 84 86 100 80 124" fill="none" stroke="#9CC8F5" strokeWidth="5" strokeLinecap="round" />
      {[
        [24, 40, 7],
        [32, 48, 6],
        [96, 108, 7],
        [104, 100, 5],
      ].map(([x, y, r]) => (
        <circle key={`${x}-${y}`} cx={x} cy={y} r={r} fill="#CFE0B4" />
      ))}
      {/* trhací kalendář */}
      <g>
        <rect x="9" y="12" width="28" height="23" rx="3.5" fill="#fff" stroke="#E4D7B8" />
        <path d="M9 15.5 a3.5 3.5 0 0 1 3.5 -3.5 h21 a3.5 3.5 0 0 1 3.5 3.5 v3 h-28 z" fill={RED} />
        <text x="23" y="31" textAnchor="middle" fontFamily={FONT} fontSize="9" fontWeight="700" fill={INK}>
          {'1278'}
        </text>
      </g>
      <g className="vb-bt vb-bt-all">
        {/* stopy komet */}
        <line className="vb-bt vb-bt-tr" x1={a0[0]} y1={a0[1]} x2={a1[0]} y2={a1[1]} pathLength={1} strokeDasharray="1" strokeDashoffset="1" stroke={ARMY_A} strokeOpacity="0.3" strokeWidth="9" strokeLinecap="round" />
        <line className="vb-bt vb-bt-tr" x1={b0[0]} y1={b0[1]} x2={b1[0]} y2={b1[1]} pathLength={1} strokeDasharray="1" strokeDashoffset="1" stroke={ARMY_B} strokeOpacity="0.3" strokeWidth="6" strokeLinecap="round" />
        <line className="vb-bt vb-bt-ret" x1={b1[0]} y1={b1[1]} x2={b2[0]} y2={b2[1]} pathLength={1} strokeDasharray="1" strokeDashoffset="1" stroke={ARMY_B} strokeOpacity="0.45" strokeWidth="2" strokeLinecap="round" />
        {/* armády */}
        <g className="vb-bt vb-bt-a">
          <circle cx={a0[0]} cy={a0[1]} r="6.5" fill={ARMY_A} stroke="#fff" strokeWidth="1.6" />
        </g>
        <g className="vb-bt vb-bt-b">
          <circle cx={b0[0]} cy={b0[1]} r="4.8" fill={ARMY_B} stroke="#fff" strokeWidth="1.6" />
        </g>
        <path className="vb-bt vb-bt-boom" d={star(mid[0], mid[1], 11, 5)} fill={YELLOW} stroke={ORANGE} strokeWidth="1.2" strokeLinejoin="round" />
      </g>
    </Svg>
  );
}

/* ── Zeměpis: aplikace Atlas — klik na stát ukáže hodnotu, přepnutí tématu přebarví mapu ─ */
export function AtlasAnimation({ className = '' }: AnimProps) {
  const clipId = React.useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const HUSTOTA = ['#eef7ff', '#bae6fd', '#38bdf8', '#0284c7', '#075985'];
  const PORODNOST = ['#fff1f2', '#fecdd3', '#fb7185', '#e11d48', '#881337'];
  const countries = [
    { d: 'M44 46 C52 40 64 42 66 50 C68 58 58 60 52 64 C46 68 40 62 41 56 C42 52 38 50 44 46 Z', a: 3, b: 1 },
    { d: 'M70 44 C78 40 90 44 92 52 C94 60 84 62 78 60 C72 58 66 50 70 44 Z', a: 2, b: 0 },
    { d: 'M50 70 C58 66 68 70 68 80 C68 92 60 102 54 100 C48 98 46 86 44 80 C42 74 44 72 50 70 Z', a: 1, b: 4 },
    { d: 'M74 68 C82 66 92 72 90 82 C88 90 80 92 76 88 C72 84 68 74 74 68 Z', a: 0, b: 3 },
    { d: 'M30 60 C34 56 40 58 39 64 C38 70 32 72 29 68 C27 64 27 62 30 60 Z', a: 4, b: 2 },
    { d: 'M78 96 C84 94 90 98 88 102 C86 106 80 106 78 103 C76 100 75 97 78 96 Z', a: 2, b: 4 },
  ];
  const css = `
    .vb-at { animation-duration: 6s; animation-iteration-count: infinite; animation-timing-function: cubic-bezier(0.45, 0, 0.55, 1); }
    ${countries.map((c, i) => `.vb-at-c${i} { animation-name: vb-at-c${i}; } @keyframes vb-at-c${i} { 0%, 52% { fill: ${HUSTOTA[c.a]}; } 58%, 90% { fill: ${PORODNOST[c.b]}; } 96%, 100% { fill: ${HUSTOTA[c.a]}; } }`).join(' ')}
    .vb-at-t0 { animation-name: vb-at-t0; } .vb-at-t1 { animation-name: vb-at-t1; }
    .vb-at-sel { animation-name: vb-at-sel; }
    .vb-at-tip { transform-box: fill-box; transform-origin: 0% 100%; animation-name: vb-at-tip; }
    .vb-at-cur { animation-name: vb-at-cur; }
    .vb-at-rip0 { animation-name: vb-at-rip0; } .vb-at-rip1 { animation-name: vb-at-rip1; }
    ${opacityKf('vb-at-t0', [[0, 1], [52, 1], [55, 0], [92, 0], [96, 1], [100, 1]])}
    ${opacityKf('vb-at-t1', [[0, 0], [52, 0], [55, 1], [92, 1], [96, 0], [100, 0]])}
    ${opacityKf('vb-at-sel', [[0, 0], [18, 0], [20, 1], [44, 1], [47, 0], [100, 0]])}
    @keyframes vb-at-tip { 0%, 18% { transform: scale(0.4); opacity: 0; } 22%, 44% { transform: scale(1); opacity: 1; } 47%, 100% { transform: scale(0.4); opacity: 0; } }
    ${moveKf('vb-at-cur', [[0, 104, 118], [6, 104, 118], [16, 54, 54], [30, 54, 54], [48, 80, 20], [60, 80, 20], [80, 104, 118], [100, 104, 118]])}
    ${rippleKf('vb-at-rip0', 17)} ${rippleKf('vb-at-rip1', 49)}`;
  return (
    <Svg className={className} css={css}>
      <rect x="4" y="6" width="112" height="118" rx="12" fill="#1e2533" />
      {/* přepínač tématu */}
      <rect x="30" y="12" width="60" height="14" rx="7" fill="#2c3547" />
      <g className="vb-at vb-at-t0">
        <circle cx="38" cy="19" r="3" fill={HUSTOTA[2]} />
        <text x="63" y="22" textAnchor="middle" fontFamily={FONT} fontSize="7.5" fontWeight="700" fill="#fff">
          {'Hustota'}
        </text>
      </g>
      <g className="vb-at vb-at-t1">
        <circle cx="38" cy="19" r="3" fill={PORODNOST[2]} />
        <text x="63" y="22" textAnchor="middle" fontFamily={FONT} fontSize="7.5" fontWeight="700" fill="#fff">
          {'Porodnost'}
        </text>
      </g>
      {/* glóbus */}
      <defs>
        <clipPath id={clipId}>
          <circle cx="60" cy="74" r="38" />
        </clipPath>
      </defs>
      <circle cx="60" cy="74" r="38" fill="#151a26" />
      <g clipPath={`url(#${clipId})`}>
        {countries.map((c, i) => (
          <path key={i} className={`vb-at vb-at-c${i}`} d={c.d} fill={HUSTOTA[c.a]} stroke="#fff" strokeWidth="0.8" />
        ))}
        <path className="vb-at vb-at-sel" d={countries[0].d} fill="none" stroke="#fff" strokeWidth="2.4" />
      </g>
      <circle cx="60" cy="74" r="38" fill="none" stroke="#fff" strokeOpacity="0.12" />
      {/* bublina s hodnotou */}
      <g className="vb-at vb-at-tip">
        <rect x="60" y="30" width="50" height="27" rx="6" fill="#fff" />
        <text x="65" y="40.5" fontFamily={FONT} fontSize="7.5" fontWeight="700" fill={NAVY}>
          {'Česko'}
        </text>
        <text x="65" y="50" fontFamily={FONT} fontSize="6.5" fill={NAVY} fillOpacity="0.7">
          {'136 obyv./km²'}
        </text>
        <rect x="65" y="52.5" width="40" height="2" rx="1" fill="#e5e7eb" />
        <rect x="65" y="52.5" width="26" height="2" rx="1" fill={HUSTOTA[3]} />
      </g>
      <Ripple cls="vb-at vb-at-rip0" x={54} y={54} />
      <Ripple cls="vb-at vb-at-rip1" x={80} y={20} />
      <g className="vb-at vb-at-cur">
        <Cursor />
      </g>
    </Svg>
  );
}

/* ── Prvouka / Člověk a jeho svět: strom v ročních obdobích ─────────────────── */
export function TreeAnimation({ className = '' }: AnimProps) {
  const leaf = (n: number, from: number, dx: number) =>
    `@keyframes vb-tr-l${n} { 0%, ${from}% { transform: translate(0, 0) rotate(0deg); opacity: 0; } ${from + 2}% { opacity: 1; } ${from + 9}% { transform: translate(${dx}px, 22px) rotate(120deg); } ${from + 18}% { transform: translate(${-dx / 2}px, 44px) rotate(240deg); opacity: 1; } ${from + 22}%, 100% { transform: translate(${-dx / 2}px, 44px) rotate(240deg); opacity: 0; } }`;
  const css = `
    .vb-tr { animation-duration: 4.4s; animation-iteration-count: infinite; animation-timing-function: cubic-bezier(0.45, 0, 0.55, 1); }
    .vb-tr-crown { transform-box: fill-box; transform-origin: 50% 90%; animation-name: vb-tr-crown; }
    .vb-tr-sun { transform-box: view-box; transform-origin: 98px 22px; animation: vb-tr-sun 12s linear infinite; }
    .vb-tr-l { transform-box: fill-box; transform-origin: center; }
    .vb-tr-l1 { animation-name: vb-tr-l1; } .vb-tr-l2 { animation-name: vb-tr-l2; } .vb-tr-l3 { animation-name: vb-tr-l3; }
    @keyframes vb-tr-crown {
      0%, 22% { fill: ${GREEN}; transform: scale(1); opacity: 1; }
      36%, 44% { fill: ${ORANGE}; transform: scale(1); opacity: 1; }
      66%, 76% { fill: ${ORANGE}; transform: scale(0.7); opacity: 0; }
      77% { fill: ${GREEN}; transform: scale(0.3); opacity: 0; }
      92%, 100% { fill: ${GREEN}; transform: scale(1); opacity: 1; }
    }
    ${leaf(1, 42, 8)} ${leaf(2, 48, -8)} ${leaf(3, 54, 6)}`;
  return (
    <Svg className={className} css={css}>
      <g className="vb-tr-sun">
        {[0, 45, 90, 135, 180, 225, 270, 315].map((a) => {
          const r = (a * Math.PI) / 180;
          return (
            <line
              key={a}
              x1={98 + Math.cos(r) * 11}
              y1={22 + Math.sin(r) * 11}
              x2={98 + Math.cos(r) * 15}
              y2={22 + Math.sin(r) * 15}
              stroke={YELLOW}
              strokeWidth="2.4"
              strokeLinecap="round"
            />
          );
        })}
        <circle cx="98" cy="22" r="8" fill={YELLOW} />
      </g>
      <ellipse cx="60" cy="114" rx="44" ry="5" fill={GREEN} fillOpacity="0.25" />
      <path d="M56 114 V80 Q56 74 50 68 L54 65 Q59 70 60 75 Q61 70 66 65 L70 68 Q64 74 64 80 V114 Z" fill={WOOD} />
      <g className="vb-tr vb-tr-crown" fill={GREEN}>
        <circle cx="48" cy="56" r="16" />
        <circle cx="72" cy="54" r="16" />
        <circle cx="60" cy="40" r="17" />
        <circle cx="60" cy="62" r="14" />
      </g>
      <ellipse className="vb-tr vb-tr-l vb-tr-l1" cx="46" cy="66" rx="4" ry="2.2" fill={ORANGE} />
      <ellipse className="vb-tr vb-tr-l vb-tr-l2" cx="72" cy="62" rx="4" ry="2.2" fill={RED} />
      <ellipse className="vb-tr vb-tr-l vb-tr-l3" cx="60" cy="52" rx="4" ry="2.2" fill={ORANGE} />
    </Svg>
  );
}

/* ── Český jazyk: tužka napíše psací „a“ do linek ───────────────────────────────── */
type Seg = [number, number, number, number, number, number, number, number];
const LETTER_A: Seg[] = [
  [70, 74, 62, 64, 44, 66, 42, 84],
  [42, 84, 41, 98, 56, 104, 63, 92],
  [63, 92, 67, 86, 69, 78, 71, 70],
  [71, 70, 68, 84, 67, 98, 73, 101],
  [73, 101, 78, 103, 83, 98, 88, 93],
];

function bezierPoint(s: Seg, t: number): [number, number] {
  const u = 1 - t;
  const a = u * u * u;
  const b = 3 * u * u * t;
  const c = 3 * u * t * t;
  const d = t * t * t;
  return [a * s[0] + b * s[2] + c * s[4] + d * s[6], a * s[1] + b * s[3] + c * s[5] + d * s[7]];
}

export function PencilAnimation({ className = '' }: AnimProps) {
  const START = 12;
  const END = 70;
  const [x0, y0] = [LETTER_A[0][0], LETTER_A[0][1]];
  const d = `M${x0} ${y0} ` + LETTER_A.map((s) => `C${s[2]} ${s[3]} ${s[4]} ${s[5]} ${s[6]} ${s[7]}`).join(' ');
  // body po křivce a jejich vzdálenost od začátku, aby tužka jela stejnou rychlostí jako inkoust
  const pts: [number, number][] = [[x0, y0]];
  for (const s of LETTER_A) for (let i = 1; i <= 16; i++) pts.push(bezierPoint(s, i / 16));
  const dist = [0];
  for (let i = 1; i < pts.length; i++) dist.push(dist[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  const total = dist[dist.length - 1];
  const frames = [`0%, ${START}% { transform: translate(0px, 0px); }`];
  pts.forEach(([x, y], i) => {
    if (i === 0) return;
    const p = START + ((END - START) * dist[i]) / total;
    frames.push(`${p.toFixed(2)}% { transform: translate(${(x - x0).toFixed(2)}px, ${(y - y0).toFixed(2)}px); }`);
  });
  const [xe, ye] = pts[pts.length - 1];
  frames.push(`84% { transform: translate(${(xe - x0).toFixed(2)}px, ${(ye - y0).toFixed(2)}px); }`, '96%, 100% { transform: translate(0px, 0px); }');
  const css = `
    .vb-pe { animation-duration: 4.4s; animation-iteration-count: infinite; }
    .vb-pe-pen { animation-name: vb-pe-pen; animation-timing-function: linear; }
    .vb-pe-ink { animation-name: vb-pe-ink; animation-timing-function: linear; }
    @keyframes vb-pe-pen { ${frames.join(' ')} }
    @keyframes vb-pe-ink {
      0%, ${START}% { stroke-dashoffset: 1; opacity: 1; }
      ${END}%, 84% { stroke-dashoffset: 0; opacity: 1; }
      93% { stroke-dashoffset: 0; opacity: 0; }
      94%, 100% { stroke-dashoffset: 1; opacity: 0; }
    }`;
  return (
    <Svg className={className} css={css}>
      {/* sešit s linkami: horní, střední (výška malých písmen) a účaří */}
      <rect x="6" y="34" width="108" height="80" rx="6" fill="#fff" stroke={INK} strokeOpacity="0.12" />
      <line x1="6" y1="50" x2="114" y2="50" stroke={BLUE} strokeOpacity="0.25" strokeWidth="1" />
      <line x1="6" y1="70" x2="114" y2="70" stroke={BLUE} strokeOpacity="0.45" strokeWidth="1" strokeDasharray="3 2" />
      <line x1="6" y1="101" x2="114" y2="101" stroke={BLUE} strokeOpacity="0.6" strokeWidth="1" />
      <line x1="16" y1="34" x2="16" y2="114" stroke={RED} strokeOpacity="0.55" strokeWidth="1" />
      <path
        className="vb-pe vb-pe-ink"
        d={d}
        pathLength={1}
        fill="none"
        stroke="#2B2F6B"
        strokeWidth="3"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeDasharray="1"
        strokeDashoffset="1"
      />
      <g transform={`translate(${x0} ${y0})`}>
        <g className="vb-pe vb-pe-pen">
          <g transform="rotate(30)">
            <path d="M0 0 L-4 -10 H4 Z" fill="#F3D2A2" />
            <path d="M0 0 L-1.6 -3.8 H1.6 Z" fill={INK} />
            <rect x="-4" y="-42" width="8" height="32" fill={YELLOW} />
            <rect x="-4" y="-46.5" width="8" height="4.5" fill={GRAY} />
            <rect x="-4" y="-53" width="8" height="7.5" rx="2" fill={PINK} />
          </g>
        </g>
      </g>
    </Svg>
  );
}

/* ── Písanky: tužka napíše „a“ vázaně, nevázaně a velké „A“ ─────────────────────── */
const line = (x1: number, y1: number, x2: number, y2: number): Seg => [x1, y1, x1 + (x2 - x1) / 3, y1 + (y2 - y1) / 3, x1 + ((x2 - x1) * 2) / 3, y1 + ((y2 - y1) * 2) / 3, x2, y2];
const PISMO: { label: string; strokes: Seg[][] }[] = [
  { label: 'vázané písmo', strokes: [LETTER_A] },
  {
    label: 'nevázané písmo',
    strokes: [
      [
        [70, 78, 68, 67, 46, 66, 45, 85],
        [45, 85, 44, 103, 68, 104, 70, 90],
      ],
      [[71, 70, 71, 85, 70, 98, 77, 101]],
    ],
  },
  {
    label: 'velká písmena',
    strokes: [[line(44, 101, 60, 50)], [line(60, 50, 76, 101)], [line(50, 84, 70, 84)]],
  },
];
const PISMO_WINDOWS: [number, number, number, number][] = [
  // začátek psaní, konec psaní, začátek mizení, konec mizení
  [4, 24, 29, 31],
  [36, 56, 61, 63],
  [68, 88, 95, 97],
];

export function PisankaAnimation({ className = '' }: AnimProps) {
  const sample = (segs: Seg[]) => {
    const pts: [number, number][] = [[segs[0][0], segs[0][1]]];
    for (const s of segs) for (let i = 1; i <= 16; i++) pts.push(bezierPoint(s, i / 16));
    const dist = [0];
    for (let i = 1; i < pts.length; i++) dist.push(dist[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    return { pts, dist, len: dist[dist.length - 1] };
  };
  const [x0, y0] = [PISMO[0].strokes[0][0][0], PISMO[0].strokes[0][0][1]];
  const pen: [number, number, number][] = [[0, x0, y0]];
  const inks: { d: string; s: number; e: number; fs: number; fe: number }[] = [];
  const LIFT = 1.6; // procenta na přesun tužky mezi tahy
  PISMO.forEach((v, vi) => {
    const [ws, we, fs, fe] = PISMO_WINDOWS[vi];
    const samples = v.strokes.map(sample);
    const total = samples.reduce((a, b) => a + b.len, 0);
    const writing = we - ws - LIFT * (v.strokes.length - 1);
    let t = ws;
    samples.forEach((sm, si) => {
      const dur = (writing * sm.len) / total;
      sm.pts.forEach(([x, y], i) => pen.push([t + (dur * sm.dist[i]) / sm.len, x, y]));
      const segs = v.strokes[si];
      inks.push({
        d: `M${segs[0][0]} ${segs[0][1]} ` + segs.map((g) => `C${g[2]} ${g[3]} ${g[4]} ${g[5]} ${g[6]} ${g[7]}`).join(' '),
        s: t,
        e: t + dur,
        fs,
        fe,
      });
      t += dur + LIFT;
    });
    const last = samples[samples.length - 1].pts;
    const [lx, ly] = last[last.length - 1];
    pen.push([fe, lx, ly]);
  });
  pen.push([100, x0, y0]);
  const penKf = pen
    .map(([p, x, y]) => `${p.toFixed(2)}% { transform: translate(${(x - x0).toFixed(2)}px, ${(y - y0).toFixed(2)}px); }`)
    .join(' ');
  const inkKf = inks
    .map(
      (k, i) =>
        `.vb-pi-k${i} { animation-name: vb-pi-k${i}; } @keyframes vb-pi-k${i} { 0%, ${k.s.toFixed(2)}% { stroke-dashoffset: 1; opacity: 1; } ${k.e.toFixed(2)}%, ${k.fs}% { stroke-dashoffset: 0; opacity: 1; } ${k.fe}% { stroke-dashoffset: 0; opacity: 0; } ${(k.fe + 0.1).toFixed(2)}%, 100% { stroke-dashoffset: 1; opacity: 0; } }`,
    )
    .join(' ');
  const labelKf = PISMO_WINDOWS.map(([ws, , fs, fe], i) =>
    opacityKf(`vb-pi-l${i}`, [
      [0, i === 0 ? 1 : 0],
      ...(i === 0 ? [] : ([[ws - 3, 0], [ws, 1]] as [number, number][])),
      [fs, 1],
      [fe, 0],
      ...(i === 0 ? ([[97, 0], [100, 1]] as [number, number][]) : ([[100, 0]] as [number, number][])),
    ]),
  ).join(' ');
  const css = `
    .vb-pi { animation-duration: 8s; animation-iteration-count: infinite; animation-timing-function: linear; }
    .vb-pi-pen { animation-name: vb-pi-pen; }
    @keyframes vb-pi-pen { ${penKf} }
    ${inkKf}
    ${PISMO.map((_, i) => `.vb-pi-l${i} { animation-name: vb-pi-l${i}; animation-timing-function: ease-in-out; }`).join(' ')}
    ${labelKf}`;
  return (
    <Svg className={className} css={css}>
      {PISMO.map((v, i) => (
        <text key={v.label} className={`vb-pi vb-pi-l${i}`} x="60" y="24" textAnchor="middle" fontFamily={FONT} fontSize="11" fontWeight="700" fill={NAVY} opacity={i === 0 ? 1 : 0}>
          {v.label}
        </text>
      ))}
      <rect x="6" y="36" width="108" height="78" rx="6" fill="#fff" stroke={INK} strokeOpacity="0.12" />
      <line x1="6" y1="50" x2="114" y2="50" stroke={BLUE} strokeOpacity="0.3" strokeWidth="1" />
      <line x1="6" y1="70" x2="114" y2="70" stroke={BLUE} strokeOpacity="0.45" strokeWidth="1" strokeDasharray="3 2" />
      <line x1="6" y1="101" x2="114" y2="101" stroke={BLUE} strokeOpacity="0.6" strokeWidth="1" />
      <line x1="16" y1="36" x2="16" y2="114" stroke={RED} strokeOpacity="0.55" strokeWidth="1" />
      {inks.map((k, i) => (
        <path
          key={i}
          className={`vb-pi vb-pi-k${i}`}
          d={k.d}
          pathLength={1}
          fill="none"
          stroke="#2B2F6B"
          strokeWidth="3"
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeDasharray="1"
          strokeDashoffset="1"
        />
      ))}
      <g transform={`translate(${x0} ${y0})`}>
        <g className="vb-pi vb-pi-pen">
          <g transform="rotate(30)">
            <path d="M0 0 L-4 -10 H4 Z" fill="#F3D2A2" />
            <path d="M0 0 L-1.6 -3.8 H1.6 Z" fill={INK} />
            <rect x="-4" y="-42" width="8" height="32" fill={YELLOW} />
            <rect x="-4" y="-46.5" width="8" height="4.5" fill={GRAY} />
            <rect x="-4" y="-53" width="8" height="7.5" rx="2" fill={PINK} />
          </g>
        </g>
      </g>
    </Svg>
  );
}

/**
 * Animace podle předmětu do karty „… zdarma od 15 ks“. U předmětu bez vlastní animace vrátí
 * `undefined` a karta ukáže stoh sešitů a ikonu aplikace.
 */
export function subjectAnimationFor(
  category: string | null | undefined,
  { secondStage = false, className = 'h-[110px] w-[110px]' }: { secondStage?: boolean; className?: string } = {},
): React.ReactNode | undefined {
  const c = String(category || '').trim().toLowerCase();
  if (!c) return undefined;
  if (c.includes('matemat')) return secondStage ? <PocetnikAnimation className={className} /> : <MoreLessAnimation className={className} />;
  if (c.includes('fyzik')) return <PulleyAnimation className={className} />;
  if (c.includes('chemi')) return <CorrosionAnimation className={className} />;
  if (c.includes('přírodopis') || c.includes('prirodopis')) return <QuizAnimation className={className} />;
  if (c.includes('zeměpis') || c.includes('zemepis') || c.includes('vlastivěd') || c.includes('vlastived')) return <AtlasAnimation className={className} />;
  if (c.includes('dějepis') || c.includes('dejepis')) return <BattleAnimation className={className} />;
  if (c.includes('prvouk') || c.includes('člověk') || c.includes('clovek') || c.includes('přírodověd') || c.includes('prirodoved'))
    return <TreeAnimation className={className} />;
  if (c.includes('český') || c.includes('cesky') || c.includes('čeština') || c.includes('cestina') || c.includes('jazyk'))
    return <PencilAnimation className={className} />;
  return undefined;
}
