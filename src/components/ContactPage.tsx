import React, { useState, useRef, useEffect, lazy, Suspense } from 'react';
import { SEOHead } from './SEOHead';
import { ImageWithFallback } from './figma/ImageWithFallback';
import { Send, Mail, Sparkles, MessageCircle, Phone, Check } from 'lucide-react';
import imgVitekSkop from '../assets/team/vitek-skop.png';
import imgFrantisekCab from '../assets/team/frantisek-cab.png';
import { CONTACT_REPRESENTATIVES } from '../data/contactRepresentatives';
import { openCookieSettings } from '@/lib/cookieConsentStorage';
import { CAREER_PREVIEW_PATH, CAREER_PUBLIC } from '../config/careerPreview';

/** Inzeráty se načítají zvlášť, jen když se sekce Kariéra opravdu zobrazuje. */
const CareerSection = lazy(() => import('./CareerSection'));

/* ─── Obchodní zástupci ─────────────────────────────────────────── */
const REPRESENTATIVES = CONTACT_REPRESENTATIVES;

/* ─── Chyby v materiálech (redakce / obsah) ───────────────────────── */
/** cropScale = přiblížení ve kruhovém výřezu (1 = bez zoomu; +100 % → 2, +40 % → 1,4) */
const EDITORIAL_CONTACTS = [
  {
    id: 'vitek',
    name: 'Vítek Škop',
    email: 'vitek@vividbooks.com',
    phone: '+420\u00a0728\u00a0417\u00a0279',
    photo: imgVitekSkop,
    cropScale: 2,
    /** nižší % = víc horní části snímku (celá hlava); translateY posune bitmapu dolů v kruhu */
    /** kompromis mezi „moc dole“ (22px) a „moc nahoře“ (−18px) */
    objectPositionY: '36%',
    nudgeY: '8px',
  },
  {
    id: 'frantisek',
    name: 'František Cáb',
    email: 'frantisek@vividbooks.com',
    photo: imgFrantisekCab,
    cropScale: 1.4,
    objectPositionY: '34%',
    nudgeY: '16px',
  },
] as const;

/* ─── Distributoři ─────────────────────────────────────────────── */
const DISTRIBUTORS = [
  {
    id: 1,
    name: 'Baar Group s.r.o.',
    address: 'Hradská 506',
    city: '747 64  Velká Polom',
    phone: '+420 596 615 290',
    email: 'kancelar@baargroup.cz',
    logoColor: '#1A73E8',
    logoText: 'Baar\nGroup',
  },
  {
    id: 2,
    name: 'ABC učebnice',
    address: 'Menšíkova 1154',
    city: '383 01 Prachatice',
    phone: '+420 388 314 136',
    email: 'info@abcucebnice.cz',
    logoColor: '#2E7D32',
    logoText: 'ABC\nučebnice',
  },
  {
    id: 3,
    name: 'Učebnice Vaníček',
    address: 'Bohunická 52',
    city: '619 00 Brno - Horní Heršpice',
    phone: '+420 547 232 504',
    email: 'info@ucebnicevanicek.cz',
    logoColor: '#E53935',
    logoText: 'Vaníček',
  },
  {
    id: 4,
    name: 'ALBRA',
    address: 'Havlíčkova 197',
    city: '250 82 Úvaly',
    phone: '+420 281 980 201',
    email: 'uvaly@albra.cz',
    logoColor: '#FF6F00',
    logoText: 'ALBRA',
  },
  {
    id: 5,
    name: 'ANSA knihy',
    address: 'Pod Šternberkem 306',
    city: '763 02 Zlín 4',
    phone: '+420 577 018 073',
    email: 'ucebnice@ansa.cz',
    logoColor: '#1565C0',
    logoText: 'ANSA\nknihy',
  },
  {
    id: 6,
    name: 'Poprokan',
    address: 'Menšíkova 1154',
    city: '383 01 Prachatice',
    phone: '+420 388 314 136',
    email: 'kinstova@poprokan.cz',
    logoColor: '#E65100',
    logoText: 'POPROKAN',
  },
  {
    id: 7,
    name: 'Sevt',
    address: 'Pekařová 4',
    city: '181 06 Praha 8 - Bohnice',
    phone: '+420 283 090 354',
    email: 'objednavky@sevt.cz',
    logoColor: '#1976D2',
    logoText: 'SEVT',
  },
  {
    id: 8,
    name: 'Učebnice Vitoul',
    address: 'Nová Ves 5',
    city: '783 21 Litovel',
    phone: '+420 604 704 922',
    email: 'vitoul@javidis.cz',
    logoColor: '#6A1B9A',
    logoText: 'VITOUL',
  },
];

