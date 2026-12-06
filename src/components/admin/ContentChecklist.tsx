import React from 'react';
import { AlertCircle, AlertTriangle, CheckCircle2, Lightbulb } from 'lucide-react';
import type { ContentCheck } from '../../utils/contentChecks';

const STYLE: Record<ContentCheck['level'], { box: string; Icon: typeof AlertCircle }> = {
  chyba: { box: 'text-[#b4141e]', Icon: AlertCircle },
  pozor: { box: 'text-[#8a5300]', Icon: AlertTriangle },
  tip: { box: 'text-[#001161]/60', Icon: Lightbulb },
};

/** Checklist marketingového agenta nad rozpracovaným záznamem v editoru. */
export function ContentChecklist({ checks, title = 'Kontrola před zveřejněním' }: { checks: ContentCheck[]; title?: string }) {
  const errors = checks.filter((c) => c.level === 'chyba').length;
  if (!checks.length) {
    return (
      <div className="flex items-center gap-2 rounded-[8px] border border-[#cdebd9] bg-[#f1fbf5] px-3 py-2 text-[12px] font-bold text-[#0a7a4a]">
        <CheckCircle2 className="w-4 h-4" /> {title}: vše v pořádku
      </div>
    );
  }
  return (
    <div className={`rounded-[8px] border px-3 py-2.5 ${errors ? 'border-[#f5c2c2] bg-[#fff6f6]' : 'border-[#f3dfb5] bg-[#fffaf0]'}`}>
      <div className="text-[12px] font-bold text-[#001161]/80 mb-1.5">
        {title}: {errors ? `${errors} ${errors === 1 ? 'chyba' : errors < 5 ? 'chyby' : 'chyb'}` : 'upozornění'}
      </div>
      <ul className="flex flex-col gap-1">
        {checks.map((c, i) => {
          const { box, Icon } = STYLE[c.level];
          return (
            <li key={i} className={`flex items-start gap-1.5 text-[12px] leading-snug ${box}`}>
              <Icon className="w-3.5 h-3.5 mt-[1px] shrink-0" />
              <span>{c.text}</span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
