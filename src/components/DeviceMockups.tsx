import React from 'react';

/**
 * Mockupy zařízení z Figmy „Vividbooks Web 2.0“ (node 10946:124): tablet naležato a dva telefony.
 * Kreslené kódem — barva rámečku je volitelná (`color`), tmavší obrys, tlačítka a barevný stín
 * se z ní dopočítají. Obsah displeje = children (animace, obrázek, video).
 *
 * Výchozí barvy z návrhu: tablet levandulový #cbd5ef, telefony zelené #19c795.
 * Další připravené odstíny: DEVICE_COLORS.
 */

export const DEVICE_COLORS = {
  lavender: '#cbd5ef',
  green: '#19c795',
  violet: '#7c6cf0',
  navy: '#1d2a6b',
  yellow: '#ffd84d',
  orange: '#ff9a3c',
  pink: '#ff8fb1',
  sky: '#7cc7ff',
} as const;

type MockupProps = {
  /** Barva rámečku (hex nebo klíč z DEVICE_COLORS). */
  color?: string;
  /** Barva displeje (výchozí bílá). */
  screen?: string;
  /** Barevný stín pod zařízením (výchozí zapnuto). */
  shadow?: boolean;
  className?: string;
  style?: React.CSSProperties;
  children?: React.ReactNode;
};

const resolve = (c: string | undefined, fallback: string) =>
  (c && (DEVICE_COLORS as Record<string, string>)[c]) || c || fallback;
/** Tmavší odstín rámečku pro obrys a tlačítka. */
const darker = (c: string, pct = 22) => `color-mix(in srgb, ${c} ${100 - pct}%, #001161)`;
const glow = (c: string, alpha = 45) => `color-mix(in srgb, ${c} ${alpha}%, transparent)`;

/** Tablet naležato (poměr 374 : 269 jako ve Figmě), displej 4 : 3 s tenkým rámečkem. */
export function TabletMockup({ color, screen = '#ffffff', shadow = true, className = '', style, children }: MockupProps) {
  const c = resolve(color, DEVICE_COLORS.lavender);
  return (
    <div className={`relative aspect-[374/269] ${className}`} style={style}>
      {/* tlačítka nahoře */}
      {[13, 21].map((left) => (
        <span
          key={left}
          className="absolute top-0 h-[1.4%] w-[6.8%] -translate-y-full rounded-t-[2px]"
          style={{ left: `${left}%`, background: darker(c, 30) }}
        />
      ))}
      <div
        className="absolute inset-0 rounded-[6.5%/9%] p-[3.9%_4%]"
        style={{
          background: c,
          boxShadow: `inset 0 0 0 1.5px ${darker(c, 18)}${shadow ? `, 0 22px 40px -14px ${glow(c, 85)}, 0 30px 60px -20px ${glow(darker(c, 10), 60)}` : ''}`,
        }}
      >
        <div className="flex h-full w-full items-center justify-center overflow-hidden rounded-[3.2%/4.6%]" style={{ background: screen }}>
          {children}
        </div>
      </div>
    </div>
  );
}

/** Telefon na výšku (poměr 179 : 360), boční tlačítka vlevo i vpravo. */
export function PhoneMockup({ color, screen = '#ffffff', shadow = true, className = '', style, children }: MockupProps) {
  const c = resolve(color, DEVICE_COLORS.green);
  const btn = darker(c, 25);
  return (
    <div className={`relative aspect-[179/360] ${className}`} style={style}>
      {/* boční tlačítka: vlevo dvě (hlasitost), vpravo jedno (zapnutí) */}
      <span className="absolute left-0 top-[22%] h-[8.6%] w-[4.3%] -translate-x-[70%] rounded-l-[3px]" style={{ background: btn }} />
      <span className="absolute left-0 top-[32%] h-[8.6%] w-[4.3%] -translate-x-[70%] rounded-l-[3px]" style={{ background: btn }} />
      <span className="absolute right-0 top-[30%] h-[12%] w-[4.3%] translate-x-[70%] rounded-r-[3px]" style={{ background: btn }} />
      <div
        className="absolute inset-0 rounded-[13%/6.5%] p-[5.4%_5.4%]"
        style={{
          background: c,
          boxShadow: `inset 0 0 0 1.5px ${darker(c, 15)}${shadow ? `, 0 18px 36px -10px ${glow(c, 70)}` : ''}`,
        }}
      >
        <div className="flex h-full w-full items-center justify-center overflow-hidden rounded-[9%/4.5%]" style={{ background: screen }}>
          {children}
        </div>
      </div>
    </div>
  );
}