/* ─── Rep karta ─────────────────────────────────────────────────── */
function RepCard({ rep }: { rep: typeof REPRESENTATIVES[0] }) {
  return (
    <div className="flex flex-col items-center text-center gap-2">
      <div
        className="w-[120px] h-[120px] rounded-full overflow-hidden border-4 border-white mb-1 flex-shrink-0"
        style={{ boxShadow: '0 8px 24px rgba(0,17,97,0.13)' }}
      >
        <ImageWithFallback
          src={rep.photo}
          alt={rep.name}
          className="w-full h-full object-cover object-top"
        />
      </div>

      <h3
        className="text-[#001161] text-[17px] font-bold leading-tight"
        style={{ fontFamily: "'Fenomen Sans', sans-serif" }}
      >
        {rep.name}
      </h3>

      <a
        href={`mailto:${rep.email}`}
        className="text-[#4B48CC] text-[13px] underline hover:text-[#7C3AED] transition-colors"
        style={{ fontFamily: "'Fenomen Sans', sans-serif" }}
      >
        {rep.email}
      </a>

      <p
        className="text-[#001161] text-[13px]"
        style={{ fontFamily: "'Fenomen Sans', sans-serif" }}
      >
        {rep.phone}
      </p>

      <p
        className="text-[#001161]/55 text-[12px] leading-[1.5] max-w-[190px]"
        style={{ fontFamily: "'Fenomen Sans', sans-serif" }}
      >
        {rep.regions}
      </p>
    </div>
  );
}

function EditorialContactCard({ contact }: { contact: (typeof EDITORIAL_CONTACTS)[number] }) {
  return (
    <div className="flex flex-col items-center text-center gap-2 w-[220px]">
      <div
        className="w-[120px] h-[120px] rounded-full overflow-hidden border-4 border-white mb-1 flex-shrink-0"
        style={{ boxShadow: '0 8px 24px rgba(0,17,97,0.13)' }}
      >
        <ImageWithFallback
          src={contact.photo}
          alt={contact.name}
          className="w-full h-full max-w-none max-h-none object-cover"
          style={{
            objectPosition: `center ${contact.objectPositionY}`,
            transform: `scale(${contact.cropScale}) translateY(${contact.nudgeY})`,
            transformOrigin: 'center center',
          }}
        />
      </div>
      <h3
        className="text-[#001161] text-[17px] font-bold leading-tight"
        style={{ fontFamily: "'Fenomen Sans', sans-serif" }}
      >
        {contact.name}
      </h3>
      <a
        href={`mailto:${contact.email}`}
        className="text-[#4B48CC] text-[13px] underline hover:text-[#7C3AED] transition-colors break-all"
        style={{ fontFamily: "'Fenomen Sans', sans-serif" }}
      >
        {contact.email}
      </a>
      {'phone' in contact && contact.phone ? (
        <p className="text-[#001161] text-[13px]" style={{ fontFamily: "'Fenomen Sans', sans-serif" }}>
          {contact.phone}
        </p>
      ) : null}
    </div>
  );
}

/* ─── Distributor karta ─────────────────────────────────────────── */
function DistributorCard({ dist }: { dist: typeof DISTRIBUTORS[0] }) {
  const ff = "'Fenomen Sans', sans-serif";
  return (
    <div className="flex flex-col gap-1.5">
      <p
        className="text-[#001161] text-[15px] font-bold"
        style={{ fontFamily: ff }}
      >
        {dist.name}
      </p>
      <p
        className="text-[#001161]/70 text-[13px]"
        style={{ fontFamily: ff }}
      >
        {dist.address}
      </p>
      <p
        className="text-[#001161]/70 text-[13px]"
        style={{ fontFamily: ff }}
      >
        {dist.city}
      </p>
      <p
        className="text-[#001161]/70 text-[13px]"
        style={{ fontFamily: ff }}
      >
        {dist.phone}
      </p>
      <a
        href={`mailto:${dist.email}`}
        className="text-[#4B48CC] text-[13px] underline hover:text-[#7C3AED] transition-colors"
        style={{ fontFamily: ff }}
      >
        {dist.email}
      </a>
    </div>
  );
}

