import React from 'react';
import { User2 } from 'lucide-react';
import { lecturerNames } from '../utils/lecturerLabel';
import imgFrantisekCab from '../assets/team/frantisek-cab.png';
import imgVitekSkop from '../assets/team/vitek-skop.png';
import imgMartinaKullova from '../assets/team/martina-kullova.webp';

/**
 * Fotky autorů podle jména (bez titulů, jak je vrátí `lecturerNames`).
 * Kdo tu fotku nemá, dostane kolečko s iniciálami.
 */
const AUTHOR_PHOTOS: Record<string, string> = {
  'František Cáb': imgFrantisekCab,
  'Vítek Škop': imgVitekSkop,
  'Martina Kullová': imgMartinaKullova,
};

function initials(name: string): string {
  const parts = name.trim().split(/\s+/);
  const first = parts[0]?.[0] || '';
  const last = parts.length > 1 ? parts[parts.length - 1][0] : '';
  return `${first}${last}`.toUpperCase();
}

export function ProductAuthors({ autori, accent }: { autori: string; accent: string }) {
  const names = Array.from(new Set(lecturerNames(autori)));

  if (names.length === 0) {
    return (
      <div className="flex items-center gap-2 mb-6">
        <User2 className="w-4 h-4 text-[#001161]/30 flex-shrink-0" />
        <p className="font-['Fenomen_Sans',sans-serif] text-[15px] text-[#001161]/60">{autori}</p>
      </div>
    );
  }

  /** Kolečka jen u autorů, od kterých máme fotku — bez fotky jen jméno. */
  const withPhoto = names.filter((name) => AUTHOR_PHOTOS[name]);

  return (
    <div className="flex items-center gap-3 mb-6">
      {withPhoto.length > 0 ? (
      <div className="flex shrink-0 -space-x-2.5">
        {withPhoto.map((name, i) => {
          const photo = AUTHOR_PHOTOS[name];
          return (
            <span
              key={name}
              title={name}
              className="relative flex h-11 w-11 items-center justify-center overflow-hidden rounded-full border-2 border-white shadow-[0_2px_8px_rgba(0,17,97,0.12)]"
              style={{ zIndex: withPhoto.length - i, background: photo ? '#eef1f7' : accent }}
            >
              {photo ? (
                <img src={photo} alt={name} className="h-full w-full object-cover object-top" loading="lazy" />
              ) : (
                <span className="font-['Fenomen_Sans',sans-serif] text-[13px] font-bold text-white">
                  {initials(name)}
                </span>
              )}
            </span>
          );
        })}
      </div>
      ) : null}
      <div className="min-w-0">
        <p className="font-['Fenomen_Sans',sans-serif] text-[11px] font-bold uppercase tracking-[0.12em] text-[#001161]/40">
          {names.length > 1 ? 'Autoři' : /á$/.test(names[0].split(/\s+/).pop() || '') ? 'Autorka' : 'Autor'}
        </p>
        <p className="font-['Fenomen_Sans',sans-serif] text-[15px] font-semibold leading-snug text-[#001161]/80">
          {names.join(', ')}
        </p>
      </div>
    </div>
  );
}
