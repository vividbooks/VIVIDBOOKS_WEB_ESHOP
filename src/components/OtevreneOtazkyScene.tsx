import React, { useEffect, useRef, useState } from 'react';

/**
 * Úvodní scéna stránky /nove-rvp (stejná jako na revizervp.cz): učitel klade otevřené otázky,
 * postavičky Vividbooks (knihovna póz nove.vividbooks.com/nauky/postavicky) přemýšlejí, hlásí se a odpovídají.
 * Pózy: 01 stojí, 15 přemýšlí, 08 hlásí se, 06 „já to vím!“. Výšky podle vysky.json (Hana = 100 %).
 * Bubliny jako rozhovor ve vlastivědě: ručně malovaný podklad z masek /rvp-scena/*.png.
 * Scéna se škáluje podle své šířky (cqw); spodní okraj rodiče s overflow-hidden dětem usekne nohy.
 */

type Kid = 'lukas' | 'hana' | 'filip' | 'nela';
type Pose = '01' | '15' | '08' | '06';

const KIDS: { id: Kid; ratio: number }[] = [
  { id: 'lukas', ratio: 0.94 },
  { id: 'hana', ratio: 1 },
  { id: 'filip', ratio: 0.9 },
  { id: 'nela', ratio: 0.88 },
];
const POSTAVA: Record<Kid, Record<Pose, number>> = {
  hana: { '01': 1387, '06': 1382, '08': 1337, '15': 1377 },
  lukas: { '01': 1381, '06': 1373, '08': 1334, '15': 1374 },
  filip: { '01': 1368, '06': 1368, '08': 1273, '15': 1368 },
  nela: { '01': 1376, '06': 1380, '08': 1249, '15': 1381 },
};
const POSES: Pose[] = ['01', '15', '08', '06'];
const STEPS: { q: string; kid: Kid; hands: Kid[]; a: string }[] = [
  { q: 'Proč myslíte, že led plave na vodě?', kid: 'lukas', hands: ['lukas', 'filip'], a: 'Protože se nafoukl jako balonek?' },
  { q: 'Jak bychom to mohli ověřit?', kid: 'nela', hands: ['nela', 'hana'], a: 'Olízneme ho a uvidíme!' },
  { q: 'Kde jste to už viděli kolem sebe?', kid: 'filip', hands: ['filip', 'lukas', 'nela'], a: 'V babiččině limonádě!' },
  { q: 'Co by se stalo, kdyby led klesal ke dnu?', kid: 'hana', hands: ['hana', 'nela'], a: 'Celý rybník by zamrzl!' },
];
/** Výška stojící Hany v % šířky scény. */
const HANA = 86;

const allPoses = (pose: Pose): Record<Kid, Pose> => ({ lukas: pose, hana: pose, filip: pose, nela: pose });

const CSS = `
.vb-oq { container-type: inline-size; position: relative; width: 100%; display: flex; flex-direction: column; gap: 3cqw; }
.vb-oq-paint { position: relative; isolation: isolate; }
.vb-oq-paint::before { content: ''; position: absolute; inset: 0; z-index: -1; pointer-events: none; background: var(--vbm-bg); border-radius: 18px; }
.vb-oq-fill { position: absolute; inset: calc(var(--vbm-w) * 0.45); z-index: -1; background: var(--vbm-bg); border-radius: 6px; pointer-events: none; }
.vb-oq-q { align-self: flex-start; max-width: 100%; --vbm-tvar: url('/rvp-scena/blok-1.png'); --vbm-rez: 195; --vbm-w: 30px; --vbm-bg: #fff; padding: 4.6cqw 6cqw 5.2cqw; opacity: 0; transform: translateY(10px) scale(0.96) rotate(-1deg); transform-origin: 20% 100%; transition: opacity .45s ease, transform .5s cubic-bezier(.3,1.5,.5,1); }
.vb-oq-q.on { opacity: 1; transform: rotate(-1deg); }
.vb-oq-q::after { content: ''; position: absolute; inset: 0; z-index: -2; pointer-events: none; background: #001161; border-radius: 18px; transform: translate(1.4cqw, 1.4cqw); }
@supports (-webkit-mask-box-image: none) {
  .vb-oq-paint::before, .vb-oq-q::after { border-radius: 0; -webkit-mask-box-image: var(--vbm-tvar) var(--vbm-rez) fill / var(--vbm-w) stretch; }
}
.vb-oq-who { display: block; font-size: max(.7rem, 2.6cqw); font-weight: 800; letter-spacing: .12em; text-transform: uppercase; color: #9a5a10; margin-bottom: 1cqw; }

.vb-oq-qs { display: grid; }
.vb-oq-qs .vb-oq-text { grid-area: 1 / 1; }
.vb-oq-qs .vb-oq-text.off { visibility: hidden; }
.vb-oq-text { font-family: 'Cooper Light', serif; font-size: max(1.25rem, 7cqw); line-height: 1.15; color: #001161; margin: 0; }
.vb-oq-kids { position: relative; display: flex; justify-content: center; align-items: flex-end; margin: -26cqw -4cqw 0; transform: translateY(26cqw); }
.vb-oq-kid { position: relative; display: grid; justify-items: center; align-items: end; }
.vb-oq-kid + .vb-oq-kid { margin-left: -6cqw; }
.vb-oq-kid img { grid-area: 1 / 1; width: auto; max-width: none; opacity: 0; transform: translateY(4px); transition: opacity .25s ease, transform .35s cubic-bezier(.3,1.6,.5,1); pointer-events: none; }
.vb-oq-kid img.on { opacity: 1; transform: none; }
.vb-oq-a { position: absolute; bottom: calc(100% + 1cqw); left: 50%; width: max-content; max-width: 46cqw; --vbm-tvar: url('/rvp-scena/pas-1.png'); --vbm-rez: 79; --vbm-w: 14px; --vbm-bg: #001161; color: #fff; font-size: max(.85rem, 3.8cqw); font-weight: 600; line-height: 1.3; padding: 2.2cqw 3.6cqw; opacity: 0; transform: translate(-50%, 6px); transition: opacity .35s ease, transform .35s ease; z-index: 3; }
.vb-oq-kid:nth-child(even) .vb-oq-a { --vbm-tvar: url('/rvp-scena/pas-3.png'); }
.vb-oq-kid.talk .vb-oq-a { opacity: 1; transform: translate(-50%, 0); }
.vb-oq-kid:first-child .vb-oq-a { left: 0; transform: translate(0, 6px); }
.vb-oq-kid:first-child.talk .vb-oq-a { transform: none; }
.vb-oq-kid:last-child .vb-oq-a { left: auto; right: 0; transform: translate(0, 6px); }
.vb-oq-kid:last-child.talk .vb-oq-a { transform: none; }
@container (max-width: 440px) { .vb-oq-kids { margin-top: -14cqw; } .vb-oq-a { max-width: 64cqw; } }
`;