/* ─── Chat podpory (T-401) ───────────────────────────────────────────
 * Každý rozhovor je vlákno ve Slacku (#chat-z-webu) přes Pošťáka (vividbooks-ultra, Edge funkce
 * postar, routy /web-chat/*). Asistent (AI) odpovídá hned (T-518) s aktuálními daty webu; pod jeho
 * poslední odpovědí je bobánek s telefonem a polem na e-mail pro živého člověka (POST /email
 * s clovek:true → zpráva do vlákna). Odpověď kolegy z vlákna se tu ukáže do pár sekund.
 * Rozhovor se pamatuje v prohlížeči (localStorage).
 */
const ff = "'Fenomen Sans', sans-serif";
const CHAT_API = 'https://qypiuvqglsmxdsnyazih.supabase.co/functions/v1/postar/web-chat';
const CHAT_SID_KEY = 'vb-web-chat-sid';
const CHAT_EMAIL_KEY = 'vb-web-chat-email';
const CHAT_HUMAN_KEY = 'vb-web-chat-clovek';
const PHONE = '+420 602 227 674';
const PHONE_HREF = 'tel:+420602227674';
const POLL_MS = 4000;
const POLL_WAITING_MS = 2000;
const POLL_STOP_MS = 30 * 60 * 1000;

interface ChatMessage {
  id: string;
  kdo: 'navstevnik' | 'tym' | 'ai';
  jmeno?: string | null;
  text: string;
  kdy: string;
  pending?: boolean;
}

const SUGGESTIONS = [
  'Jaké předměty Vividbooks pokrývá?',
  'Jak funguje zkušební přístup?',
  'Kolik stojí licence pro školu?',
  'Jak probíhá objednávka pro školu?',
];

const TEAM_AVATARS = [
  { name: 'Gabriela', photo: 'https://cdn.prod.website-files.com/5dfa34b974e1f6e9cbef33b5/68499506e61fe43631528e42_gabriela-vividbooks.avif' },
  { name: 'Iveta', photo: 'https://cdn.prod.website-files.com/5dfa34b974e1f6e9cbef33b5/66b10b0f591597464fe410a0_obchodni-zastupce-vividbooks-iveta-fiserova.webp' },
];

function chatSid(): string {
  try {
    const stored = localStorage.getItem(CHAT_SID_KEY);
    if (stored && /^[a-zA-Z0-9-]{16,64}$/.test(stored)) return stored;
    const sid = typeof crypto !== 'undefined' && 'randomUUID' in crypto
      ? crypto.randomUUID()
      : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}-${Math.random().toString(36).slice(2)}`;
    localStorage.setItem(CHAT_SID_KEY, sid);
    return sid;
  } catch {
    return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}-${Math.random().toString(36).slice(2)}`;
  }
}

/** Neutrální ikona týmu (bez fotky konkrétního člověka). */
function TeamIcon({ size = 'md' }: { size?: 'md' | 'lg' }) {
  const box = size === 'lg' ? 'w-10 h-10' : 'w-8 h-8';
  const icon = size === 'lg' ? 'w-5 h-5' : 'w-4 h-4';
  return (
    <div
      className={`${box} rounded-full border-2 border-white flex-shrink-0 bg-[#001161] flex items-center justify-center`}
      style={{ boxShadow: '0 2px 8px rgba(0,17,97,0.15)' }}
      aria-hidden
    >
      <MessageCircle className={`${icon} text-white`} />
    </div>
  );
}

function Avatar({ msg }: { msg: ChatMessage }) {
  const member = TEAM_AVATARS.find(m => msg.kdo === 'tym' && msg.jmeno?.toLowerCase().startsWith(m.name.toLowerCase().slice(0, 4)));
  const ring = { boxShadow: '0 2px 8px rgba(0,17,97,0.15)' };
  if (member) {
    return (
      <div className="w-8 h-8 rounded-full overflow-hidden border-2 border-white flex-shrink-0" style={ring}>
        <img src={member.photo} alt={member.name} className="w-full h-full object-cover object-top" />
      </div>
    );
  }
  if (msg.kdo === 'ai') {
    return (
      <div className="w-8 h-8 rounded-full border-2 border-white flex-shrink-0 bg-[#EEF0FF] flex items-center justify-center" style={ring}>
        <Sparkles className="w-4 h-4 text-[#4B48CC]" />
      </div>
    );
  }
  return (
    <div className="w-8 h-8 rounded-full border-2 border-white flex-shrink-0 bg-[#4B48CC] text-white text-[13px] font-bold flex items-center justify-center" style={{ ...ring, fontFamily: ff }}>
      {(msg.jmeno || 'V').slice(0, 1).toUpperCase()}
    </div>
  );
}

