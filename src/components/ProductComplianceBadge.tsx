import React from 'react';
import { Award, Check } from 'lucide-react';

const COMPLIANCE_BADGE_COLOR = 'rgba(75, 72, 204, 0.88)';

/**
 * Odznaky „Podle RVP“ / „Doložka MŠMT“ — tenký rámeček, book řez, malé kolečko s fajfkou.
 * Varianta `rvp` (Vítek 30. 11. 2026): plný červený odznak s ikonou certifikátu, stejnou jako štítek Nové RVP u ceny.
 */
export function ProductComplianceBadge({
  children,
  variant = 'default',
  onClick,
}: {
  children: React.ReactNode;
  variant?: 'default' | 'rvp';
  onClick?: () => void;
}) {
  const c = COMPLIANCE_BADGE_COLOR;
  const label = (
    <span className="font-['Fenomen_Sans',sans-serif] text-[12px] sm:text-[12px] font-normal leading-tight tracking-tight">
      {children}
    </span>
  );
  if (variant === 'rvp') {
    const cls =
      'inline-flex items-center gap-1.5 pl-1.5 pr-2.5 py-1 rounded-lg border border-solid border-[#ff3b30] bg-[#ff3b30] text-white shrink-0';
    const inner = (
      <>
        <Award className="h-[18px] w-[18px] shrink-0" strokeWidth={2} aria-hidden />
        {label}
      </>
    );
    return onClick ? (
      <button type="button" onClick={onClick} className={`${cls} cursor-pointer transition-colors hover:bg-[#e6352b]`}>
        {inner}
      </button>
    ) : (
      <div className={cls}>{inner}</div>
    );
  }
  return (
    <div
      className="inline-flex items-center gap-1.5 pl-1 pr-2.5 py-1 rounded-lg border border-solid bg-transparent shrink-0"
      style={{ borderColor: c, color: c }}
    >
      <span
        className="flex h-[18px] w-[18px] items-center justify-center rounded-full shrink-0"
        style={{ background: c }}
        aria-hidden
      >
        <Check className="w-2.5 h-2.5 text-white" strokeWidth={2.25} />
      </span>
      {label}
    </div>
  );
}

/** Doložka MŠMT badge — všechny předměty kromě češtiny */
export function subjectShowsMsmtDolozkaBadge(baseSubject: string): boolean {
  const key = baseSubject.trim().toLowerCase();
  if (key === 'český jazyk') return false;
  // ASCII fallback (URL / data bez diakritiky)
  if (key.includes('cesky') && key.includes('jazyk')) return false;
  return true;
}
