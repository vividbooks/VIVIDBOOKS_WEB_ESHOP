import React from 'react';

/**
 * Kladkostroj ve stylu simulace Vividbooks (červená pevná kladka, modrá volná kladka,
 * šedé závaží, černé lano): kurzor stáhne volný konec lana o 16, volná kladka se závažím
 * vyjede o 8 (kladkostroj 2 : 1), obě kladky se otočí. Pak se vše vrátí.
 *
 * Geometrie (viewBox 120 × 130): pevná kladka střed (72, 30), volná (40, 74), poloměr 16.
 * Lano: strop x = 24 → pod volnou kladkou → nahoru x = 56 → přes pevnou → dolů x = 88 ke kurzoru (černý kurzor ve tvaru Figmy).
 */
const ROPE = '#1d1d1b';
const RED = '#F03B50';
const BLUE = '#58A1FF';
const WEIGHT = '#858585';

export function PulleyAnimation({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 120 130" className={className} aria-hidden>
      <style>{`
        .vb-kl { animation-duration: 3s; animation-iteration-count: infinite; animation-timing-function: cubic-bezier(0.45, 0, 0.55, 1); }
        .vb-kl-top { transform-box: fill-box; transform-origin: top; }
        .vb-kl-seg1 { animation-name: vb-kl-seg1; }
        .vb-kl-seg3 { animation-name: vb-kl-seg3; }
        .vb-kl-seg5 { animation-name: vb-kl-seg5; }
        .vb-kl-free { animation-name: vb-kl-free; }
        .vb-kl-hand { animation-name: vb-kl-hand; }
        .vb-kl-spin-red { transform-box: view-box; transform-origin: 72px 30px; animation-name: vb-kl-spin-red; }
        .vb-kl-spin-blue { transform-box: view-box; transform-origin: 40px 74px; animation-name: vb-kl-spin-blue; }
        @keyframes vb-kl-seg1 { 0%, 10% { transform: scaleY(1); } 50%, 60% { transform: scaleY(0.8824); } 100% { transform: scaleY(1); } }
        @keyframes vb-kl-seg3 { 0%, 10% { transform: scaleY(1); } 50%, 60% { transform: scaleY(0.8182); } 100% { transform: scaleY(1); } }
        @keyframes vb-kl-seg5 { 0%, 10% { transform: scaleY(1); } 50%, 60% { transform: scaleY(1.3137); } 100% { transform: scaleY(1); } }
        @keyframes vb-kl-free { 0%, 10% { transform: translateY(0); } 50%, 60% { transform: translateY(-8px); } 100% { transform: translateY(0); } }
        @keyframes vb-kl-hand { 0%, 10% { transform: translateY(0); } 50%, 60% { transform: translateY(16px); } 100% { transform: translateY(0); } }
        @keyframes vb-kl-spin-red { 0%, 10% { transform: rotate(0deg); } 50%, 60% { transform: rotate(57deg); } 100% { transform: rotate(0deg); } }
        @keyframes vb-kl-spin-blue { 0%, 10% { transform: rotate(0deg); } 50%, 60% { transform: rotate(29deg); } 100% { transform: rotate(0deg); } }
        @media (prefers-reduced-motion: reduce) { .vb-kl { animation: none; } }
      `}</style>

      {/* strop */}
      <rect x="12" y="2" width="96" height="4" rx="2" fill={ROPE} fillOpacity="0.18" />

      {/* lano 1: strop → levý bok volné kladky (zkracuje se) */}
      <rect className="vb-kl vb-kl-top vb-kl-seg1" x="23" y="6" width="2" height="68" fill={ROPE} />
      {/* lano 3: pravý bok volné kladky → levý bok pevné (zkracuje se) */}
      <rect className="vb-kl vb-kl-top vb-kl-seg3" x="55" y="30" width="2" height="44" fill={ROPE} />
      {/* lano 5: pravý bok pevné → kurzor (prodlužuje se) */}
      <rect className="vb-kl vb-kl-top vb-kl-seg5" x="87" y="30" width="2" height="51" fill={ROPE} />

      {/* pevná kladka (červená) s černým závěsem */}
      <circle cx="72" cy="30" r="16" fill={RED} />
      <path d="M56 30 A16 16 0 0 1 88 30" fill="none" stroke={ROPE} strokeWidth="2" />
      <g className="vb-kl vb-kl-spin-red">
        <line x1="72" y1="39" x2="72" y2="43" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" />
      </g>
      <path d="M68.4 6 V29.5 a3.6 3.6 0 0 0 7.2 0 V6" fill={ROPE} />

      {/* volná kladka (modrá) se závažím — jede nahoru */}
      <g className="vb-kl vb-kl-free">
        <line x1="40" y1="74" x2="40" y2="95" stroke={ROPE} strokeWidth="3" strokeLinecap="round" />
        <circle cx="40" cy="74" r="16" fill={BLUE} />
        <path d="M24 74 A16 16 0 0 0 56 74" fill="none" stroke={ROPE} strokeWidth="2" />
        <g className="vb-kl vb-kl-spin-blue">
          <circle cx="29" cy="74" r="2.6" fill="#fff" />
        </g>
        {/* závaží */}
        <circle cx="40" cy="98.5" r="3.4" fill="none" stroke={WEIGHT} strokeWidth="1.4" />
        <path d="M31.5 102.5 h17 a1 1 0 0 1 1 0.8 l3 13.4 a1 1 0 0 1 -1 1.2 h-23 a1 1 0 0 1 -1 -1.2 l3 -13.4 a1 1 0 0 1 1 -0.8 z" fill={WEIGHT} />
      </g>

      {/* kurzor ve tvaru Figmy (hrot bez nožičky), černý, táhne za volný konec lana */}
      <g className="vb-kl vb-kl-hand">
        <g transform="translate(88 80.5)">
          <path
            d="M0 0 L9.6 25.5 L13.6 14.2 L24.9 10.4 Z"
            fill="#1d1d1b"
            stroke="#fff"
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
        </g>
      </g>
    </svg>
  );
}