/** Odkazy v odpovědi klikací (jen http/https), zbytek čistý text. */
function MessageText({ text }: { text: string }) {
  // Tečka nebo čárka za adresou na konci věty do odkazu nepatří (T-518).
  const parts = text.split(/(https?:\/\/[^\s)]*[^\s).,;:!?])/g);
  return (
    <>
      {parts.map((p, i) =>
        /^https?:\/\//.test(p) ? (
          <a key={i} href={p} target="_blank" rel="noopener noreferrer" className="underline break-all">{p}</a>
        ) : (
          <React.Fragment key={i}>{p}</React.Fragment>
        ),
      )}
    </>
  );
}

/** Bobánek pod odpovědí asistenta: odkaz na živého člověka (telefon nebo e-mail). */
function HumanHandoff({
  emailSaved,
  done,
  onSubmit,
}: {
  emailSaved: string;
  done: boolean;
  onSubmit: (email: string) => Promise<boolean>;
}) {
  const [value, setValue] = useState(emailSaved);
  const [busy, setBusy] = useState(false);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    await onSubmit(value.trim());
    setBusy(false);
  };
  return (
    <div
      className="ml-[42px] mr-1 sm:mr-8 -mt-1 bg-white rounded-2xl px-4 py-3 text-[13px] leading-snug text-[#001161]/75"
      style={{ fontFamily: ff, boxShadow: '0 1px 4px rgba(0,17,97,0.07)' }}
      data-testid="chat-handoff"
    >
      <p>
        {'Toto je automatická odpověď. Chcete mluvit s živým člověkem? Zavolejte na '}
        <a href={PHONE_HREF} className="inline-flex items-center gap-1 font-bold text-[#4B48CC] whitespace-nowrap hover:underline">
          <Phone className="w-3.5 h-3.5" aria-hidden />
          {PHONE}
        </a>
        {', nebo nám nechte e-mail a ozveme se.'}
      </p>
      {done ? (
        <p className="mt-2 flex items-center gap-1.5 text-[#1a7f4b] font-bold">
          <Check className="w-4 h-4 flex-shrink-0" aria-hidden />
          {`Díky, kolegové se vám ozvou na ${emailSaved}.`}
        </p>
      ) : (
        <form onSubmit={submit} className="mt-2 flex flex-wrap items-center gap-2">
          <input
            type="email"
            required
            value={value}
            onChange={e => setValue(e.target.value)}
            placeholder={'váš@e-mail.cz'}
            aria-label={'Váš e-mail'}
            className="flex-1 min-w-[150px] bg-[#F7F8FC] rounded-[8px] px-3 py-2 text-[13px] text-[#001161] placeholder:text-[#001161]/30 border border-[#001161]/8 focus:border-[#4B48CC] focus:outline-none"
          />
          <button
            type="submit"
            disabled={busy || !value.trim()}
            className="px-3.5 py-2 rounded-[8px] bg-[#4B48CC] hover:bg-[#3d3ab5] disabled:opacity-40 text-white text-[13px] font-bold cursor-pointer whitespace-nowrap"
          >
            {busy ? 'Odesílám…' : 'Ozvěte se mi'}
          </button>
        </form>
      )}
    </div>
  );
}

