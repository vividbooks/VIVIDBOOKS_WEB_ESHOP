import React, { useEffect, useState } from 'react';
import { ClipboardCheck, ChevronDown, ChevronUp, ExternalLink } from 'lucide-react';
import { projectId } from '../../utils/supabase/info';
import { getRequiredEdgeFunctionHeaders } from '../../lib/edgeFunctionHeaders';

const SERVER = `https://${projectId}.supabase.co/functions/v1/make-server-93a20b6f`;
const FONT = { fontFamily: "'Fenomen Sans', sans-serif" };

type Finding = { severity: string; area?: string; url?: string; rule: string; title: string; detail?: string; fix?: string };
type Audit = {
  generatedAt: string;
  stats: { pages?: number; products?: number; findings?: number; critical?: number; byRule?: Record<string, number> };
  fixed?: Array<string | { title: string }>;
  findings: Finding[];
};

const SEVERITY_ORDER: Record<string, number> = { 'kritické': 0, 'důležité': 1, 'drobnost': 2 };
const SEVERITY_COLOR: Record<string, string> = {
  'kritické': 'bg-[#ffe1e1] text-[#b4141e]',
  'důležité': 'bg-[#fff1d6] text-[#8a5300]',
  'drobnost': 'bg-[#eef0f7] text-[#001161]/60',
};

/** Souhrn posledního auditu webu v postranním panelu marketingového agenta. */
export function WebAuditPanel({ onDiscuss }: { onDiscuss: (prompt: string) => void }) {
  const [audit, setAudit] = useState<Audit | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch(`${SERVER}/admin/web-audit`, { headers: await getRequiredEdgeFunctionHeaders(true) });
        const data = await res.json();
        if (!cancelled && data?.ok) setAudit(data.latest);
      } catch {
        /* panel je doplněk — chyba nesmí shodit agenta */
      } finally {
        if (!cancelled) setLoaded(true);
      }
    })();
    return () => { cancelled = true; };
  }, []);

  if (!loaded) return null;

  if (!audit) {
    return (
      <div className="mx-3 mt-3 rounded-[8px] border border-gray-100 px-3 py-2.5" style={FONT}>
        <div className="flex items-center gap-2 text-[12px] font-bold text-[#001161]/70">
          <ClipboardCheck className="w-3.5 h-3.5" /> Audit webu
        </div>
        <p className="text-[11px] text-[#001161]/40 mt-1">Zatím neproběhl.</p>
      </div>
    );
  }

  const sorted = [...audit.findings].sort((a, b) => (SEVERITY_ORDER[a.severity] ?? 3) - (SEVERITY_ORDER[b.severity] ?? 3));
  const critical = audit.findings.filter((f) => f.severity === 'kritické').length;
  const when = new Date(audit.generatedAt).toLocaleString('cs-CZ', { day: 'numeric', month: 'numeric', hour: '2-digit', minute: '2-digit' });

  return (
    <div className="mx-3 mt-3 rounded-[8px] border border-gray-100 bg-white" style={FONT}>
      <button onClick={() => setOpen((v) => !v)} className="w-full flex items-center gap-2 px-3 py-2.5 cursor-pointer text-left">
        <ClipboardCheck className="w-3.5 h-3.5 text-[#7C3AED]" />
        <div className="flex-1 min-w-0">
          <div className="text-[12px] font-bold text-[#001161]/80">Audit webu</div>
          <div className="text-[10px] text-[#001161]/40">
            {when} · {audit.findings.length} nálezů{critical ? ` · ${critical} kritických` : ''}
          </div>
        </div>
        {open ? <ChevronUp className="w-3.5 h-3.5 text-[#001161]/30" /> : <ChevronDown className="w-3.5 h-3.5 text-[#001161]/30" />}
      </button>
      {open && (
        <div className="px-3 pb-3">
          {audit.fixed && audit.fixed.length > 0 && (
            <p className="text-[10px] text-[#0a7a4a] mb-2">Opraveno agentem: {audit.fixed.length}</p>
          )}
          <div className="max-h-[260px] overflow-y-auto flex flex-col gap-1.5">
            {sorted.slice(0, 40).map((f, i) => (
              <div key={i} className="text-[11px] leading-snug text-[#001161]/75">
                <span className={`inline-block rounded-[8px] px-1.5 mr-1 text-[9px] font-bold ${SEVERITY_COLOR[f.severity] || SEVERITY_COLOR['drobnost']}`}>{f.severity}</span>
                {f.title}
                {f.url && (
                  <a href={f.url} target="_blank" rel="noreferrer" className="inline-flex ml-1 align-middle text-[#7C3AED]">
                    <ExternalLink className="w-3 h-3" />
                  </a>
                )}
              </div>
            ))}
          </div>
          <button
            onClick={() => onDiscuss('Projdi poslední audit webu. Seřaď, co opravit nejdřív, a ke každému bodu navrhni konkrétní znění nebo úpravu. Ceny ani tvrzení o produktech nevymýšlej.')}
            className="mt-2 w-full rounded-[8px] bg-[#7C3AED]/8 text-[#7C3AED] text-[11px] font-bold py-1.5 cursor-pointer hover:bg-[#7C3AED]/12"
          >
            Probrat s agentem
          </button>
        </div>
      )}
    </div>
  );
}
