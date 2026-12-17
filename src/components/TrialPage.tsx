import React, { useState, useEffect, useRef, useCallback } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Phone, CheckCircle, BookOpen, Sparkles, User, Search, Building2, AlertCircle, CheckCircle2, Clock, Loader2, Mail, Users, MessageCircle, ExternalLink } from 'lucide-react';
import { Link, useLocation, useSearchParams } from 'react-router';
import { SEOHead } from './SEOHead';
import { projectId, publicAnonKey } from '../utils/supabase/info';
import { ImageWithFallback } from './figma/ImageWithFallback';
import { flashInvalidField } from '../utils/formFieldHighlight';
import {
  requestTrialCallback,
  resolveTrialBackend,
  submitTrial,
  type FreeTrialFields,
  type FreeTrialSubmitResult,
} from '../utils/trialSubmit';
import { TrialTrainingVideosList } from './TrialTrainingVideosList';
import { isValidEmailFormat, EMAIL_FORMAT_HINT_CS } from '../utils/emailValidation';
import { APP_ENTRY_PATH, APP_PREVIEW_URL, APP_SITE_ORIGIN } from '../config/publicUrls';
import { clarityEvent, clarityUpgrade, setClarityTag } from '../lib/clarity';
import { trackWebEvent } from '../utils/webAnalytics';

/**
 * T-537: kroky formuláře trialu do vlastního měření (`web_events`, vyhodnocuje marketing).
 * Bez osobních údajů — jen název kroku a důvod (text chyby, stav školy z CRM).
 */
function trialStep(event: string, props: Record<string, unknown> = {}) {
  try {
    trackWebEvent({ event, path: window.location.pathname, props });
  } catch { /* měření nesmí rozbít registraci */ }
}

/**
 * T-537: úspěšná registrace → `dataLayer` jednou za návštěvu. V GTM na ni má viset GA4 `trial_signup`,
 * konverze Google Ads a Meta StartTrial (dřív visely na automatickém `form_submit`, který chodil i vícekrát).
 */
function pushTrialSignupOnce(result: string) {
  try {
    const KEY = 'vb_trial_signup_ok';
    if (sessionStorage.getItem(KEY)) return;
    sessionStorage.setItem(KEY, '1');
  } catch { /* bez sessionStorage pošleme i tak */ }
  try {
    window.dataLayer = window.dataLayer ?? [];
    window.dataLayer.push({ event: 'trial_signup_ok', trial_result: result });
  } catch { /* nic */ }
}

/**
 * `/vyzkousejte?to=/knihovna/...` — po registraci vede „Otevřít aplikaci“ rovnou na dané místo
 * v nové aplikaci (např. tématický plán a ŠVP z detailu sešitu). Jen cesty v knihovně aplikace.
 */
/** Z čeho učitel přišel (`?to=…/moje-svp?tab=…&grade=…`) — nadpis registrace místo obecného „14 dní zdarma“. */
function trialSvpContext(): { title: string; text: string } | null {
  if (typeof window === 'undefined') return null;
  const to = new URLSearchParams(window.location.search).get('to') || '';
  const m = to.match(/^\/knihovna\/stupen-2\/([a-z-]+)\/moje-svp\?(.*)$/);
  if (!m) return null;
  const q = new URLSearchParams(m[2]);
  const subject: Record<string, string> = { fyzika: 'fyziky', chemie: 'chemie', prirodopis: 'přírodopisu', matematika: 'matematiky' };
  const name = subject[m[1]];
  if (!name) return null;
  const grade = q.get('grade');
  const what = q.get('tab') === 'svp' ? 'Vzorové ŠVP' : 'Tematický plán';
  return {
    title: `${what} ${name}${grade ? ` pro\u00a0${grade}.\u00a0ročník` : ''}`,
    text: 'K sešitu máme hotový tematický plán i vzorové ŠVP. Zaregistrujte se zdarma a po registraci je hned otevřete v aplikaci. Získáte tím i 14denní zkušební přístup ke všem materiálům Vividbooks.',
  };
}

function trialReturnHref(): string {
  if (typeof window === 'undefined') return APP_ENTRY_PATH;
  const to = new URLSearchParams(window.location.search).get('to') || '';
  return /^\/knihovna\/[^\s]*$/.test(to) && !to.startsWith('//') ? `${APP_SITE_ORIGIN}${to}` : APP_ENTRY_PATH;
}

import {
  DEPUTY_SCHOOL_STAGES,
  TEACHER_SUBJECTS_1ST,
  TEACHER_SUBJECTS_2ND,
  givenNameWithoutTitles,
} from '../utils/trialSubjectOptions';
import { SubjectCheckbox } from './TrialSubjectCheckbox';

// Telefony obchodního týmu — stejný zdroj jako ContactPage
const TEAM_PHONES: Record<string, string> = {
  'iveta@vividbooks.com':   '+420 774 935 055',
  'eva.b@vividbooks.com':   '+420 775 195 709',
  'eduard@vividbooks.com':  '+420 602 227 674',
  'gabriela@vividbooks.com':'+420 605 870 896',
};

// Fotky obchodního týmu — stejný zdroj jako ContactPage
const TEAM_PHOTOS: Record<string, string> = {
  'iveta@vividbooks.com':   'https://cdn.prod.website-files.com/5dfa34b974e1f6e9cbef33b5/66b10b0f591597464fe410a0_obchodni-zastupce-vividbooks-iveta-fiserova.webp',
  'eva.b@vividbooks.com':   'https://cdn.prod.website-files.com/5dfa34b974e1f6e9cbef33b5/66b10b0fed611ead6c658025_obchodni-zastupce-vividbooks-eva-bukolska.webp',
  'eduard@vividbooks.com':  'https://cdn.prod.website-files.com/5dfa34b974e1f6e9cbef33b5/66b10b0f6373773f769b3a3b_obchodni-zastupce-vividbooks-eduard-malachovsky.webp',
  'gabriela@vividbooks.com':'https://cdn.prod.website-files.com/5dfa34b974e1f6e9cbef33b5/68499506e61fe43631528e42_gabriela-vividbooks.avif',
};

const SERVER = `https://${projectId}.supabase.co/functions/v1/make-server-93a20b6f`;

/** Skryté ve výchozím stavu. Zapnutí: VITE_SHOW_PIPEDRIVE_ICO_DEBUG=true nebo ?pipedriveDebug=1 */
function showPipedriveIcoDebugControls(): boolean {
  if (import.meta.env.VITE_SHOW_PIPEDRIVE_ICO_DEBUG === 'true') return true;
  if (typeof window !== 'undefined' && /(?:^|[?&])pipedriveDebug=1(?:&|$)/.test(window.location.search)) return true;
  return false;
}

const POSITIONS = [
  'U\u010ditel/ka',
  '\u0158editel/ka',
  'Z\u00e1stupce/kyn\u011b \u0159editele',
  'Metodik/\u010dka',
  'Rodi\u010d',
  'Jin\u00e9',
];

/**
 * Předměty a stupně (hodnoty jako ve Webflow) sdílí trial formulář
 * s jednoklikovým trialem po webináři — viz `src/utils/trialSubjectOptions.ts`.
 */

const INPUT_CLASS =
  "w-full text-[15px] text-[#001161] bg-white border border-[#001161]/12 rounded-xl px-5 py-3.5 outline-none focus:border-[#7C3AED] focus:ring-2 focus:ring-[#7C3AED]/20 transition-all placeholder:text-[#001161]/35";

const FF = { fontFamily: "'Fenomen Sans', sans-serif" } as const;

/** E-mail už v legacy DB u školy — místo holé chyby ukážeme kontakt obchodníka z CRM (pokud známe IČO). */
function TrialEmailUsedInSchoolPanel({
  owner,
  schoolName,
  ico,
  colleagues,
}: {
  owner: PdOwner | null;
  schoolName: string;
  ico: string;
  colleagues: string[];
}) {
  const mailSubject = encodeURIComponent(`Žádost o přístupové kódy Vividbooks – ${schoolName || ico}`);
  const mailBody = encodeURIComponent(
    `Dobrý den${owner?.firstName ? ` ${owner.firstName}` : ''},\n\nžádám o přístupové kódy k digitálním učebnicím Vividbooks pro naši školu:\n\nŠkola: ${schoolName || '–'}\nIČO: ${ico || '–'}\n\nDěkuji za vyřízení.`,
  );
  const fallbackMail = 'hello@vividbooks.com';
  const contactMail = owner?.email || fallbackMail;
  const teamPhone = owner?.email ? TEAM_PHONES[owner.email.toLowerCase()] : undefined;

  return (
    <motion.div
      initial={{ opacity: 0, y: -4 }}
      animate={{ opacity: 1, y: 0 }}
      className="rounded-2xl overflow-hidden border border-violet-200 bg-[#f5f3ff]"
    >
      <div className="flex items-start gap-2.5 px-4 pt-4 pb-2">
        <AlertCircle className="w-4 h-4 shrink-0 text-violet-700 mt-0.5" aria-hidden />
        <p style={FF} className="text-[13px] text-[#001161]/85 leading-relaxed m-0">
          {
            'Tento e-mail je u vaší školy už v systému Vividbooks. Nový přístup z formuláře nezískáte — obraťte se na kolegy ve škole nebo na vašeho obchodního zástupce. Brzy vás bude kontaktovat náš obchodní zástupce a navrhne další postup. Pokud nechcete čekat, ozvěte se mu vy na kontakty níže.'
          }
        </p>
      </div>
      <div className="px-4 pb-4 space-y-3">
        {colleagues.length > 0 ? (
          <p style={FF} className="text-[12px] text-[#001161]/75 m-0 leading-snug">
            <span className="font-bold text-[#001161]">{'Kolegové s přístupem: '}</span>
            {colleagues.join(', ')}
          </p>
        ) : null}
        <div className="bg-white rounded-xl overflow-hidden border border-violet-100">
          <div className="flex items-center gap-3 p-3.5">
            <div className="w-12 h-12 rounded-full overflow-hidden shrink-0 bg-[#7C3AED]/10 flex items-center justify-center">
              {(owner && (TEAM_PHOTOS[owner.email?.toLowerCase()] || owner.photoUrl)) ? (
                <ImageWithFallback
                  src={TEAM_PHOTOS[owner.email?.toLowerCase()] || owner.photoUrl}
                  alt={owner.firstName || owner.name}
                  className="w-full h-full object-cover object-top"
                />
              ) : (
                <ImageWithFallback
                  src={TEAM_PHOTOS['gabriela@vividbooks.com']}
                  alt="Gabriela"
                  className="w-full h-full object-cover object-top"
                />
              )}
            </div>
            <div className="flex-1 min-w-0">
              <p style={FF} className="text-[11px] text-[#001161]/45 mb-0.5">
                {owner ? 'O vaši školu se stará:' : 'Kontaktujte nás:'}
              </p>
              <p style={FF} className="text-[15px] font-bold text-[#7C3AED] leading-tight truncate">
                {owner?.name || 'Tým Vividbooks'}
              </p>
            </div>
            <a
              href={`mailto:${contactMail}?subject=${mailSubject}&body=${mailBody}`}
              className="shrink-0 inline-flex items-center gap-1.5 text-white font-bold text-[12px] px-3 py-2 rounded-lg no-underline transition-all hover:opacity-90"
              style={{ ...FF, backgroundColor: '#7C3AED' }}
            >
              <MessageCircle className="w-3.5 h-3.5" />
              {'Napsat o přístup'}
            </a>
          </div>
          <div className="flex items-stretch border-t border-violet-100">
            <a
              href={`mailto:${contactMail}`}
              className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2.5 no-underline transition-colors hover:bg-violet-50 min-w-0 text-[12px] font-semibold text-[#7C3AED]"
              style={FF}
            >
              <Mail className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">{contactMail}</span>
            </a>
            {teamPhone ? (
              <>
                <div className="w-px self-stretch bg-violet-100" />
                <Link
                  to="/kontakt"
                  className="shrink-0 inline-flex items-center gap-1.5 px-3.5 py-2.5 no-underline transition-colors hover:bg-violet-50 font-bold text-[13px] text-[#7C3AED]"
                  style={FF}
                >
                  <Phone className="w-3.5 h-3.5 shrink-0" />
                  {teamPhone}
                </Link>
              </>
            ) : null}
          </div>
        </div>
      </div>
    </motion.div>
  );
}

interface VvbIdentity {
  email: string; name: string; webinarId?: string; webinarTitle?: string;
  trialActivated: boolean; since: string; expires?: string;
}
interface SchoolResult { ico: string; name: string; address?: string; }
export interface PdOwner { name: string; firstName: string; email: string; phone: string; photoUrl: string; }

/** Obchodníci, kteří nesouhlasí se zveřejněním kontaktu — kartu „O vaši školu se stará“ za ně neukazujeme
 *  (místo nich obecný kontakt hello@vividbooks.com). Stejný seznam filtruje i server (`school-pipedrive-check`). */
const HIDDEN_OWNER_EMAILS = new Set(['jiri@vividbooks.com']);

export function publicTrialOwner(owner: PdOwner | null): PdOwner | null {
  if (!owner) return null;
  if (HIDDEN_OWNER_EMAILS.has(String(owner.email || '').trim().toLowerCase())) return null;
  return owner;
}
export type PipedriveStatus =
  | 'new'
  | 'known'
  | 'in_progress'
  | 'past_request'
  | 'active_trial'
  | 'active_subscription'
  | 'unknown'
  | 'invalid'
  | null;

function useDebouncedCallback<T extends (...args: any[]) => void>(fn: T, delay: number) {
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  return useCallback((...args: Parameters<T>) => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => fn(...args), delay);
  }, [fn, delay]);
}