function AiChat() {
  const [sid] = useState(chatSid);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [waiting, setWaiting] = useState(false);
  const [aiInS, setAiInS] = useState<number | null>(null);
  const [error, setError] = useState('');
  const [email, setEmail] = useState('');
  const [emailSaved, setEmailSaved] = useState<string>(() => {
    try { return localStorage.getItem(CHAT_EMAIL_KEY) || ''; } catch { return ''; }
  });
  const [humanDone, setHumanDone] = useState<boolean>(() => {
    try { return localStorage.getItem(CHAT_HUMAN_KEY) === sid; } catch { return false; }
  });
  const waitingRef = useRef(false);
  const lastActivity = useRef(Date.now());
  const inputRef = useRef<HTMLInputElement>(null);
  const scrollContainerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = scrollContainerRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages, waiting]);

  const applyServer = (data: { zpravy?: ChatMessage[]; ceka?: boolean; ai_za_s?: number | null }, replace = true) => {
    if (Array.isArray(data.zpravy)) {
      setMessages(prev => {
        if (replace) return data.zpravy!;
        const known = new Set(prev.filter(m => !m.pending).map(m => m.id));
        const fresh = data.zpravy!.filter(m => !known.has(m.id));
        return fresh.length ? [...prev.filter(m => !m.pending), ...fresh] : prev;
      });
    }
    if (typeof data.ceka === 'boolean') { setWaiting(data.ceka); waitingRef.current = data.ceka; }
    setAiInS(typeof data.ai_za_s === 'number' ? data.ai_za_s : null);
  };

  const poll = async () => {
    try {
      const res = await fetch(`${CHAT_API}/zpravy?sid=${encodeURIComponent(sid)}`);
      const data = await res.json();
      if (res.ok && data.ok) applyServer(data);
    } catch {
      /* další pokus za chvíli */
    }
  };

  // Načíst rozhovor z minula, pak se ptát na nové zprávy; když čekáme na odpověď, častěji.
  useEffect(() => {
    poll();
    let last = Date.now();
    const t = window.setInterval(() => {
      if (document.hidden) return;
      if (Date.now() - lastActivity.current > POLL_STOP_MS) return;
      if (Date.now() - last < (waitingRef.current ? POLL_WAITING_MS : POLL_MS) - 100) return;
      last = Date.now();
      poll();
    }, 500);
    return () => window.clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sid]);

  const send = async (question: string) => {
    const q = question.trim();
    if (!q || sending) return;
    setInput('');
    setError('');
    setSending(true);
    lastActivity.current = Date.now();
    setMessages(prev => [...prev, { id: `tmp-${Date.now()}`, kdo: 'navstevnik', text: q, kdy: new Date().toISOString(), pending: true }]);
    setWaiting(true);
    waitingRef.current = true;
    try {
      const res = await fetch(`${CHAT_API}/zprava`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sid, text: q, email: emailSaved || undefined, stranka: window.location.pathname }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.ok) throw new Error(data.error || 'Zprávu se nepodařilo odeslat.');
      applyServer({ zpravy: data.zpravy, ceka: true, ai_za_s: typeof data.ai_za_s === 'number' ? data.ai_za_s : 0 });
    } catch (e: unknown) {
      setMessages(prev => prev.filter(m => !m.pending));
      setInput(q);
      setWaiting(false);
      waitingRef.current = false;
      setError(e instanceof Error ? e.message : 'Zprávu se nepodařilo odeslat.');
    } finally {
      setSending(false);
      setTimeout(() => inputRef.current?.focus(), 50);
    }
  };

  const saveEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    const v = email.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v)) { setError('Zkontrolujte prosím e-mail.'); return; }
    try {
      const res = await fetch(`${CHAT_API}/email`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sid, email: v }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.ok) throw new Error(data.error || 'E-mail se nepodařilo uložit.');
      setEmailSaved(v);
      setError('');
      try { localStorage.setItem(CHAT_EMAIL_KEY, v); } catch { /* nevadí */ }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'E-mail se nepodařilo uložit.');
    }
  };

  /** Bobánek „Chcete mluvit s živým člověkem?“: e-mail do rozhovoru, kolegové dostanou upozornění ve vlákně. */
  const requestHuman = async (v: string): Promise<boolean> => {
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v)) { setError('Zkontrolujte prosím e-mail.'); return false; }
    try {
      const res = await fetch(`${CHAT_API}/email`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sid, email: v, clovek: true }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.ok) throw new Error(data.error || 'E-mail se nepodařilo uložit.');
      setEmailSaved(v);
      setHumanDone(true);
      setError('');
      try { localStorage.setItem(CHAT_EMAIL_KEY, v); localStorage.setItem(CHAT_HUMAN_KEY, sid); } catch { /* nevadí */ }
      return true;
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'E-mail se nepodařilo uložit.');
      return false;
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    send(input);
  };

  const aiTyping = waiting && aiInS === 0;
  const hasVisitorMsg = messages.some(m => m.kdo === 'navstevnik');
  const lastAiId = [...messages].reverse().find(m => m.kdo === 'ai')?.id;

  return (
    <div className="bg-white rounded-[24px] overflow-hidden" style={{ boxShadow: '0 4px 32px rgba(0,17,97,0.10)', border: '1px solid rgba(0,17,97,0.07)' }}>
      <div className="flex items-center gap-3 px-5 py-4 border-b border-[#001161]/7 bg-white">
        {/* T-453: bez fotek obchodnic – v chatu odpovídá i asistent (AI), tvář konkrétního člověka by mátla */}
        <TeamIcon size="lg" />
        <div className="ml-2">
          <p className="text-[#001161] text-[15px] font-bold leading-tight" style={{ fontFamily: ff }}>
            {'Tým Vividbooks'}
          </p>
          <div className="flex items-start gap-1.5 mt-0.5">
            <span className="w-2 h-2 mt-[5px] flex-shrink-0 rounded-full bg-[#4ade80]" />
            <span className="text-[#001161]/45 text-[12px]" style={{ fontFamily: ff }}>
              {'Odpoví vám hned asistent (AI). Kolegové rozhovor vidí a mohou se připojit.'}
            </span>
          </div>
        </div>
      </div>

      <div ref={scrollContainerRef} className="min-h-[260px] max-h-[400px] overflow-y-auto px-5 py-5 flex flex-col gap-3 bg-[#F7F8FC]">
        <div className="flex gap-2.5 items-end">
          <TeamIcon />
          <div className="flex flex-col gap-1 max-w-[75%]">
            <span className="text-[11px] text-[#001161]/40 ml-1" style={{ fontFamily: ff }}>Tým Vividbooks</span>
            <div className="bg-white px-4 py-3 rounded-2xl rounded-bl-sm text-[14px] text-[#001161] leading-relaxed" style={{ fontFamily: ff, boxShadow: '0 1px 4px rgba(0,17,97,0.07)' }}>
              {'Dobrý den! 👋 Napište, s čím potřebujete pomoct. Hned vám odpoví asistent (AI) a kolegové z týmu rozhovor vidí.'}
            </div>
          </div>
        </div>

        {messages.length === 0 && (
          <div className="flex flex-wrap gap-2 mt-1 ml-11">
            {SUGGESTIONS.map(s => (
              <button
                key={s}
                type="button"
                onClick={() => send(s)}
                className="px-3.5 py-1.5 bg-white border border-[#001161]/12 rounded-[8px] text-[13px] text-[#001161]/65 hover:border-[#4B48CC] hover:text-[#4B48CC] transition-colors cursor-pointer"
                style={{ fontFamily: ff, boxShadow: '0 1px 3px rgba(0,17,97,0.06)' }}
              >
                {s}
              </button>
            ))}
          </div>
        )}

        {messages.map(msg => {
          const mine = msg.kdo === 'navstevnik';
          return (
            <React.Fragment key={msg.id}>
            <div className={`flex gap-2.5 items-end ${mine ? 'flex-row-reverse' : 'flex-row'}`}>
              {!mine && <Avatar msg={msg} />}
              <div className={`flex flex-col gap-1 max-w-[75%] ${mine ? 'items-end' : 'items-start'}`}>
                {!mine && (
                  <span className="text-[11px] text-[#001161]/40 ml-1" style={{ fontFamily: ff }}>
                    {msg.kdo === 'ai' ? 'Asistent (AI)' : msg.jmeno || 'Tým Vividbooks'}
                  </span>
                )}
                <div
                  className={`px-4 py-3 rounded-2xl text-[14px] leading-relaxed whitespace-pre-wrap ${
                    mine
                      ? `bg-[#4B48CC] text-white rounded-br-sm ${msg.pending ? 'opacity-70' : ''}`
                      : msg.kdo === 'ai'
                        ? 'bg-[#EEF0FF] text-[#001161] rounded-bl-sm'
                        : 'bg-white text-[#001161] rounded-bl-sm'
                  }`}
                  style={{ fontFamily: ff, boxShadow: '0 1px 4px rgba(0,17,97,0.07)' }}
                >
                  <MessageText text={msg.text} />
                </div>
              </div>
            </div>
            {msg.id === lastAiId && (
              <HumanHandoff emailSaved={emailSaved} done={humanDone} onSubmit={requestHuman} />
            )}
            </React.Fragment>
          );
        })}

        {waiting && hasVisitorMsg && (
          aiTyping ? (
            <div className="flex gap-2.5 items-end">
              <Avatar msg={{ id: 'ai-typing', kdo: 'ai', text: '', kdy: '' }} />
              <div className="bg-[#EEF0FF] px-4 py-3 rounded-2xl rounded-bl-sm flex items-center gap-1.5" style={{ boxShadow: '0 1px 4px rgba(0,17,97,0.07)' }}>
                <span className="w-2 h-2 rounded-full bg-[#001161]/25 animate-bounce" style={{ animationDelay: '0ms' }} />
                <span className="w-2 h-2 rounded-full bg-[#001161]/25 animate-bounce" style={{ animationDelay: '150ms' }} />
                <span className="w-2 h-2 rounded-full bg-[#001161]/25 animate-bounce" style={{ animationDelay: '300ms' }} />
              </div>
            </div>
          ) : (
            <p className="text-center text-[12px] text-[#001161]/45 px-4" style={{ fontFamily: ff }}>
              {aiInS && aiInS > 0
                ? `Zprávu jsme dostali, kolegové ji vidí. Když nikdo neodpoví do ${Math.max(1, Math.ceil(aiInS / 60))} min, odpoví asistent (AI).`
                : 'Zprávu jsme dostali, kolegové ji vidí.'}
            </p>
          )
        )}
      </div>

      {/* Dole jen když asistent ještě neodpověděl (jinak e-mail nabízí bobánek pod odpovědí). */}
      {hasVisitorMsg && !lastAiId && (
        emailSaved ? (
          <p className="px-5 py-2 text-[12px] text-[#001161]/50 border-t border-[#001161]/7 bg-white" style={{ fontFamily: ff }}>
            {`Kolegové vám mohou odpovědět i na ${emailSaved}.`}
          </p>
        ) : (
          <form onSubmit={saveEmail} className="flex items-center gap-2 px-4 py-2 border-t border-[#001161]/7 bg-white">
            <span className="text-[12px] text-[#001161]/50 whitespace-nowrap" style={{ fontFamily: ff }}>{'Odpověď i e-mailem?'}</span>
            <input
              type="email"
              value={email}
              onChange={e => setEmail(e.target.value)}
              placeholder={'váš@e-mail.cz'}
              className="flex-1 min-w-0 bg-[#F7F8FC] rounded-[8px] px-3 py-1.5 text-[13px] text-[#001161] placeholder:text-[#001161]/30 border border-[#001161]/8 focus:border-[#4B48CC] focus:outline-none"
              style={{ fontFamily: ff }}
            />
            <button type="submit" className="px-3 py-1.5 rounded-[8px] text-[12px] font-bold text-[#4B48CC] hover:bg-[#EEF0FF] cursor-pointer" style={{ fontFamily: ff }}>
              {'Uložit'}
            </button>
          </form>
        )
      )}

      {error && (
        <p className="px-5 py-2 text-[12px] text-[#d4380d] bg-white" style={{ fontFamily: ff }}>{error}</p>
      )}

      <form
        onSubmit={handleSubmit}
        className="flex items-center gap-3 px-4 py-3 border-t border-[#001161]/7 bg-white"
      >
        <input
          ref={inputRef}
          value={input}
          onChange={e => setInput(e.target.value)}
          placeholder={'Napište zprávu…'}
          disabled={sending}
          maxLength={2000}
          className="flex-1 bg-[#F7F8FC] rounded-[8px] px-4 py-2.5 text-[14px] text-[#001161] placeholder:text-[#001161]/30 border border-[#001161]/8 focus:border-[#4B48CC] focus:outline-none transition-colors disabled:opacity-50"
          style={{ fontFamily: ff }}
        />
        <button
          type="submit"
          disabled={sending || !input.trim()}
          className="w-10 h-10 rounded-full bg-[#4B48CC] hover:bg-[#3d3ab5] disabled:opacity-35 flex items-center justify-center transition-all cursor-pointer active:scale-95 flex-shrink-0"
        >
          <Send className="w-4 h-4 text-white" />
        </button>
      </form>
    </div>
  );
}

/* ─── Hlavní stránka ─────────────────────────────────────────────── */
export function ContactPage({ careerPreview = false }: { careerPreview?: boolean }) {
  const showCareer = CAREER_PUBLIC || careerPreview;
  return (
    <div className="min-h-screen bg-white">
      <SEOHead
        title="Kontakt"
        path={careerPreview ? CAREER_PREVIEW_PATH : '/kontakt'}
        noIndex={careerPreview}
        description="Kontaktujte Vividbooks: telefon +420 602 227 674, e-mail hello@vividbooks.com. Obchodní zástupci po krajích, redakce a distribuce."
      />

      {/* ══ SEKCE 0: AI Chat ══ */}
      <section className="max-w-3xl mx-auto px-6 pt-14 pb-2">
        <div className="text-center mb-8">
          <p
            className="text-[#001161] text-[26px] font-normal mb-1"
            style={{ fontFamily: ff }}
          >
            {'Máte dotazy? Jsme tu pro vás.'}
          </p>
          <a
            href="mailto:hello@vividbooks.com"
            className="inline-flex items-center justify-center gap-2.5 text-[#001161] text-[26px] sm:text-[30px] font-black mb-3 hover:text-[#4B48CC] transition-colors break-all sm:break-normal"
            style={{ fontFamily: ff }}
          >
            <Mail className="w-6 h-6 sm:w-7 sm:h-7 shrink-0" aria-hidden />
            <span>hello@vividbooks.com</span>
          </a>
          <h1
            className="text-[#001161] text-[28px] sm:text-[32px] font-black"
            style={{ fontFamily: ff }}
          >
            {'Zavolejte: +420\u00a0602\u00a0227\u00a0674'}
          </h1>
          <p
            className="text-[#001161]/60 text-[14px] mt-3"
            style={{ fontFamily: ff }}
          >
            {'Technick\u00fd probl\u00e9m? Napi\u0161te nebo zavolejte '}
            <a
              href="mailto:vitek@vividbooks.com"
              className="text-[#4B48CC] underline hover:text-[#7C3AED] transition-colors"
            >
              {'V\u00edtkovi \u0160kopovi'}
            </a>
            {' \u2013 '}
            <a
              href="tel:+420728417279"
              className="text-[#4B48CC] underline hover:text-[#7C3AED] transition-colors"
            >
              {'+420\u00a0728\u00a0417\u00a0279'}
            </a>
          </p>
        </div>

        <div className="flex items-center gap-2 mb-2 px-1">
          <span
            className="text-[#001161]/50 text-[13px] font-semibold tracking-widest uppercase"
            style={{ fontFamily: ff }}
          >
            {'Napište nám'}
          </span>
        </div>

        <AiChat />
      </section>

      {/* Oddělovač */}
      <div className="border-t border-[#001161]/8 mx-6 mt-14" />

      {/* ══ SEKCE 1: Hero + Obchodní zástupci ══ */}
      <section className="max-w-5xl mx-auto px-6 pt-16 pb-20">

        {/* Nadpis sekce */}
        <p
          className="text-[#001161] text-[15px] font-semibold text-center mb-10 tracking-wide"
          style={{ fontFamily: ff }}
        >
          Naši obchodní zástupci
        </p>

        {/* Grid — 3 krajští zástupci nahoře */}
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-x-6 gap-y-12 mb-12">
          {REPRESENTATIVES.slice(0, 3).map(rep => (
            <RepCard key={rep.id} rep={rep} />
          ))}
        </div>

        {/* Podpora dole — centrovaně */}
        <div className="flex justify-center gap-12 flex-wrap">
          {REPRESENTATIVES.slice(3).map(rep => (
            <div key={rep.id} className="w-[220px]">
              <RepCard rep={rep} />
            </div>
          ))}
        </div>

        <div className="border-t border-[#001161]/10 pt-14 mt-14">
          <p
            className="text-[#001161] text-[15px] font-semibold text-center mb-3 tracking-wide max-w-[520px] mx-auto leading-snug"
            style={{ fontFamily: ff }}
          >
            {'Na\u0161li jste chybu v na\u0161ich materi\xe1lech? Napi\u0161te n\xe1m:'}
          </p>
          <p
            className="text-[#001161]/70 text-[14px] text-center max-w-[560px] mx-auto leading-relaxed mb-10 px-1"
            style={{ fontFamily: ff }}
          >
            {'Chyby v online materi\xe1lech opravujeme ihned \u2014 je to na\u0161e priorita.'}
          </p>
          <div className="flex justify-center gap-12 md:gap-20 flex-wrap">
            {EDITORIAL_CONTACTS.map((c) => (
              <EditorialContactCard key={c.id} contact={c} />
            ))}
          </div>
        </div>
      </section>

      {/* ══ Kariéra (zatím jen na neveřejné adrese — viz config/careerPreview.ts) ══ */}
      {showCareer ? (
        <Suspense fallback={null}>
          <CareerSection preview={careerPreview} />
        </Suspense>
      ) : null}

      {/* Oddělovač */}
      <div className="border-t border-[#001161]/8 mx-6" />

      {/* ══ SEKCE 2: Distribuce tištěných materiálů ══ */}
      <section className="max-w-5xl mx-auto px-6 py-16 pb-24">
        <p
          className="text-[#001161] text-[15px] font-semibold text-center mb-12 tracking-wide"
          style={{ fontFamily: ff }}
        >
          Distribuce tište{'n'}ých materiálů
        </p>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-x-8 gap-y-12">
          {DISTRIBUTORS.map(dist => (
            <DistributorCard key={dist.id} dist={dist} />
          ))}
        </div>

        <p className="mt-14 text-center">
          <button
            type="button"
            onClick={() => openCookieSettings()}
            className="font-['Fenomen_Sans',sans-serif] text-[13px] text-[#001161]/60 underline underline-offset-2 hover:text-[#001161]"
          >
            {'Nastavení cookies'}
          </button>
        </p>
      </section>
    </div>
  );
}