export function OtevreneOtazkyScene({ className = '' }: { className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [step, setStep] = useState(0);
  const [qOn, setQOn] = useState(false);
  const [poses, setPoses] = useState<Record<Kid, Pose>>(allPoses('01'));
  const [talking, setTalking] = useState<Kid | null>(null);
  const [visible, setVisible] = useState(false);

  // Animace běží, jen když je scéna vidět.
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setVisible(e.isIntersecting));
    io.observe(el);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    const st = STEPS[step % STEPS.length];
    if (typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setQOn(true);
      setPoses({ ...allPoses('15'), [st.kid]: '06' });
      setTalking(st.kid);
      return;
    }
    if (!visible) return;
    const timers: ReturnType<typeof setTimeout>[] = [];
    const at = (ms: number, fn: () => void) => timers.push(setTimeout(fn, ms));
    setPoses(allPoses('01'));
    setTalking(null);
    setQOn(false);
    at(400, () => setQOn(true));
    KIDS.forEach((k, n) => at(1300 + n * 180, () => setPoses((p) => ({ ...p, [k.id]: '15' }))));
    st.hands.forEach((id, n) => at(2700 + n * 260, () => setPoses((p) => ({ ...p, [id]: '08' }))));
    at(4200, () => {
      setPoses((p) => ({ ...p, [st.kid]: '06' }));
      setTalking(st.kid);
    });
    at(7400, () => {
      setTalking(null);
      setQOn(false);
    });
    at(8000, () => setStep((s) => s + 1));
    return () => timers.forEach(clearTimeout);
  }, [step, visible]);

  const st = STEPS[step % STEPS.length];
  return (
    <div ref={ref} className={`vb-oq ${className}`} aria-hidden>
      <style>{CSS}</style>
      <div className={`vb-oq-q vb-oq-paint${qOn ? ' on' : ''}`}>
        <i className="vb-oq-fill" />
        <span className="vb-oq-who">Učitel</span>
        {/* Všechny otázky ve stejné buňce: bublina má výšku té nejdelší a hlavička neposkakuje. */}
        <div className="vb-oq-qs">
          {STEPS.map((s, n) => (
            <p key={n} className={`vb-oq-text${s === st ? '' : ' off'}`}>
              {s.q}
            </p>
          ))}
        </div>
      </div>
      <div className="vb-oq-kids">
        {KIDS.map((k) => (
          <div key={k.id} className={`vb-oq-kid${talking === k.id ? ' talk' : ''}`}>
            {POSES.map((p) => (
              <img
                key={p}
                src={`/rvp-scena/${k.id}-${p}.webp`}
                alt=""
                className={poses[k.id] === p ? 'on' : ''}
                style={{ height: `${((HANA * k.ratio * 1400) / POSTAVA[k.id][p]).toFixed(2)}cqw` }}
              />
            ))}
            <p className="vb-oq-a vb-oq-paint">
              <i className="vb-oq-fill" />
              {st.kid === k.id ? st.a : ''}
            </p>
          </div>
        ))}
      </div>
    </div>
  );
}