/* ── PD config ── */
const PD_CFG: Record<string, { color: string; bg: string; border: string; icon: React.ReactNode }> = {
  new:                 { color: '#16a34a', bg: '#f0fdf4', border: '#bbf7d0', icon: <CheckCircle2 className="w-4 h-4" /> },
  known:               { color: '#d97706', bg: '#fffbeb', border: '#fde68a', icon: <Building2 className="w-4 h-4" /> },
  in_progress:         { color: '#2563eb', bg: '#eff6ff', border: '#bfdbfe', icon: <Clock className="w-4 h-4" /> },
  past_request:        { color: '#d97706', bg: '#fffbeb', border: '#fde68a', icon: <Clock className="w-4 h-4" /> },
  active_trial:        { color: '#7C3AED', bg: '#f5f3ff', border: '#ddd6fe', icon: <BookOpen className="w-4 h-4" /> },
  active_subscription: { color: '#7C3AED', bg: '#f5f3ff', border: '#ddd6fe', icon: <Sparkles className="w-4 h-4" /> },
  unknown:             { color: '#94a3b8', bg: '#f8fafc', border: '#e2e8f0', icon: <AlertCircle className="w-4 h-4" /> },
};

/* ── School autocomplete ── */
export function SchoolSearch({
  schoolName, ico, onSelect, onIcoChange,
  pdStatus, pdMessage, pdLoading, colleagues, owner, products,
  hidePipedriveStatusCard,
  pipedriveDebug,
  readOnly,
}: {
  schoolName: string; ico: string;
  onSelect: (name: string, ico: string) => void;
  onIcoChange: (ico: string) => void;
  pdStatus: PipedriveStatus; pdMessage: string; pdLoading: boolean;
  colleagues: string[];
  owner: PdOwner | null;
  products: string[];
  hidePipedriveStatusCard?: boolean;
  /** Jen zobrazení školy + CRM karty (bez editace polí) */
  readOnly?: boolean;
  pipedriveDebug?: {
    raw: unknown | null;
    open: boolean;
    onToggle: () => void;
  };
}) {
  const [query, setQuery] = useState(schoolName);
  const [results, setResults] = useState<SchoolResult[]>([]);
  const [searching, setSearching] = useState(false);
  const [open, setOpen] = useState(false);
  const [icoInput, setIcoInput] = useState(ico);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => { setQuery(schoolName); }, [schoolName]);
  useEffect(() => { setIcoInput(ico); }, [ico]);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const fetchSchools = useCallback(async (q: string) => {
    if (q.trim().length < 2) { setResults([]); setOpen(false); return; }
    setSearching(true);
    try {
      const res = await fetch(`${SERVER}/school-search?q=${encodeURIComponent(q)}`, { headers: { Authorization: `Bearer ${publicAnonKey}` } });
      const data = await res.json();
      setResults(data.results || []);
      setOpen((data.results || []).length > 0);
    } catch { setResults([]); }
    finally { setSearching(false); }
  }, []);

  const debouncedSearch = useDebouncedCallback(fetchSchools, 350);

  const handleNameChange = (v: string) => { setQuery(v); onSelect(v, ico); debouncedSearch(v); };
  const handleSelect = (school: SchoolResult) => {
    setQuery(school.name); setIcoInput(school.ico);
    onSelect(school.name, school.ico); setOpen(false); setResults([]);
  };
  const handleIcoChange = (v: string) => {
    const clean = v.replace(/\D/g, '').slice(0, 10);
    setIcoInput(clean); onIcoChange(clean);
  };

  const cfg = pdStatus ? PD_CFG[pdStatus] : null;
  /** Zkušební přístup, placený přístup nebo rozjetý krok v CRM — stejná velká karta */
  const showExpandedLicenseCard =
    pdStatus === 'active_subscription' ||
    pdStatus === 'active_trial' ||
    pdStatus === 'in_progress';
  const expandCfg = PD_CFG.active_subscription;
  const colleagueText = colleagues.length > 0 ? colleagues.join(', ') : null;
  const isTrialTestingCard = pdStatus === 'active_trial';
  const isOpenDealProgress = pdStatus === 'in_progress';

  return (
    <div className="space-y-3">
      {readOnly ? (
        <div className="rounded-xl border border-[#001161]/10 bg-white px-4 py-3 space-y-1">
          <p style={FF} className="text-[14px] font-semibold text-[#001161] leading-snug">
            {schoolName || '\u2014'}
          </p>
          <p style={FF} className="text-[14px] text-[#001161]/70">
            {ico ? `I\u010cO: ${ico}` : '\u2014'}
          </p>
        </div>
      ) : (
        <>
          {/* School name */}
          <div ref={containerRef} className="relative">
            <div className="relative">
              <input type="text" value={query} onChange={e => handleNameChange(e.target.value)}
                onFocus={() => results.length > 0 && setOpen(true)}
                placeholder={'N\u00e1zev \u0161koly *'} className={`${INPUT_CLASS} pr-10`}
                style={FF} autoComplete="off" />
              <div className="absolute right-4 top-1/2 -translate-y-1/2 text-[#001161]/30 pointer-events-none">
                {searching ? <Loader2 className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" />}
              </div>
            </div>
            <AnimatePresence>
              {open && results.length > 0 && (
                <motion.div initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.15 }}
                  className="absolute z-50 mt-1 w-full bg-white border border-[#001161]/10 rounded-2xl shadow-xl overflow-hidden">
                  <div className="max-h-[260px] overflow-y-auto py-1">
                    {results.map((school, i) => (
                      <button key={`${school.ico}-${i}`} type="button" onClick={() => handleSelect(school)}
                        className="w-full text-left px-4 py-3 hover:bg-[#F0F2F8] transition-colors flex items-start gap-3 group">
                        <Building2 className="w-4 h-4 text-[#001161]/30 mt-0.5 shrink-0 group-hover:text-[#7C3AED] transition-colors" />
                        <div className="flex-1 min-w-0">
                          <p style={FF} className="text-[14px] text-[#001161] font-semibold leading-tight truncate">{school.name}</p>
                          <p style={FF} className="text-[12px] text-[#001161]/45 mt-0.5">
                            {school.address && <span>{school.address} · </span>}{'I\u010cO: '}{school.ico}
                          </p>
                        </div>
                      </button>
                    ))}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* IČO */}
          <div className="space-y-2">
            <div className="relative">
              <input type="text" inputMode="numeric" value={icoInput}
                onChange={e => handleIcoChange(e.target.value)}
                placeholder={'I\u010cO \u0161koly *'} maxLength={10}
                className={`${INPUT_CLASS} pr-10`} style={FF} />
              <div className="absolute right-4 top-1/2 -translate-y-1/2">
                {pdLoading
                  ? <Loader2 className="w-4 h-4 animate-spin text-[#001161]/30" />
                  : cfg ? <span style={{ color: cfg.color }}>{cfg.icon}</span> : null}
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <a
                href="https://ares.gov.cz/ekonomicke-subjekty"
                target="_blank"
                rel="noopener noreferrer"
                style={FF}
                className="inline-block text-[13px] text-[#7C3AED] underline underline-offset-2 hover:opacity-80"
              >
                {'Nezn\u00e1te va\u0161e I\u010c? Zde ho m\u016f\u017eete naj\u00edt'}
              </a>
              {pipedriveDebug && ico.length >= 6 && (
                <button
                  type="button"
                  onClick={pipedriveDebug.onToggle}
                  style={FF}
                  className="text-[12px] font-semibold text-[#001161]/50 hover:text-[#7C3AED] underline-offset-2 hover:underline"
                >
                  {pipedriveDebug.open ? 'Skr\u00fdt JSON (Pipedrive)' : 'Dev \u2014 JSON (Pipedrive)'}
                </button>
              )}
            </div>
            {pipedriveDebug?.open && (
              <div
                className="rounded-xl border border-[#001161]/12 bg-[#0f172a]/95 p-3 max-h-[min(420px,50vh)] overflow-auto"
                style={FF}
              >
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-2">
                  school-pipedrive-check (+ pipedriveApi = surov\u00e9 dealy Pipedrive, jen v Dev)
                </p>
                {pipedriveDebug.raw == null ? (
                  <p className="text-[12px] text-slate-400">Na\u010d\u00edt\u00e1m\u2026</p>
                ) : (
                  <pre className="text-[11px] leading-relaxed text-emerald-100/95 whitespace-pre-wrap break-all m-0 font-mono">
                    {typeof pipedriveDebug.raw === 'string' ? pipedriveDebug.raw : JSON.stringify(pipedriveDebug.raw, null, 2)}
                  </pre>
                )}
              </div>
            )}
          </div>
        </>
      )}

      {readOnly && pdLoading && (
        <div className="flex items-center gap-2 text-[#001161]/55 text-[13px]" style={FF}>
          <Loader2 className="w-4 h-4 animate-spin shrink-0" />
          {'Na\u010d\u00edt\u00e1m informace o \u0161kole z CRM\u2026'}
        </div>
      )}

      {/* Pipedrive status card */}
      <AnimatePresence>
        {!hidePipedriveStatusCard && cfg && pdMessage && !pdLoading && (
          <motion.div initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
            {showExpandedLicenseCard ? (
              /* ══ Předplatné nebo aktivní zkušební přístup (in_progress) — stejná karta ══ */
              <div className="rounded-2xl overflow-hidden" style={{ border: `1px solid ${expandCfg.border}` }}>

                {/* Header */}
                <div className="px-4 pt-4 pb-3 space-y-2.5" style={{ backgroundColor: expandCfg.bg }}>
                  <div className="flex items-center gap-2.5">
                    <span style={{ color: expandCfg.color }}>{expandCfg.icon}</span>
                    <p style={{ ...FF, color: expandCfg.color }} className="text-[14px] font-bold">
                      {isTrialTestingCard
                        ? '\u0160kola pr\u00e1v\u011b testuje digit\u00e1ln\u00ed u\u010debnice (zku\u0161ebn\u00ed p\u0159\u00edstup)'
                        : pdMessage}
                    </p>
                  </div>
                  <div className="rounded-xl border border-[#001161]/8 bg-white/55 px-3.5 py-3 space-y-2.5">
                    <p style={FF} className="text-[13px] font-bold text-[#001161] leading-snug">
                      {isTrialTestingCard
                        ? '\u0160kola pr\u00e1v\u011b testuje Vividbooks. Nov\u00e9 p\u0159\u00edstupov\u00e9 k\u00f3dy z tohoto formul\u00e1\u0159e nez\u00edsk\u00e1te \u2014 pot\u0159ebujete-li p\u0159\u00edstup, obra\u0165te se na kolegy v seznamu n\u00ed\u017ee nebo vyu\u017eijte kontakt v kart\u011b.'
                        : isOpenDealProgress
                          ? 'Nov\u00e9 p\u0159\u00edstupov\u00e9 k\u00f3dy z tohoto formul\u00e1\u0159e te\u010f nez\u00edsk\u00e1te. Pokud pot\u0159ebujete pomoct s p\u0159\u00edstupem, obra\u0165te se na kolegy n\u00ed\u017ee nebo napi\u0161te kontaktu z t\u00fdmu Vividbooks v kart\u011b.'
                          : 'Nov\u00e9 p\u0159\u00edstupov\u00e9 k\u00f3dy z tohoto formul\u00e1\u0159e nez\u00edsk\u00e1te \u2014 \u0161kola u\u017e m\u00e1 aktivn\u00ed p\u0159\u00edstup k u\u010debnic\u00edm.'}
                    </p>
                    <p style={FF} className="text-[13px] text-[#001161]/80 leading-snug m-0">
                      {'Brzy v\u00e1s bude kontaktovat n\u00e1\u0161 obchodn\u00ed z\u00e1stupce a navrhne dal\u0161\u00ed postup. Pokud nechcete \u010dekat, ozv\u011bte se mu vy na kontakty n\u00ed\u017ee.'}
                    </p>
                    <p style={FF} className="text-[11px] font-bold uppercase tracking-wide text-[#001161]/45">
                      {'Co m\u016f\u017eete ud\u011blat'}
                    </p>
                    <ul className="space-y-2 list-none m-0 p-0">
                      <li className="flex gap-2.5" style={FF}>
                        <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full" style={{ backgroundColor: expandCfg.color }} aria-hidden />
                        <span className="text-[13px] text-[#001161]/75 leading-snug">
                          <span className="font-bold text-[#001161]">{'Kolegov\u00e9'}</span>
                          {' \u2014 zeptejte se n\u011bkoho ze seznamu '}
                          <span className="whitespace-nowrap text-[#001161]/90 font-semibold">{'n\u00ed\u017ee'}</span>
                          {'.'}
                        </span>
                      </li>
                      <li className="flex gap-2.5" style={FF}>
                        <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full" style={{ backgroundColor: expandCfg.color }} aria-hidden />
                        <span className="text-[13px] text-[#001161]/75 leading-snug">
                          <span className="font-bold text-[#001161]">{'Kontakt z t\u00fdmu Vividbooks'}</span>
                          {' \u2014 '}
                          {owner ? (
                            <>
                              {'napi\u0161te pros\u00edm osob\u011b v kart\u011b '}
                              <span className="whitespace-nowrap text-[#001161]/90 font-semibold">{'n\u00ed\u017ee'}</span>
                              {'.'}
                            </>
                          ) : (
                            <>
                              {'napi\u0161te n\u00e1m na '}
                              <a href="mailto:hello@vividbooks.com" className="font-bold text-[#001161] underline underline-offset-2 decoration-[#001161]/25 hover:opacity-80" style={{ color: expandCfg.color }}>
                                hello@vividbooks.com
                              </a>
                              {'.'}
                            </>
                          )}
                        </span>
                      </li>
                    </ul>
                  </div>
                </div>

                <div className="px-4 pb-4 space-y-3" style={{ backgroundColor: expandCfg.bg }}>

                  {/* ── Deal owner card ── */}
                  {owner && (() => {
                    const mailSubject = encodeURIComponent(`\u017d\u00e1dost o p\u0159\u00edstupov\u00e9 k\u00f3dy Vividbooks \u2013 ${schoolName || ico}`);
                    const mailBody = encodeURIComponent(
                      `Dobr\u00fd den ${owner.firstName},\n\n\u017e\u00e1d\u00e1m o p\u0159\u00edstupov\u00e9 k\u00f3dy k digit\u00e1ln\u00edm u\u010debnic\u00edm Vividbooks pro na\u0161i \u0161kolu:\n\n\u0160kola: ${schoolName || '\u2013'}\nI\u010cO: ${ico || '\u2013'}\n\nD\u011bkuji za vy\u0159\u00edzen\u00ed.`
                    );
                    return (
                      <div className="bg-white rounded-xl overflow-hidden">
                        {/* Top row: photo + name + CTA */}
                        <div className="flex items-center gap-3 p-3.5">
                          <div className="w-12 h-12 rounded-full overflow-hidden shrink-0 bg-[#7C3AED]/10 flex items-center justify-center">
                            {(TEAM_PHOTOS[owner.email?.toLowerCase()] || owner.photoUrl) ? (
                              <ImageWithFallback
                                src={TEAM_PHOTOS[owner.email?.toLowerCase()] || owner.photoUrl}
                                alt={owner.firstName}
                                className="w-full h-full object-cover object-top"
                              />
                            ) : (
                              <User className="w-6 h-6 text-[#7C3AED]/50" />
                            )}
                          </div>
                          <div className="flex-1 min-w-0">
                            <p style={FF} className="text-[11px] text-[#001161]/45 mb-0.5">
                              {'O va\u0161i \u0161kolu se star\u00e1:'}
                            </p>
                            <p style={{ ...FF, color: expandCfg.color }} className="text-[15px] font-bold leading-tight truncate">
                              {owner.name}
                            </p>
                          </div>
                          <a
                            href={owner.email ? `mailto:${owner.email}?subject=${mailSubject}&body=${mailBody}` : '#'}
                            className="shrink-0 inline-flex items-center gap-1.5 text-white font-bold text-[12px] px-3 py-2 rounded-lg no-underline transition-all hover:opacity-90 active:scale-95"
                            style={{ ...FF, backgroundColor: expandCfg.color }}
                          >
                            <MessageCircle className="w-3.5 h-3.5" />
                            {'Napsat o p\u0159\u00edstup'}
                          </a>
                        </div>
                        {/* Bottom row: email + phone */}
                        {(() => {
                          const teamPhone = TEAM_PHONES[owner.email?.toLowerCase()];
                          return (
                            <div className="flex items-stretch border-t" style={{ borderColor: `${expandCfg.color}20` }}>
                              {owner.email && (
                                <a
                                  href={`mailto:${owner.email}`}
                                  className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2.5 no-underline transition-colors hover:bg-[#7C3AED]/5 min-w-0"
                                  style={{ ...FF, color: expandCfg.color, fontSize: '12px' }}
                                >
                                  <Mail className="w-3.5 h-3.5 shrink-0" />
                                  <span className="truncate">{owner.email}</span>
                                </a>
                              )}
                              {teamPhone && (
                                <>
                                  {owner.email && <div className="w-px self-stretch" style={{ backgroundColor: `${expandCfg.color}20` }} />}
                                  <Link
                                    to="/kontakt"
                                    className="shrink-0 inline-flex items-center gap-1.5 px-3.5 py-2.5 no-underline transition-colors hover:bg-[#7C3AED]/5 font-bold"
                                    style={{ ...FF, color: expandCfg.color, fontSize: '13px' }}
                                  >
                                    <Phone className="w-3.5 h-3.5 shrink-0" />
                                    {teamPhone}
                                  </Link>
                                </>
                              )}
                            </div>
                          );
                        })()}
                      </div>
                    );
                  })()}



                  {/* ── Colleagues ── */}
                  {colleagueText && (
                    <div className="bg-white/70 rounded-xl px-3.5 py-3">
                      <div className="flex items-center gap-2 mb-1.5">
                        <Users className="w-3.5 h-3.5 shrink-0" style={{ color: expandCfg.color }} />
                        <p style={FF} className="text-[11px] text-[#001161]/50 font-bold uppercase tracking-wide">
                          {'Kolegov\u00e9 s p\u0159\u00edstupem ve va\u0161\u00ed \u0161kole'}
                        </p>
                      </div>
                      <p style={{ ...FF, color: expandCfg.color }} className="text-[13px] font-bold">{colleagueText}</p>
                    </div>
                  )}

                  {/* ── No owner fallback ── */}
                  {!owner && (
                    <div className="flex items-start gap-2.5">
                      <p style={FF} className="text-[13px] text-[#001161]/70 leading-relaxed">
                        {colleagueText ? (
                          <>
                            {'Kontaktn\u00ed osobu pro tuto \u0161kolu tu te\u010f nezobrazujeme\u00a0\u2014 zkuste pros\u00edm kolegy v\u00fd\u0161e, p\u0159\u00edpadn\u011b n\u00e1m napi\u0161te na\u00a0'}
                            <a href="mailto:hello@vividbooks.com" className="font-bold no-underline hover:opacity-75" style={{ color: expandCfg.color }}>
                              hello@vividbooks.com
                            </a>
                            .
                          </>
                        ) : (
                          <>
                            {'Napi\u0161te n\u00e1m pros\u00edm na\u00a0'}
                            <a href="mailto:hello@vividbooks.com" className="font-bold no-underline hover:opacity-75" style={{ color: expandCfg.color }}>
                              hello@vividbooks.com
                            </a>
                            {' a domluv\u00edme p\u0159\u00edstup pro va\u0161i \u0161kolu.'}
                          </>
                        )}
                      </p>
                    </div>
                  )}

                </div>
              </div>
            ) : (
              <div className="flex items-start gap-2.5 px-4 py-3 rounded-xl text-[13px]"
                style={{ backgroundColor: cfg.bg, border: `1px solid ${cfg.border}`, color: cfg.color }}>
                <span className="mt-0.5 shrink-0">{cfg.icon}</span>
                {(pdStatus === 'new' || pdStatus === 'known') && pdMessage.includes('\n\n') ? (
                  <div style={FF} className="leading-snug min-w-0 flex-1">
                    {(() => {
                      const parts = pdMessage.split('\n\n');
                      const head = parts[0] ?? '';
                      const tail = parts.slice(1).join('\n\n');
                      return (
                        <>
                          <p style={FF} className="font-bold m-0 mb-1.5 text-[14px]">{head}</p>
                          <p style={FF} className="m-0 opacity-90 leading-relaxed">{tail}</p>
                        </>
                      );
                    })()}
                  </div>
                ) : (
                  <span style={FF} className="leading-snug">{pdMessage}</span>
                )}
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export type TrialFormPrefill = {
  name?: string;
  email?: string;
  phone?: string;
  position?: string;
  schoolName?: string;
  ico?: string;
  subjects1st?: string[];
  subjects2nd?: string[];
  schoolStages?: string[];
  gdpr?: boolean;
  newsletter?: boolean;
};

export interface TrialRegistrationFormProps {
  /** Vložený formulář bez stránkového layoutu */
  embedded?: boolean;
  /** Předvybrané předměty 2. stupeň (např. Mathematics-2) */
  defaultSubjects2nd?: string[];
  /** Předvyplnění z webináře / trial tokenu — člověk jen doplní chybějící pole. */
  initial?: TrialFormPrefill;
}

/* ══════════════════════════════════════════
   T-619: škola už přístup má — obrazovky místo červené hlášky
   (texty od Marketingu: asistent/nastroje/prace/webinar-autopilot/texty-skola-ma-pristup.md).
   Kód školy se tu nikdy neukazuje: jde jen mailem člověku, kterého Kabinet ověřil.
══════════════════════════════════════════ */
type TrialAccessResult = Extract<FreeTrialSubmitResult, { status: 'access' } | { status: 'pending_review' }>;

function trackTrialAccess(result: TrialAccessResult) {
  const props = result.status === 'access'
    ? { stav: result.access, duvod: result.reject }
    : { stav: 'pending_review', duvod: null };
  trialStep('trial_access', props);
  try {
    clarityEvent('trial_skola_ma_pristup');
    setClarityTag('trial_vysledek', `access:${props.stav}`);
  } catch { /* měření nesmí rozbít registraci */ }
}

/** 2027-01-31 → „31. 1. 2027“ */
function czDate(iso: string | null): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso || '');
  return m ? `${Number(m[3])}. ${Number(m[2])}. ${m[1]}` : '';
}

const ACCESS_SMALL_PRINT = (
  <>
    {'E-mail nep\u0159i\u0161el? Pod\u00edvejte se do slo\u017eky Hromadn\u00e9 nebo Spam, nebo n\u00e1m napi\u0161te na '}
    <a href="mailto:hello@vividbooks.com" className="underline">hello@vividbooks.com</a>.
  </>
);

export function TrialAccessScreen({
  result,
  onSchoolEmail,
}: {
  result: TrialAccessResult;
  onSchoolEmail: (email: string) => Promise<string | null>;
}) {
  const [email, setEmail] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const [callback, setCallback] = useState<'idle' | 'sending' | 'done' | 'failed'>('idle');

  const access = result.status === 'access' ? result.access : 'unavailable';
  const school = result.status === 'access' && result.schoolName ? result.schoolName : '';
  const trial = result.status === 'access' && result.reject === 'HAS_ACTIVE_TRIAL';

  let title: string;
  let body: React.ReactNode;
  let small: React.ReactNode = null;
  let icon = <Mail className="w-12 h-12 text-[#7C3AED] mx-auto mb-4" />;

  if (access === 'invite_sent' && trial) {
    const konec = czDate(result.status === 'access' ? result.endsOn : null);
    title = 'Va\u0161e \u0161kola u\u017e Vividbooks zkou\u0161\u00ed';
    body = (
      <>
        {school ? <strong>{school}</strong> : 'Va\u0161e \u0161kola'}
        {konec ? ` m\u00e1 zku\u0161ebn\u00ed p\u0159\u00edstup do ${konec}.` : ' m\u00e1 zku\u0161ebn\u00ed p\u0159\u00edstup.'}
        {' Nov\u00fd zakl\u00e1dat nemus\u00edte, p\u0159idali jsme v\u00e1s k n\u011bmu. Odkaz pro p\u0159ihl\u00e1\u0161en\u00ed jsme poslali na v\u00e1\u0161 e-mail.'}
      </>
    );
    small = ACCESS_SMALL_PRINT;
  } else if (access === 'invite_sent') {
    title = 'Va\u0161e \u0161kola u\u017e Vividbooks m\u00e1';
    body = (
      <>
        {school ? <strong>{school}</strong> : 'Va\u0161e \u0161kola'}
        {' u n\u00e1s m\u00e1 p\u0159edplatn\u00e9, tak\u017ee nic zkou\u0161et nemus\u00edte. Na v\u00e1\u0161 e-mail jsme pr\u00e1v\u011b poslali odkaz, kter\u00fdm se p\u0159ihl\u00e1s\u00edte rovnou do sv\u00e9 \u0161koly.'}
      </>
    );
    small = ACCESS_SMALL_PRINT;
  } else if (access === 'cooldown') {
    icon = <Clock className="w-12 h-12 text-[#E8942A] mx-auto mb-4" />;
    title = 'Va\u0161e \u0161kola si Vividbooks ned\u00e1vno vyzkou\u0161ela';
    body = 'Nov\u00fd zku\u0161ebn\u00ed p\u0159\u00edstup proto te\u010f zalo\u017eit nejde. Pod\u00edvat se m\u016f\u017eete na uk\u00e1zky lekc\u00ed a z\u00e1znamy na\u0161ich webin\u00e1\u0159\u016f, nebo v\u00e1m s dal\u0161\u00edm postupem pom\u016f\u017ee kolega, kter\u00fd m\u00e1 va\u0161i \u0161kolu na starosti.';
  } else if (access === 'needs_school_email') {
    icon = <Building2 className="w-12 h-12 text-[#7C3AED] mx-auto mb-4" />;
    title = 'Pot\u0159ebujeme v\u00e1\u0161 \u0161koln\u00ed e-mail';
    body = 'P\u0159\u00edstup do aplikace pos\u00edl\u00e1me jen na e-mail, kter\u00fd pat\u0159\u00ed \u0161kole, a\u0165 se k va\u0161im t\u0159\u00edd\u00e1m nedostane nikdo ciz\u00ed. Zadejte pros\u00edm sv\u016fj \u0161koln\u00ed e-mail.';
    small = (
      <>
        {'\u0160koln\u00ed e-mail nem\u00e1te? Napi\u0161te n\u00e1m na '}
        <a href="mailto:hello@vividbooks.com" className="underline">hello@vividbooks.com</a>
        {', ozveme se.'}
      </>
    );
  } else {
    icon = <CheckCircle className="w-12 h-12 text-green-500 mx-auto mb-4" />;
    title = '\u017d\u00e1dost jsme p\u0159ijali';
    body = 'Je\u0161t\u011b si ji ov\u011b\u0159\u00edme a do jednoho pracovn\u00edho dne v\u00e1m po\u0161leme e-mail.';
  }

  const submitEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    if (sending) return;
    setSending(true);
    setError('');
    const err = await onSchoolEmail(email);
    setSending(false);
    if (err) setError(err);
  };

  const askCallback = async () => {
    if (result.status !== 'access' || !result.requestId || callback === 'sending' || callback === 'done') return;
    setCallback('sending');
    trialStep('trial_access_callback');
    setCallback((await requestTrialCallback(result.requestId)) ? 'done' : 'failed');
  };

  return (
    <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }}
      data-clarity-mask="true" data-trial-access={access}
      className="bg-white border border-[#001161]/10 rounded-[20px] p-7 md:p-8 text-center">
      {icon}
      <h2 className="font-['Cooper_Light',serif] text-[#001161] text-[24px] mb-3 leading-tight">{title}</h2>
      <p style={FF} className="text-[#001161]/75 text-[15px] leading-relaxed max-w-md mx-auto">{body}</p>

      {access === 'needs_school_email' && (
        <form onSubmit={submitEmail} className="mt-6 max-w-md mx-auto space-y-3 text-left">
          <input type="email" required autoFocus value={email} onChange={(e) => setEmail(e.target.value)}
            placeholder={'\u0160koln\u00ed e-mail'} aria-label={'\u0160koln\u00ed e-mail'}
            className={INPUT_CLASS} style={FF} />
          {error && (
            <div className="flex items-center gap-2 bg-red-50 border border-red-200 rounded-xl px-4 py-3">
              <AlertCircle className="w-4 h-4 text-red-500 shrink-0" />
              <p style={FF} className="text-red-600 text-[13px]">{error}</p>
            </div>
          )}
          <button type="submit" disabled={sending || !email.trim()}
            className="w-full flex items-center justify-center gap-2 bg-[#7C3AED] hover:bg-[#6D28D9] disabled:opacity-50 disabled:cursor-not-allowed text-white font-bold text-[16px] px-6 py-4 rounded-xl transition-all cursor-pointer shadow-lg shadow-[#7C3AED]/25"
            style={FF}>
            {sending ? <><Loader2 className="w-4 h-4 animate-spin" />{'Odes\u00edl\u00e1m\u2026'}</> : 'Pokra\u010dovat'}
          </button>
        </form>
      )}

      {access === 'cooldown' && (
        <div className="mt-6 flex flex-col sm:flex-row gap-3 justify-center max-w-md mx-auto">
          <a href={APP_PREVIEW_URL} target="_blank" rel="noopener noreferrer"
            onClick={() => trialStep('trial_access_preview')}
            className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl bg-[#7C3AED] px-5 py-3.5 font-bold text-[15px] text-white shadow-lg shadow-[#7C3AED]/25 transition-all hover:bg-[#6D28D9]"
            style={FF}>
            <ExternalLink className="h-4 w-4 shrink-0" aria-hidden />
            {'Prohl\u00e9dnout uk\u00e1zky'}
          </a>
          {result.status === 'access' && result.requestId && (
            callback === 'done' ? (
              <p style={FF} className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl bg-[#F0FDF4] border border-green-200 px-5 py-3.5 text-[14px] font-semibold text-green-800">
                <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden />
                {'D\u011bkujeme, ozveme se v\u00e1m'}
              </p>
            ) : (
              <button type="button" onClick={askCallback} disabled={callback === 'sending'}
                className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl border-2 border-[#7C3AED] px-5 py-3 font-bold text-[15px] text-[#7C3AED] transition-all hover:bg-[#7C3AED]/5 disabled:opacity-60 cursor-pointer"
                style={FF}>
                {callback === 'sending' ? <Loader2 className="h-4 w-4 animate-spin" /> : <Phone className="h-4 w-4 shrink-0" aria-hidden />}
                {'Chci, a\u0165 se mi ozvete'}
              </button>
            )
          )}
        </div>
      )}
      {access === 'cooldown' && callback === 'failed' && (
        <p style={FF} className="mt-3 text-[13px] text-red-600">
          {'Nepoda\u0159ilo se to odeslat. Napi\u0161te n\u00e1m pros\u00edm na '}
          <a href="mailto:hello@vividbooks.com" className="underline">hello@vividbooks.com</a>.
        </p>
      )}

      {small && <p style={FF} className="mt-5 text-[13px] text-[#001161]/50 leading-snug max-w-md mx-auto">{small}</p>}
    </motion.div>
  );
}

/* ══════════════════════════════════════════
   Trial registration form (page + embed)
══════════════════════════════════════════ */
export function TrialRegistrationForm({
  embedded: _embedded = false,
  defaultSubjects2nd,
  initial,
}: TrialRegistrationFormProps = {}) {
  /** `/vyzkousejte-kabinet` (nebo `?backend=kabinet`) posílá trial přes Kabinet. */
  const { pathname, search } = useLocation();
  const trialBackend = resolveTrialBackend(pathname, search);

  // School + Pipedrive
  const [schoolName, setSchoolName] = useState(initial?.schoolName || '');
  const [ico, setIco] = useState(initial?.ico || '');
  const [pdStatus, setPdStatus] = useState<PipedriveStatus>(null);
  const [pdMessage, setPdMessage] = useState('');
  const [pdLoading, setPdLoading] = useState(false);
  const [colleagues, setColleagues] = useState<string[]>([]);
  const [owner, setOwner] = useState<PdOwner | null>(null);
  const [products, setProducts] = useState<string[]>([]);
  /** Dev: poslední odpověď school-pipedrive-check (jen když je zapnutý debug UI) */
  const [pdCheckRaw, setPdCheckRaw] = useState<unknown | null>(null);
  const [pdCheckDebugOpen, setPdCheckDebugOpen] = useState(false);

  // Form
  const [form, setForm] = useState({
    name: initial?.name || '',
    email: initial?.email || '',
    phone: initial?.phone || '',
    position: initial?.position || '',
  });
  /** Kódy předmětů (Webflow data-value), např. Mathematics-1 */
  const [subjects2nd, setSubjects2nd] = useState<string[]>(() =>
    initial?.subjects2nd?.length ? [...initial.subjects2nd] : (defaultSubjects2nd ?? []),
  );
  const [subjects1st, setSubjects1st] = useState<string[]>(() =>
    initial?.subjects1st?.length ? [...initial.subjects1st] : [],
  );
  /** Zástupce ředitele: SchoolStage-1 | SchoolStage-2 */
  const [schoolStages, setSchoolStages] = useState<string[]>(() =>
    initial?.schoolStages?.length ? [...initial.schoolStages] : [],
  );
  const [gdprConsent, setGdprConsent] = useState(!!initial?.gdpr);
  const [newsletterConsent, setNewsletterConsent] = useState(!!initial?.newsletter);
  const [submitted, setSubmitted] = useState(false);
  /** Po úspěchu z API: přístupové kódy (žák / učitel) */
  const [trialResult, setTrialResult] = useState<FreeTrialSubmitResult | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');
  /** Legacy API: e-mail už evidovaný u školy — zobrazíme kontakt obchodníka místo holé chyby. */
  const [emailUsedInSchool, setEmailUsedInSchool] = useState(false);
  /** T-619: poslední odeslaná data — obrazovka „Potřebujeme váš školní e-mail“ je pošle znovu s jiným e-mailem. */
  const lastPayloadRef = useRef<FreeTrialFields | null>(null);

  /** T-619: druhé odeslání se školním e-mailem. Vrací text chyby (zobrazí ho obrazovka), jinak null. */
  const resendWithSchoolEmail = async (email: string): Promise<string | null> => {
    const prev = lastPayloadRef.current;
    const next = email.trim();
    if (!prev) return 'Formulář se nepodařilo znovu odeslat. Obnovte prosím stránku.';
    if (!isValidEmailFormat(next)) return EMAIL_FORMAT_HINT_CS;
    if (next.toLowerCase() === prev.email.trim().toLowerCase()) return 'Zadejte prosím jiný, školní e-mail.';
    try {
      const vr = await fetch(`${SERVER}/validate-email?email=${encodeURIComponent(next)}`, { headers: { Authorization: `Bearer ${publicAnonKey}` } });
      const vd = (await vr.json()) as { ok?: boolean; message?: string };
      if (!vd.ok) return typeof vd.message === 'string' ? vd.message : EMAIL_FORMAT_HINT_CS;
    } catch {
      return 'Nepoda\u0159ilo se ov\u011b\u0159it e-mail. Zkuste to pros\u00edm znovu.';
    }
    const payload = { ...prev, email: next };
    lastPayloadRef.current = payload;
    setForm((f) => ({ ...f, email: next }));
    trialStep('trial_access_school_email');
    try {
      const result = await submitTrial(payload, trialBackend, { accessFlow: true });
      if (result.status === 'error') return result.message || 'Odesl\u00e1n\u00ed se nezda\u0159ilo. Zkuste to pros\u00edm znovu.';
      setTrialResult(result);
      if (result.status === 'access' || result.status === 'pending_review') trackTrialAccess(result);
      else pushTrialSignupOnce(String(result.status === 'codes' ? (result.kind || 'codes') : result.status));
      return null;
    } catch (err) {
      return err instanceof Error ? err.message : 'Odesl\u00e1n\u00ed se nezda\u0159ilo.';
    }
  };

  // Microsoft Clarity (T-534): kde se lidi ve formuláři zaseknou.
  const clarityStartedRef = useRef(false);
  const onFormInteraction = () => {
    if (clarityStartedRef.current) return;
    clarityStartedRef.current = true;
    clarityEvent('trial_formular_zacal');
    clarityUpgrade('trial_formular');
    setClarityTag('trial_formular_kde', pathname);
    trialStep('trial_form_start');
  };
  const lastInvalidRef = useRef(0);
  const submitErrorRef = useRef('');
  const onFormInvalid = (e: React.FormEvent<HTMLFormElement>) => {
    // Prohlížeč hlásí všechna prázdná povinná pole naráz — zaznamenáme jen první (to, na kterém se člověk zasekl).
    const now = Date.now();
    if (now - lastInvalidRef.current < 500) return;
    lastInvalidRef.current = now;
    const el = e.target as HTMLInputElement;
    clarityEvent('trial_chyba');
    setClarityTag('trial_chyba', `nevyplněno: ${el.id || el.name || el.type || 'pole'}`);
    trialStep('trial_validation_error', { duvod: `nevyplněno: ${el.id || el.name || el.type || 'pole'}` });
  };
  const onSubmitAreaPointer = () => {
    const reason = !gdprConsent ? 'chybí souhlas GDPR' : emailCheck?.emailInvalid ? 'neplatný e-mail' : submitting ? 'odesílá se' : null;
    if (!reason) return;
    clarityEvent('trial_odeslat_zablokovano');
    setClarityTag('trial_zablokovano', reason);
    trialStep('trial_submit_blocked', { duvod: reason });
  };
  useEffect(() => {
    if (!formError) return;
    clarityEvent('trial_chyba');
    setClarityTag('trial_chyba', formError);
    // Chybu ze serveru už zapsal handleSubmit jako trial_submit_error — nepočítat ji podruhé jako validaci.
    if (submitErrorRef.current && submitErrorRef.current === formError) { submitErrorRef.current = ''; return; }
    trialStep('trial_validation_error', { duvod: formError.slice(0, 160) });
  }, [formError]);
  useEffect(() => {
    if (emailUsedInSchool) {
      clarityEvent('trial_chyba');
      setClarityTag('trial_chyba', 'e-mail už je u školy evidovaný');
      trialStep('trial_submit_error', { duvod: 'email_used_in_school' });
    }
  }, [emailUsedInSchool]);

  // T-537: škola vybraná a ověřená v CRM (jednou za IČO) — kolik lidí dojde ke kroku 2 a s jakou školou.
  const schoolTrackedIcoRef = useRef('');
  useEffect(() => {
    if (!pdStatus || pdLoading || !ico || schoolTrackedIcoRef.current === ico) return;
    schoolTrackedIcoRef.current = ico;
    trialStep('trial_school_selected', { stav: pdStatus });
  }, [pdStatus, pdLoading, ico]);

  // Email dedup
  const [emailCheck, setEmailCheck] = useState<{
    canRequest: boolean;
    alreadyRequested?: boolean;
    cooldownDateStr?: string;
    daysLeft?: number;
    cooldownExpired?: boolean;
    emailInvalid?: boolean;
    message?: string;
  } | null>(null);
  const [emailChecking, setEmailChecking] = useState(false);

  const isTeacher = form.position === 'U\u010ditel/ka';
  const isDeputy = form.position === 'Z\u00e1stupce/kyn\u011b \u0159editele';

  /**
   * O existenci aktivního trialu / licence rozhoduje VÝHRADNĚ legacy Vividbooks
   * API (`POST api.vividbooks.com/web/free-trial-ajax`) podle CIN/IČO — nikdy
   * Pipedrive. Formulář se proto odešle vždy: když API vrátí kódy, zákazník je
   * dostane a trial normálně běží; když je nevrátí, zobrazí se hláška
   * s kontaktem na obchodníka (na to už máme proces). Stav `active_trial`
   * z Pipedrive je jen informativní (otevřený deal v CRM nemusí odpovídat
   * skutečné platnosti licence) a nesmí nic blokovat.
   */

  // Pipedrive check on IČO
  const pdTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => {
    if (pdTimer.current) clearTimeout(pdTimer.current);
    if (!ico || ico.length < 6) {
      setPdStatus(null);
      setPdMessage('');
      setColleagues([]);
      setOwner(null);
      setProducts([]);
      setPdCheckRaw(null);
      setPdCheckDebugOpen(false);
      return;
    }
    pdTimer.current = setTimeout(async () => {
      setPdLoading(true);
      const debugHud = showPipedriveIcoDebugControls();
      if (debugHud) setPdCheckRaw(null);
      try {
        const url = `${SERVER}/school-pipedrive-check?ico=${encodeURIComponent(ico)}${debugHud ? '&includePipedriveRaw=1' : ''}`;
        const res = await fetch(url, { headers: { Authorization: `Bearer ${publicAnonKey}` } });
        const text = await res.text();
        let data: Record<string, unknown> = {};
        try {
          data = text ? (JSON.parse(text) as Record<string, unknown>) : {};
        } catch {
          if (debugHud) {
            setPdCheckRaw({
              _request: { ico, url, httpStatus: res.status, ok: res.ok, jsonParseFailed: true },
              _rawBody: text.slice(0, 4000),
            });
          }
          setPdStatus('unknown');
          setPdMessage('');
          setColleagues([]);
          setOwner(null);
          setProducts([]);
          return;
        }
        if (debugHud) {
          setPdCheckRaw({
            _request: { ico, url, httpStatus: res.status, ok: res.ok },
            ...data,
          });
        }
        setPdStatus((data.status as PipedriveStatus) || 'unknown');
        setPdMessage(typeof data.message === 'string' ? data.message : '');
        setColleagues(Array.isArray(data.colleagues) ? (data.colleagues as string[]) : []);
        setOwner(publicTrialOwner((data.owner as PdOwner | null) ?? null));
        setProducts(Array.isArray(data.products) ? (data.products as string[]) : []);
        if (typeof data.orgName === 'string' && data.orgName) {
          setSchoolName((prev) => (prev.trim() ? prev : data.orgName as string));
        }
      } catch (e) {
        if (debugHud) {
          setPdCheckRaw({
            _request: { ico, endpoint: 'school-pipedrive-check' },
            _networkError: String(e instanceof Error ? e.message : e),
          });
        }
        setPdStatus('unknown');
        setPdMessage('');
        setColleagues([]);
        setOwner(null);
        setProducts([]);
      } finally {
        setPdLoading(false);
      }
    }, 600);
  }, [ico]);

  // Email dedup check
  const emailTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const checkEmail = (email: string) => {
    if (emailTimer.current) clearTimeout(emailTimer.current);
    const t = email.trim();
    if (!t || !isValidEmailFormat(t)) {
      setEmailCheck(null);
      return;
    }
    emailTimer.current = setTimeout(async () => {
      setEmailChecking(true);
      try {
        const res = await fetch(`${SERVER}/check-trial-email?email=${encodeURIComponent(t)}`, { headers: { Authorization: `Bearer ${publicAnonKey}` } });
        setEmailCheck(await res.json());
      } catch { setEmailCheck(null); }
      finally { setEmailChecking(false); }
    }, 700);
  };

  useEffect(() => {
    if (initial?.email) checkEmail(initial.email);
    // jen při otevření předvyplněného odkazu
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name, value } = e.target;
    setForm(prev => ({ ...prev, [name]: value }));
    setFormError('');
    setEmailUsedInSchool(false);
    if (name === 'email') checkEmail(value);
    if (name === 'position') {
      const teacherPosition = 'U\u010ditel/ka';
      setSubjects2nd(value === teacherPosition && defaultSubjects2nd?.length ? [...defaultSubjects2nd] : []);
      setSubjects1st([]);
      setSchoolStages([]);
    }
  };

  const toggleSubject = (list: string[], setList: (v: string[]) => void, code: string) =>
    setList(list.includes(code) ? list.filter(s => s !== code) : [...list, code]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    clarityEvent('trial_odeslat_klik');
    const flash = (id: string) => setTimeout(() => flashInvalidField(document.getElementById(id)), 0);

    if (!gdprConsent) {
      setFormError('Souhlas se zpracov\u00e1n\u00edm osobn\u00edch \u00fadaj\u016f je povinn\u00fd.');
      flash('trial-field-gdpr');
      return;
    }
    if (!schoolName.trim() || !ico.trim()) {
      setFormError('Vypl\u0148te pros\u00edm n\u00e1zev \u0161koly a I\u010cO.');
      flash('trial-field-school');
      return;
    }
    if (!form.name.trim()) { setFormError('Vypl\u0148te pros\u00edm jm\u00e9no.'); flash('trial-field-name'); return; }
    if (!form.email.trim()) { setFormError('Vypl\u0148te pros\u00edm e-mail.'); flash('trial-field-email'); return; }
    if (!isValidEmailFormat(form.email.trim())) {
      setFormError(EMAIL_FORMAT_HINT_CS);
      flash('trial-field-email');
      return;
    }
    if (!form.phone.trim()) { setFormError('Vypl\u0148te pros\u00edm telefon.'); flash('trial-field-phone'); return; }
    if (!form.position) { setFormError('Vyberte pros\u00edm pozici.'); flash('trial-field-position'); return; }
    if (emailCheck?.emailInvalid && emailCheck.message) {
      setFormError(emailCheck.message);
      flash('trial-field-email');
      return;
    }
    if (isTeacher && subjects2nd.length === 0 && subjects1st.length === 0) {
      setFormError('Vyberte pros\u00edm alespo\u0148 jeden p\u0159edm\u011bt.');
      flash('trial-field-subjects');
      return;
    }
    if (isDeputy && schoolStages.length === 0) {
      setFormError('Vyberte pros\u00edm alespo\u0148 jeden stupe\u0148 \u0161koly.');
      flash('trial-field-deputy-stages');
      return;
    }

    setSubmitting(true);
    setFormError('');
    try {
      const vr = await fetch(
        `${SERVER}/validate-email?email=${encodeURIComponent(form.email.trim())}`,
        { headers: { Authorization: `Bearer ${publicAnonKey}` } },
      );
      const vd = (await vr.json()) as { ok?: boolean; message?: string };
      if (!vd.ok) {
        setFormError(typeof vd.message === 'string' ? vd.message : EMAIL_FORMAT_HINT_CS);
        flash('trial-field-email');
        setSubmitting(false);
        return;
      }
    } catch {
      setFormError('Nepoda\u0159ilo se ov\u011b\u0159it e-mail. Zkuste to pros\u00edm znovu.');
      flash('trial-field-email');
      setSubmitting(false);
      return;
    }

    const payload: FreeTrialFields = {
      name: form.name.trim(),
      email: form.email.trim(),
      phone: form.phone.trim(),
      position: form.position,
      schoolName: schoolName.trim(),
      vat: ico.trim(),
      gdpr: gdprConsent,
      newsletter: newsletterConsent,
      teacherSubjects: isTeacher ? [...subjects1st, ...subjects2nd] : [],
      schoolStages: isDeputy ? schoolStages : [],
    };
    lastPayloadRef.current = payload;
    try {
      const result = await submitTrial(payload, trialBackend, { accessFlow: true });
      if (result.status === 'error') {
        if (result.code === 'email_used_in_school') {
          setEmailUsedInSchool(true);
          setFormError('');
        } else {
          setEmailUsedInSchool(false);
          submitErrorRef.current = result.message;
          trialStep('trial_submit_error', { duvod: result.code || 'server', zprava: String(result.message || '').slice(0, 160) });
          setFormError(result.message);
        }
        return;
      }
      setEmailUsedInSchool(false);
      setTrialResult(result);
      setSubmitted(true);
      if (result.status === 'access' || result.status === 'pending_review') {
        // T-619: škola už přístup má / čeká na ověření — nový trial nevznikl, konverzi do GTM neposíláme.
        trackTrialAccess(result);
        return;
      }
      const vysledek = String(result.status === 'codes' ? (result.kind || 'codes') : result.status);
      clarityEvent('trial_odeslano');
      setClarityTag('trial_vysledek', vysledek);
      setClarityTag('trial_pozice', payload.position);
      pushTrialSignupOnce(vysledek); // do web_events jde úspěch jako `trial_submit` přímo ze submitTrial
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Nepodařilo se odeslat formulář.';
      submitErrorRef.current = msg;
      trialStep('trial_submit_error', { duvod: 'vyjimka', zprava: msg.slice(0, 160) });
      setFormError(msg);
      console.error(`[TrialPage] odeslání trialu (${trialBackend}):`, err);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
        {submitted && (trialResult?.status === 'access' || trialResult?.status === 'pending_review') ? (
          <TrialAccessScreen result={trialResult} onSchoolEmail={resendWithSchoolEmail} />
        ) : submitted ? (
          <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }}
            data-clarity-mask="true"
            className="bg-[#F0FDF4] border border-green-200 rounded-[20px] p-8 text-center">
            <CheckCircle className="w-12 h-12 text-green-500 mx-auto mb-4" />
            <h2 className="font-['Cooper_Light',serif] text-[#001161] text-[24px] mb-2">{'D\u011bkujeme!'}</h2>
            {trialResult?.status === 'codes' ? (
              <>
                <p style={FF} className="text-[#001161]/70 text-[14px] mb-6 leading-snug">
                  {trialResult.kind === 'existing_trial'
                    ? 'Va\u0161e \u0161kola u\u017e m\u00e1 aktivn\u00ed zku\u0161ebn\u00ed p\u0159\u00edstup. Pro p\u0159ihl\u00e1\u0161en\u00ed pou\u017eijte tyto k\u00f3dy:'
                    : 'Va\u0161e p\u0159\u00edstupov\u00e9 k\u00f3dy pro zku\u0161ebn\u00ed verzi:'}
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-left max-w-md mx-auto">
                  <div className="rounded-[14px] bg-white border border-[#001161]/10 px-4 py-3 shadow-sm">
                    <p style={FF} className="text-[11px] font-bold uppercase tracking-wide text-[#001161]/45 mb-1">
                      {'K\u00f3d pro u\u010ditele'}
                    </p>
                    <p style={FF} className="font-mono text-[18px] font-bold text-[#001161] tracking-wide break-all">
                      {trialResult.teacherCode}
                    </p>
                  </div>
                  <div className="rounded-[14px] bg-white border border-[#001161]/10 px-4 py-3 shadow-sm">
                    <p style={FF} className="text-[11px] font-bold uppercase tracking-wide text-[#001161]/45 mb-1">
                      {'K\u00f3d pro \u017e\u00e1ka'}
                    </p>
                    <p style={FF} className="font-mono text-[18px] font-bold text-[#001161] tracking-wide break-all">
                      {trialResult.studentCode}
                    </p>
                  </div>
                </div>
              </>
            ) : (
              <p style={FF} className="text-[#001161]/60 text-[15px]">
                {'Ozveme se v\u00e1m co nejd\u0159\u00edve s p\u0159\u00edstupov\u00fdmi \u00fadaji.'}
              </p>
            )}
            <a
              href={trialReturnHref()}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-6 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#7C3AED] px-6 py-4 font-bold text-[16px] text-white shadow-lg shadow-[#7C3AED]/25 transition-all hover:scale-[1.02] hover:bg-[#6D28D9]"
              style={FF}>
              <ExternalLink className="h-4 w-4 shrink-0" aria-hidden />
              {'Otev\u0159\u00edt aplikaci'}
            </a>
            <TrialTrainingVideosList />
          </motion.div>
        ) : (
          <form onSubmit={handleSubmit} onFocusCapture={onFormInteraction} onPointerDownCapture={onFormInteraction} onInvalidCapture={onFormInvalid}
            className="bg-[#DDDAEC]/50 rounded-[24px] p-7 md:p-10 space-y-4">

            <div id="trial-field-school" className="pb-1 rounded-[18px] p-1 -m-1">
              <p style={FF} className="text-[11px] font-bold text-[#001161]/40 uppercase tracking-widest mb-2 pl-1">
                {'Informace o \u0161kole'}
              </p>
              <SchoolSearch
                schoolName={schoolName} ico={ico}
                onSelect={(name, icoVal) => { setSchoolName(name); setIco(icoVal); }}
                onIcoChange={setIco}
                pdStatus={pdStatus} pdMessage={pdMessage} pdLoading={pdLoading}
                colleagues={colleagues} owner={owner} products={products}
                hidePipedriveStatusCard={
                  // Karta „škola právě testuje" (active_trial) se neukazuje —
                  // stav z Pipedrive (otevřený deal) nemusí odpovídat skutečné
                  // platnosti licence a nesmí zákazníka mást ani nic blokovat.
                  // O trialu rozhodne až odpověď api.vividbooks.com po odeslání.
                  // Ostatní informační karty (new/known/past_request/aktivní
                  // předplatné/rozjetý deal) se zobrazují a nic neblokují.
                  pdStatus === 'active_trial'
                }
                pipedriveDebug={showPipedriveIcoDebugControls()
                  ? { raw: pdCheckRaw, open: pdCheckDebugOpen, onToggle: () => setPdCheckDebugOpen((v) => !v) }
                  : undefined}
              />
            </div>

            <div className="space-y-2 py-1">
              <p style={FF} className="text-[11px] font-bold text-[#001161]/40 uppercase tracking-widest text-center pl-1">
                {'Kontaktn\u00ed \u00fadaje'}
              </p>
            </div>

            <input id="trial-field-name" data-clarity-mask="true" type="text" name="name" required value={form.name} onChange={handleChange}
              placeholder={'Jm\u00e9no a p\u0159\u00edjmen\u00ed *'} className={INPUT_CLASS} style={FF} />

            <div id="trial-field-email">
              <div className="relative">
                <input type="email" data-clarity-mask="true" name="email" required value={form.email} onChange={handleChange}
                  placeholder={'V\u00e1\u0161 e-mail *'} className={`${INPUT_CLASS} pr-10`} style={FF} />
                <div className="absolute right-4 top-1/2 -translate-y-1/2">
                  {emailChecking
                    ? <Loader2 className="w-4 h-4 animate-spin text-[#001161]/30" />
                    : emailCheck
                      ? emailCheck.emailInvalid
                        ? <AlertCircle className="w-4 h-4 text-red-500" />
                        : <CheckCircle2 className="w-4 h-4 text-green-500" />
                      : null}
                </div>
              </div>
              <AnimatePresence>
                {emailCheck?.emailInvalid && emailCheck.message && (
                  <motion.div initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}
                    className="mt-2 flex items-start gap-2.5 bg-red-50 border border-red-200 rounded-xl px-4 py-3">
                    <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                    <p style={FF} className="text-[13px] text-red-800">{emailCheck.message}</p>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            <input id="trial-field-phone" data-clarity-mask="true" type="tel" name="phone" required value={form.phone} onChange={handleChange}
              placeholder="Telefon *" className={INPUT_CLASS} style={FF} />

            <select id="trial-field-position" name="position" required value={form.position} onChange={handleChange}
              className={`${INPUT_CLASS} cursor-pointer appearance-none bg-[url('data:image/svg+xml;charset=UTF-8,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20width%3D%2212%22%20height%3D%2212%22%20viewBox%3D%220%200%2024%2024%22%20fill%3D%22none%22%20stroke%3D%22%23001161%22%20stroke-width%3D%222.5%22%20stroke-linecap%3D%22round%22%20stroke-linejoin%3D%22round%22%3E%3Cpolyline%20points%3D%226%209%2012%2015%2018%209%22%2F%3E%3C%2Fsvg%3E')] bg-no-repeat bg-[position:right_20px_center]`}
              style={FF}>
              <option value="" disabled>{'Va\u0161e pozice *'}</option>
              {POSITIONS.map(p => <option key={p} value={p}>{p}</option>)}
            </select>

            <AnimatePresence>
              {isTeacher && (
                <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }}
                  exit={{ opacity: 0, height: 0 }} transition={{ duration: 0.25 }} className="overflow-hidden">
                  <div id="trial-field-subjects" className="bg-white/60 rounded-2xl p-5 space-y-5 border border-[#001161]/8">
                    <p style={FF} className="text-[14px] font-bold text-[#001161]">{'U\u010d\u00edte? *'}</p>
                    <div>
                      <p style={FF} className="text-[12px] font-semibold text-[#001161]/70 mb-3">{'1. stupe\u0148'}</p>
                      <div className="grid grid-cols-2 gap-2">
                        {TEACHER_SUBJECTS_1ST.map(({ value, label }) => (
                          <SubjectCheckbox
                            key={`1-${value}`}
                            label={label}
                            checked={subjects1st.includes(value)}
                            onChange={() => toggleSubject(subjects1st, setSubjects1st, value)}
                          />
                        ))}
                      </div>
                    </div>
                    <div>
                      <p style={FF} className="text-[12px] font-semibold text-[#001161]/70 mb-3">{'2. stupe\u0148'}</p>
                      <div className="grid grid-cols-2 gap-2">
                        {TEACHER_SUBJECTS_2ND.map(({ value, label }) => (
                          <SubjectCheckbox
                            key={`2-${value}`}
                            label={label}
                            checked={subjects2nd.includes(value)}
                            onChange={() => toggleSubject(subjects2nd, setSubjects2nd, value)}
                          />
                        ))}
                      </div>
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            <AnimatePresence>
              {isDeputy && (
                <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }}
                  exit={{ opacity: 0, height: 0 }} transition={{ duration: 0.25 }} className="overflow-hidden">
                  <div id="trial-field-deputy-stages" className="bg-white/60 rounded-2xl p-5 space-y-3 border border-[#001161]/8">
                    <p style={FF} className="text-[14px] font-bold text-[#001161]">{'Na jak\u00e9m stupni? *'}</p>
                    <div className="grid grid-cols-2 gap-2">
                      {DEPUTY_SCHOOL_STAGES.map(({ value, label }) => (
                        <SubjectCheckbox
                          key={value}
                          label={label}
                          checked={schoolStages.includes(value)}
                          onChange={() => toggleSubject(schoolStages, setSchoolStages, value)}
                        />
                      ))}
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            <label id="trial-field-gdpr" className="flex items-start gap-3 cursor-pointer pt-2 rounded-[14px] p-1 -m-1">
              <span className="relative flex-shrink-0 mt-0.5">
                <input type="checkbox" checked={gdprConsent} onChange={() => setGdprConsent(!gdprConsent)} className="sr-only peer" required />
                <span className="block w-[42px] h-[24px] bg-[#001161]/15 rounded-full peer-checked:bg-[#E8942A] transition-colors" />
                <span className="absolute left-[3px] top-[3px] w-[18px] h-[18px] bg-white rounded-full shadow-sm transition-transform peer-checked:translate-x-[18px]" />
              </span>
              <span style={FF} className="text-[13px] text-[#001161]/80 leading-[1.5]">
                {'Souhlas\u00edm se zpracov\u00e1n\u00edm osobn\u00edch \u00fadaj\u016f podle '}
                <Link to="/kontakt" className="underline text-[#001161] hover:text-[#E8942A] transition-colors">{'Z\u00e1sad ochrany osobn\u00edch \u00fadaj\u016f.'}</Link>
                {' *'}
              </span>
            </label>

            <label className="flex items-start gap-3 cursor-pointer bg-[#FFF7ED] rounded-xl px-4 py-3 border border-[#E8942A]/20">
              <span className="relative flex-shrink-0 mt-0.5">
                <input type="checkbox" checked={newsletterConsent} onChange={() => setNewsletterConsent(!newsletterConsent)} className="sr-only peer" />
                <span className="block w-[42px] h-[24px] bg-[#001161]/15 rounded-full peer-checked:bg-[#E8942A] transition-colors" />
                <span className="absolute left-[3px] top-[3px] w-[18px] h-[18px] bg-white rounded-full shadow-sm transition-transform peer-checked:translate-x-[18px]" />
              </span>
              <span style={FF} className="text-[13px] text-[#001161]/80 leading-[1.5]">
                <span className="font-bold text-[#001161]">{'Souhlasím se zasíláním pozvánek na DVPP webináře a slevových akcí Vividbooks.'}</span>
                <br />
                {'Posíláme je jen tehdy, když stojí za to. Bez spamu.'}
              </span>
            </label>

            {emailUsedInSchool ? (
              <TrialEmailUsedInSchoolPanel
                owner={owner}
                schoolName={schoolName}
                ico={ico}
                colleagues={colleagues}
              />
            ) : formError ? (
              <div className="flex items-center gap-2 bg-red-50 border border-red-200 rounded-xl px-4 py-3">
                <AlertCircle className="w-4 h-4 text-red-500 shrink-0" />
                <p style={FF} data-clarity-mask="true" className="text-red-600 text-[13px]">{formError}</p>
              </div>
            ) : null}

            <div onPointerDown={onSubmitAreaPointer}>
            <button type="submit"
              disabled={
                !gdprConsent
                || submitting
                /** E-mail v cooldownu odeslání neblokuje — vznikne deal v Pipedrive
                 *  a karta s kontaktem obchodníka. Blokuje jen neplatný formát. */
                || !!emailCheck?.emailInvalid
              }
              className="w-full flex items-center justify-center gap-2 bg-[#7C3AED] hover:bg-[#6D28D9] disabled:opacity-50 disabled:cursor-not-allowed text-white font-bold text-[16px] px-6 py-4 rounded-xl transition-all hover:scale-[1.02] cursor-pointer shadow-lg shadow-[#7C3AED]/25"
              style={FF}>
              {submitting
                ? <><div className="w-4 h-4 border-2 border-white/40 border-t-white rounded-full animate-spin" />{'Odes\u00edl\u00e1m\u2026'}</>
                : 'Z\u00edskat p\u0159\u00edstup zdarma'}
            </button>
            </div>

            <p style={FF} className="text-[13px] text-[#001161]/40 pt-1">{'* Povinn\u00e9 pole'}</p>
          </form>
        )}
    </>
  );
}

/* ══════════════════════════════════════════
   Main TrialPage
══════════════════════════════════════════ */
export function TrialPage() {
  const [searchParams] = useSearchParams();
  const svpContext = trialSvpContext();
  const tokenParam = searchParams.get('token');

  const [identity, setIdentity] = useState<VvbIdentity | null>(null);
  const [tokenLoading, setTokenLoading] = useState(!!tokenParam);
  const [tokenError, setTokenError] = useState('');
  const [tokenPrefill, setTokenPrefill] = useState<TrialFormPrefill | null>(null);
  const [tokenWebinarTitle, setTokenWebinarTitle] = useState('');

  useEffect(() => {
    if (tokenParam) return;
    const saved = localStorage.getItem('vvb_identity');
    if (saved) {
      try {
        const parsed: VvbIdentity = JSON.parse(saved);
        if (parsed.expires && new Date(parsed.expires) < new Date()) localStorage.removeItem('vvb_identity');
        else setIdentity(parsed);
      } catch {}
    }
  }, [tokenParam]);

  useEffect(() => {
    if (!tokenParam) return;
    setTokenLoading(true);
    fetch(`${SERVER}/verify-token/${tokenParam}`, { headers: { Authorization: `Bearer ${publicAnonKey}` } })
      .then(r => r.json())
      .then(data => {
        if (data.valid) {
          setTokenPrefill({
            name: String(data.name || ''),
            email: String(data.email || ''),
            phone: String(data.phone || ''),
            position: String(data.trialPosition || ''),
            schoolName: String(data.schoolName || ''),
            ico: String(data.ico || ''),
            subjects1st: Array.isArray(data.subjects1st) ? data.subjects1st : [],
            subjects2nd: Array.isArray(data.subjects2nd) ? data.subjects2nd : [],
            schoolStages: Array.isArray(data.schoolStages) ? data.schoolStages : [],
            gdpr: !!data.gdpr,
            newsletter: !!data.newsletter,
          });
          setTokenWebinarTitle(String(data.webinarTitle || ''));
        } else setTokenError(data.error || 'Neplatn\u00fd odkaz.');
      })
      .catch(() => setTokenError('Nepoda\u0159ilo se ov\u011b\u0159it odkaz.'))
      .finally(() => setTokenLoading(false));
  }, [tokenParam]);

  if (tokenParam && tokenLoading) {
    return (
      <div className="min-h-[80vh] flex items-center justify-center">
        <div className="flex flex-col items-center gap-4">
          <div className="w-10 h-10 border-3 border-[#7C3AED]/20 border-t-[#7C3AED] rounded-full animate-spin" />
          <p style={FF} className="text-[#001161]/60 text-[15px]">{'Ov\u011b\u0159uji v\u00e1\u0161 p\u0159\u00edstup\u2026'}</p>
        </div>
      </div>
    );
  }

  if (tokenParam && tokenPrefill) {
    return (
      <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35 }}
        className="min-h-[80vh] flex items-center justify-center px-4 py-12">
        <SEOHead title="Dokončete zkušební přístup" path="/vyzkousejte" description="Dokončete registraci a získejte přístup k materiálům Vividbooks." />
        <div className="w-full max-w-[520px]">
          <div className="text-center mb-10">
            <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-[#E8942A]/10 mb-5">
              <BookOpen className="w-8 h-8 text-[#E8942A]" />
            </div>
            <h1 className="font-['Cooper_Light',serif] text-[#001161] text-[28px] md:text-[36px] leading-[1.2] mb-4">
              {'Dokon\u010dete registraci \u2014 p\u0159\u00edstup budete m\u00edt hned.'}
            </h1>
            <p style={FF} className="text-[#001161]/60 text-[15px] md:text-[16px] leading-relaxed">
              {tokenWebinarTitle
                ? `\u00dadaje z p\u0159ihl\u00e1\u0161ky na webin\u00e1\u0159 ${tokenWebinarTitle} jsme p\u0159edvyplnili. Zkontrolujte je, dopl\u0148te chyb\u011bj\u00edc\u00ed a ode\u0161lete.`
                : '\u00dadaje z p\u0159ihl\u00e1\u0161ky jsme p\u0159edvyplnili. Zkontrolujte je, dopl\u0148te chyb\u011bj\u00edc\u00ed a ode\u0161lete.'}
            </p>
          </div>
          <TrialRegistrationForm initial={tokenPrefill} />
        </div>
      </motion.div>
    );
  }

  if (identity && identity.trialActivated) {
    const expiresDate = identity.expires ? new Date(identity.expires).toLocaleDateString('cs-CZ', { day: 'numeric', month: 'long', year: 'numeric' }) : null;
    return (
      <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35 }}
        className="min-h-[80vh] flex items-center justify-center px-4 py-12">
        <SEOHead title="Vyzkoušejte zdarma" path="/vyzkousejte" description="14denní zkušební přístup k digitálním učebnicím Vividbooks zdarma." />
        <div className="w-full max-w-[520px]">
          <div className="bg-gradient-to-br from-[#7C3AED]/10 to-[#5B4FD8]/5 border border-[#7C3AED]/20 rounded-[28px] p-8 text-center">
            <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-[#7C3AED]/15 mb-5">
              <Sparkles className="w-8 h-8 text-[#7C3AED]" />
            </div>
            <h1 className="font-['Cooper_Light',serif] text-[#001161] text-[28px] leading-[1.2] mb-2">
              {'V\u00edt\u00e1me v\u00e1s, '}{givenNameWithoutTitles(identity.name)}{'!'}
            </h1>
            {identity.webinarTitle && (
              <p style={FF} className="text-[#7C3AED] text-[14px] font-bold mb-4">{'Po registraci na: '}{identity.webinarTitle}</p>
            )}
            <div className="bg-white rounded-2xl p-5 mb-6 text-left space-y-3">
              <div className="flex items-center gap-3">
                <CheckCircle className="w-5 h-5 text-green-500 shrink-0" />
                <div>
                  <p style={FF} className="font-bold text-[#001161] text-[14px]">{'Zku\u0161ebn\u00ed p\u0159\u00edstup aktivov\u00e1n'}</p>
                  {expiresDate && <p style={FF} className="text-[#001161]/50 text-[12px]">{'Platnost do: '}{expiresDate}</p>}
                </div>
              </div>
              <div className="flex items-center gap-3">
                <User className="w-5 h-5 text-[#001161]/40 shrink-0" />
                <p style={FF} className="text-[#001161]/60 text-[13px]">{identity.email}</p>
              </div>
            </div>
            <p style={FF} className="text-[#001161]/60 text-[14px] mb-6">{'T\u00fdm Vividbooks v\u00e1m brzy po\u0161le p\u0159\u00edstupov\u00e9 \u00fadaje.'}</p>
            <a
              href={trialReturnHref()}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 bg-[#7C3AED] hover:bg-[#6D28D9] text-white font-bold text-[15px] px-8 py-3.5 rounded-full transition-all hover:scale-105 no-underline"
              style={FF}>
              <ExternalLink className="h-4 w-4 shrink-0" aria-hidden />
              {'Otev\u0159\u00edt aplikaci'}
            </a>
            <a href="/" className="block mx-auto mt-3 text-[13px] text-[#001161]/45 hover:text-[#001161]/70 transition-colors no-underline" style={FF}>
              {'Prohl\u00e9dnout u\u010debnice'}
            </a>
            <button onClick={() => { localStorage.removeItem('vvb_identity'); setIdentity(null); }}
              className="block mx-auto mt-4 text-[12px] text-[#001161]/30 hover:text-[#001161]/60 transition-colors cursor-pointer" style={FF}>
              {'Odhl\u00e1sit se'}
            </button>
          </div>
        </div>
      </motion.div>
    );
  }

  if (tokenParam && tokenError) {
    return (
      <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }}
        className="min-h-[80vh] flex items-center justify-center px-4 py-12">
        <div className="w-full max-w-[420px] text-center">
          <div className="bg-red-50 border border-red-200 rounded-[24px] p-8">
            <p style={FF} className="text-red-600 text-[16px] font-bold mb-2">{'Neplatn\u00fd odkaz'}</p>
            <p style={FF} className="text-[#001161]/60 text-[14px] mb-6">{tokenError}</p>
            <a href="/vyzkousejte" style={FF} className="text-[#7C3AED] font-bold text-[14px] underline hover:opacity-75">{'Zkusit znovu'}</a>
          </div>
        </div>
      </motion.div>
    );
  }

  return (
    <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35 }}
      className="min-h-[80vh] flex items-center justify-center px-4 py-12">
      <SEOHead title="Vyzkoušejte zdarma" path="/vyzkousejte"
        description="Získejte 14denní zkušební přístup k digitálním učebnicím Vividbooks zdarma." />
      <div className="w-full max-w-[520px]">

        {/* A/B test tlačítek (lib/abTrialCta): sem přijde i stávající zákazník z „Otevřít učebnice“,
            když ho web nepozná (jiný počítač, bez cookie) — ať se hned dostane do aplikace. */}
        <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-2 mb-8 rounded-2xl bg-[#001161]/[0.04] px-4 py-3 text-center">
          <span style={FF} className="text-[#001161]/70 text-[14px]">{'U\u017e m\u00e1te \u00fa\u010det?'}</span>
          <Link
            to={APP_ENTRY_PATH}
            onClick={() => trialStep('login_click', { place: 'trial_form' })}
            style={FF}
            className="inline-flex items-center gap-1.5 rounded-full bg-[#ff6a35] hover:bg-[#e8551f] px-4 py-1.5 text-white text-[14px] font-bold no-underline transition-colors"
          >
            {'P\u0159ihl\u00e1sit se'}
            <span aria-hidden>{'\u2192'}</span>
          </Link>
        </div>

        <div className="text-center mb-10">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-[#E8942A]/10 mb-5">
            <BookOpen className="w-8 h-8 text-[#E8942A]" />
          </div>
          <h1 className="font-['Cooper_Light',serif] text-[#001161] text-[28px] md:text-[36px] leading-[1.2] mb-4">
            {svpContext ? svpContext.title : 'Vyzkou\u0161ejte u\u010debn\u00ed materi\u00e1ly Vividbooks zdarma na 14 dn\u00ed'}
          </h1>
          {svpContext && (
            <p style={FF} className="text-[#001161]/75 text-[15px] md:text-[16px] leading-relaxed mb-3">
              {svpContext.text}
            </p>
          )}
          <p style={FF} className="text-[#001161]/60 text-[15px] md:text-[16px] leading-relaxed">
            {'Vypl\u0148te formul\u00e1\u0159 nebo n\u00e1m zavolejte na'}
            <Link to="/kontakt" className="inline-flex items-center gap-1.5 text-[#E8942A] font-bold hover:underline ml-1" style={FF}>
              <Phone className="w-4 h-4" /> +420 602 227 674
            </Link>
          </p>
        </div>

        <TrialRegistrationForm />
      </div>
    </motion.div>
  );
}