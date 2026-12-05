import React from 'react';
import { ImageWithFallback } from './figma/ImageWithFallback';
import type { SubjectAuthorWithPart } from '../data/subjectAuthors';

function initials(name: string): string {
  const parts = name.split(/\s+/).filter(Boolean);
  return ((parts[0]?.[0] || '') + (parts[parts.length - 1]?.[0] || '')).toUpperCase();
}

function AuthorCard({ author, size }: { author: SubjectAuthorWithPart; size: 'md' | 'sm' }) {
  const circle = size === 'md' ? 'w-[72px] h-[72px] border-4' : 'w-[48px] h-[48px] border-[3px]';
  const nameCls = size === 'md' ? 'text-[19px] md:text-[21px]' : 'text-[16px]';
  return (
    <div className={`flex items-center min-w-0 ${size === 'md' ? 'gap-4' : 'gap-3'}`}>
      <div
        className={`${circle} rounded-full overflow-hidden border-white flex-shrink-0 bg-[#EEF0F8] flex items-center justify-center`}
        style={{ boxShadow: '0 8px 24px rgba(0,17,97,0.13)' }}
      >
        {author.photo ? (
          <ImageWithFallback
            src={author.photo}
            alt={author.name}
            priority
            disableProgressive
            className="w-full h-full max-w-none max-h-none object-cover"
            style={{
              objectPosition: `center ${author.objectPositionY ?? '30%'}`,
              transform: `scale(${author.cropScale ?? 1}) translateY(${author.nudgeY ?? '0px'})`,
              transformOrigin: 'center center',
            }}
          />
        ) : (
          <span
            className="text-[#001161]/45 text-[18px] font-bold tracking-[0.04em]"
            style={{ fontFamily: "'Fenomen Sans', sans-serif" }}
            aria-hidden
          >
            {initials(author.name)}
          </span>
        )}
      </div>
      <div className="min-w-0" style={{ fontFamily: "'Fenomen Sans', sans-serif" }}>
        <p className={`text-[#001161]/40 font-bold uppercase tracking-[0.16em] leading-none ${size === 'md' ? 'text-[12px] mb-1.5' : 'text-[10.5px] mb-1'}`}>
          {author.female ? 'Autorka' : 'Autor'}
          {author.part ? ` · ${author.part}` : ''}
        </p>
        <p className={`text-[#001161] ${nameCls} font-bold leading-tight`}>{author.name}</p>
      </div>
    </div>
  );
}

/** Karty autorů (kulatá fotka + štítek AUTOR/AUTORKA + jméno). Bez autorů nevykreslí nic. */
export function SubjectAuthorCards({
  authors,
  coauthors = [],
  size = 'md',
  className = '',
}: {
  authors: SubjectAuthorWithPart[];
  /** Spoluautoři bez kartičky — vypsaní jménem za autory. */
  coauthors?: string[];
  size?: 'md' | 'sm';
  className?: string;
}) {
  if (!authors.length) return null;
  return (
    <div className={`flex flex-wrap items-center gap-x-10 gap-y-4 ${className}`}>
      {authors.map((a) => (
        <AuthorCard key={a.id} author={a} size={size} />
      ))}
      {coauthors.length > 0 && (
        <div className="min-w-0 max-w-[420px]" style={{ fontFamily: "'Fenomen Sans', sans-serif" }}>
          <p className={`text-[#001161]/40 font-bold uppercase tracking-[0.16em] leading-none ${size === 'md' ? 'text-[12px] mb-1.5' : 'text-[10.5px] mb-1'}`}>
            {'Spoluautoři'}
          </p>
          <p className={`text-[#001161] font-semibold leading-snug ${size === 'md' ? 'text-[16px]' : 'text-[14px]'}`}>{coauthors.join(', ')}</p>
        </div>
      )}
    </div>
  );
}
