import React, { useRef, useState } from 'react';
import { ArrowRight, Check, ChevronDown, Maximize, MonitorSmartphone, Pause, Play } from 'lucide-react';
import { Link } from 'react-router';
import { publicAssetUrl } from '../utils/publicAssetUrl';

/** Minimální počet sešitů, od kterého škola dostane interaktivní matematiku zdarma. */
export const MATH_INTERACTIVE_FREE_FROM_QTY = 15;

const FEATURES_1ST = [
  'Každá stránka sešitu na tabuli',
  'Řešení u každé úlohy',
  'Minihry k procvičení',
  'Početník',
  'Matematická tabule',
  'Pomůcky k vytištění',
];

const FEATURES_2ND = [
  'Každý list sešitu na tabuli',
  'Řešení krok po kroku',
  'Učební text',
  'Procvičování a soutěže',
  'Testy a písemky',
  'Aplikace Rýsování',
];

/** Rolování na ukázku aplikace (matematika) nebo na srovnání digitálního přístupu (ostatní předměty). */
function scrollToAppInfo(e: React.MouseEvent) {
  const el = document.getElementById('co-v-aplikaci') || document.getElementById('digitalni-pristup');
  if (el) {
    e.preventDefault();
    el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
}

/**
 * Karta pod tlačítkem košíku: digitální verze je k sešitům zdarma (pro školy od 15 ks),
 * aby nepůsobila jako placený doplněk.
 */
function AppInfoLink() {
  return (
    <a
      href="#co-v-aplikaci"
      onClick={scrollToAppInfo}
      className="inline-flex items-center gap-0.5 whitespace-nowrap font-bold text-[#5b4fd8] hover:underline"
    >
      {'Co v aplikaci najdete'}
      <ArrowRight className="h-3.5 w-3.5" />
    </a>
  );
}

/**
 * Karta pod tlačítkem košíku: digitální verze je k sešitům zdarma (pro školy od 15 ks).
 * Vlevo malá „rovnice“ 15 sešitů = aplikace, vpravo jedna věta a výčet.
 */
export function FreeDigitalIncluded({
  title,
  features,
  coverSrc,
  illustration,
  digitalHref,
  onShowApp,
}: {
  title: string;
  features: string[];
  /** Obálka sešitu do stohu vlevo. */
  coverSrc?: string;
  /** Místo ikony aplikace (např. animace kladky u fyziky). */
  illustration?: React.ReactNode;
  /** Stránka digitální učebnice předmětu — rozbalený box na ni odkazuje. */
  digitalHref?: string;
  /** Stránka se záložkami: „Co v aplikaci najdete“ otevře záložku místo rozbalení boxu. */
  onShowApp?: () => void;
}) {
  // Rozbalení jako u Metodiky: co v aplikaci najdete + odkaz na digitální učebnici (Vítek 29. 11. 2026).
  const [open, setOpen] = useState(false);
  return (
    <div
      className="@container rounded-[20px] bg-[#f5f3ff] p-4"
      style={{ fontFamily: "'Fenomen Sans', sans-serif", color: '#001161' }}
    >
      <div className="flex items-center gap-4">
      <div className="flex shrink-0 items-center gap-2" aria-hidden>
        <div className={`relative h-[62px] w-[52px] ${illustration ? 'hidden' : ''}`}>
          {[1, 0].map((i) => (
            <div
              key={i}
              className="absolute bottom-0 h-[56px] w-[40px] overflow-hidden rounded-[3px] bg-white shadow-[0_4px_10px_rgba(0,17,97,0.18)]"
              style={{ left: i * 7, transform: `rotate(${i * -6}deg)`, zIndex: 2 - i }}
            >
              {coverSrc ? <img src={coverSrc} alt="" className="h-full w-full object-cover" /> : null}
            </div>
          ))}
          <span className="absolute -right-2 -top-1.5 z-10 rounded-full bg-[#5b4fd8] px-1.5 py-px text-[10.5px] font-bold text-white">
            {`${MATH_INTERACTIVE_FREE_FROM_QTY}\u00d7`}
          </span>
        </div>
        {illustration ? null : <span className="hidden text-[20px] font-bold text-[#5b4fd8]/60 @[400px]:inline">{'='}</span>}
        {illustration ? (
          <span className="grid size-[120px] place-items-center rounded-[20px] bg-white shadow-[0_4px_12px_rgba(91,79,216,0.15)]">
            {illustration}
          </span>
        ) : (
        <span className="hidden size-[52px] place-items-center @[400px]:grid rounded-[14px] bg-white text-[#5b4fd8] shadow-[0_4px_12px_rgba(91,79,216,0.15)]">
          <MonitorSmartphone className="h-6 w-6" />
        </span>
        )}
      </div>
      <div className="min-w-0">
        <p className="text-[15px] font-bold leading-snug">{title}</p>
        {!open && <p className="mt-0.5 text-[12.5px] leading-snug text-[#001161]/65">{features.join(' \u00b7 ')}</p>}
        <button
          type="button"
          onClick={() => (onShowApp ? onShowApp() : setOpen((o) => !o))}
          aria-expanded={onShowApp ? undefined : open}
          className="mt-1 inline-flex cursor-pointer items-center gap-1 text-[12.5px] font-bold text-[#5b4fd8] hover:underline"
        >
          {'Co v aplikaci najdete'}
          {onShowApp ? <ArrowRight className="h-3.5 w-3.5" /> : <ChevronDown className={`h-3.5 w-3.5 transition-transform ${open ? 'rotate-180' : ''}`} />}
        </button>
      </div>
      </div>
      {open && (
        <div className="mt-4 border-t border-[#001161]/8 pt-1">
          <p className="mb-1 mt-2 text-[11px] font-bold uppercase tracking-[0.15em] text-[#001161]/35">{'Co v aplikaci najdete'}</p>
          {features.map((f) => (
            <div key={f} className="flex items-center gap-3 border-b border-[#001161]/6 py-2.5">
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-[7px] bg-white text-[#5b4fd8]">
                <Check className="h-3.5 w-3.5" />
              </span>
              <span className="text-[14px] font-semibold leading-snug">{f}</span>
            </div>
          ))}
          {digitalHref ? (
            <Link to={digitalHref} className="mt-3 inline-flex items-center gap-1 text-[13px] font-bold text-[#5b4fd8] no-underline hover:underline">
              {'Více o digitální učebnici'}
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          ) : (
            <span className="mt-3 inline-block text-[13px]"><AppInfoLink /></span>
          )}
        </div>
      )}
    </div>
  );
}

/** Matematika: interaktivní verze k sešitům (seznam podle stupně). */
export function MathInteractiveIncluded({
  secondStage,
  coverSrc,
  illustration,
  digitalHref,
  onShowApp,
}: {
  secondStage: boolean;
  subjectSlug?: string;
  coverSrc?: string;
  /** Animace místo stohu sešitů a ikony (počítadlo / kružítko). */
  illustration?: React.ReactNode;
  digitalHref?: string;
  onShowApp?: () => void;
}) {
  return (
    <FreeDigitalIncluded
      onShowApp={onShowApp}
      coverSrc={coverSrc}
      illustration={illustration}
      digitalHref={digitalHref}
      title={`Od ${MATH_INTERACTIVE_FREE_FROM_QTY}\u00a0ks sešitů máte interaktivní matematiku zdarma`}
      features={secondStage ? FEATURES_2ND : FEATURES_1ST}
    />
  );
}

function sesitWord(n: number): string {
  if (n === 1) return 'sešit';
  if (n >= 2 && n <= 4) return 'sešity';
  return 'sešitů';
}

/** Je řádek košíku tištěný sešit matematiky? (počítá se do limitu 15 ks) */
export function isMathWorkbookCartLine(item: { productName?: string; itemGroup?: string; bundleId?: string }): boolean {
  const text = `${item.productName || ''} ${item.itemGroup || ''}`.toLowerCase();
  return text.includes('matematik') && !/digit|p[řr]edplatn|licenc/.test(text);
}

/**
 * Ukazatel v košíku / objednávce: kolik sešitů matematiky zbývá do interaktivní verze zdarma.
 * Po dosažení limitu se zazelená a potvrdí, že je v ceně.
 */
export function MathInteractiveMeter({ count, className = '' }: { count: number; className?: string }) {
  if (count <= 0) return null;
  const limit = MATH_INTERACTIVE_FREE_FROM_QTY;
  const left = Math.max(0, limit - count);
  const done = left === 0;
  const pct = Math.min(100, Math.round((count / limit) * 100));
  return (
    <div
      className={`rounded-[14px] border px-4 py-3 ${done ? 'border-[#1f9d55] bg-[#e9f7ef]' : 'border-[#5b4fd8]/20 bg-[#f3f1fe]'} ${className}`}
      style={{ fontFamily: "'Fenomen Sans', sans-serif", color: '#001161' }}
    >
      <p className="text-[13px] font-bold leading-snug mb-2">
        {done
          ? '✓ Interaktivní matematika v ceně'
          : `Ještě ${left} ${sesitWord(left)} matematiky a máte interaktivní verzi zdarma`}
      </p>
      <div
        className="h-2 rounded-full bg-white overflow-hidden"
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={limit}
        aria-valuenow={Math.min(count, limit)}
        aria-label="Sešity matematiky do interaktivní verze zdarma"
      >
        <div
          className={`h-full rounded-full transition-[width] duration-300 ${done ? 'bg-[#1f9d55]' : 'bg-[#5b4fd8]'}`}
          style={{ width: `${pct}%` }}
        />
      </div>
      <p className="text-[11px] leading-snug text-[#001161]/65 mt-2">
        {done
          ? 'Škola dostane přístup do aplikace k matematice pro všechny třídy.'
          : `Od ${limit} ks sešitů matematiky dostane škola přístup do aplikace. Máte ${count} ks.`}
      </p>
    </div>
  );
}

/**
 * Video v přehrávači „Jak to vypadá v hodině“. Buď vlastní MP4 z `public/` (`file` v `dir`, vedle něj `.jpg`
 * jako náhled), nebo video z YouTube (`youtube` = ID) — to se pustí v iframu až po kliknutí.
 */
export type VoicedVideo = { file: string; title: string; note: string; len: string; dir?: string; youtube?: string };

/** Namluvená videa z Remotionu (16:9, se zvukem). Soubory: public/matematika-videa/<file>.mp4 + .jpg */
const VOICED_1ST: VoicedVideo[] = [
  { file: 'reseni-nastenka', title: 'Řešení na nástěnce', note: 'Úloha po úloze, řešení odkrýváte po krocích přímo na tabuli.', len: '1:02' },
];
const VOICED_2ND: VoicedVideo[] = [
  { file: 'reseni-nastenka', title: 'Řešení na nástěnce', note: 'Úloha po úloze, řešení odkrýváte po krocích přímo na tabuli.', len: '1:02' },
  { file: 'pocetnik', title: 'Početník', note: 'Procvičování, které přitvrdí, když se daří.', len: '0:39' },
  { file: 'slovni-ulohy', title: 'Slovní úlohy', note: 'Pokaždé nová čísla, nápověda i výsledek.', len: '0:33' },
  { file: 'prijimaci-zkousky', title: 'Přijímací zkoušky', note: 'Testy Cermat s nápovědou a podobnými úlohami.', len: '0:44' },
  { file: 'rysovani2', title: 'Rýsování', note: 'Pravítko, kružítko a zápis konstrukce přesně na tabuli.', len: '0:48' },
  { file: 'souteze', title: 'Soutěže', note: 'Třída soutěží v týmech nebo každý sám, výsledky hned na tabuli.', len: '0:46' },
];

const voicedUrl = (v: VoicedVideo, ext: 'mp4' | 'jpg') =>
  v.youtube && ext === 'jpg'
    ? `https://i.ytimg.com/vi/${v.youtube}/hqdefault.jpg`
    : publicAssetUrl(`${v.dir ?? 'matematika-videa'}/${v.file}.${ext}`);
const FF_SANS = { fontFamily: "'Fenomen Sans', sans-serif" } as const;

/** Sekce pod listováním: jeden přehrávač a vedle seznam namluvených videí; klik v seznamu přepne a pustí video. */
function formatVideoTime(sec: number): string {
  const s = Math.max(0, Math.floor(sec || 0));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

export function openVideoFullscreen(el: HTMLVideoElement | null) {
  if (!el) return;
  const v = el as HTMLVideoElement & { webkitEnterFullscreen?: () => void };
  if (el.requestFullscreen) void el.requestFullscreen().catch(() => v.webkitEnterFullscreen?.());
  else v.webkitEnterFullscreen?.(); // iPhone Safari
}

export function VideoControlBar({
  playing,
  time,
  duration,
  onToggle,
  onSeek,
  onFullscreen,
}: {
  playing: boolean;
  time: number;
  duration: number;
  onToggle: () => void;
  onSeek: (t: number) => void;
  onFullscreen: () => void;
}) {
  const pct = duration > 0 ? Math.min(100, (time / duration) * 100) : 0;
  const btn = 'grid size-9 shrink-0 place-items-center rounded-full text-[#001161] transition-colors hover:bg-[#001161]/8 cursor-pointer';
  return (
    <div className="flex items-center gap-2 border-t border-[#001161]/8 bg-white px-3 py-2" style={FF_SANS}>
      <button type="button" onClick={onToggle} aria-label={playing ? 'Pozastavit' : 'Přehrát'} className={btn}>
        {playing ? <Pause className="h-[18px] w-[18px] fill-current" /> : <Play className="ml-0.5 h-[18px] w-[18px] fill-current" />}
      </button>
      <span className="w-[86px] shrink-0 text-[12.5px] font-semibold tabular-nums text-[#001161]/65">
        {formatVideoTime(time)} / {formatVideoTime(duration)}
      </span>
      <input
        type="range"
        min={0}
        max={duration || 0}
        step={0.1}
        value={Math.min(time, duration || 0)}
        onChange={(e) => onSeek(Number(e.target.value))}
        aria-label="Časová osa videa"
        className="h-1.5 min-w-0 flex-1 cursor-pointer appearance-none rounded-full accent-[#5b4fd8]"
        style={{ background: `linear-gradient(to right, #5b4fd8 ${pct}%, rgba(0,17,97,0.12) ${pct}%)` }}
      />
      <button type="button" onClick={onFullscreen} aria-label="Celá obrazovka" className={btn}>
        <Maximize className="h-[18px] w-[18px]" />
      </button>
    </div>
  );
}

export function MathVoicedVideos({
  secondStage,
  videos: videosProp,
  title = 'Jak to vypadá v aplikaci',
  body = 'Krátká videa se zvukem: co k sešitu dostanete v interaktivní matematice. Ke třídní objednávce od 15 sešitů je v ceně.',
  className = 'mt-16',
  sansTitle = false,
  controls = false,
  skipFiles = [],
}: {
  secondStage: boolean;
  /** Videa, jejichž téma už stránka ukazuje jinde (např. jako funkci nahoře) — neopakovat. */
  skipFiles?: string[];
  /** Vlastní seznam videí (např. fyzika); bez něj videa matematiky podle stupně. */
  videos?: VoicedVideo[];
  title?: string;
  body?: string;
  className?: string;
  /** Nadpis ve Fenomen Sans místo Cooper (pilotáž matematiky). */
  sansTitle?: boolean;
  /** Ovládací lišta pod videem: přehrát/pauza, časová osa, celá obrazovka. */
  controls?: boolean;
}) {
  const videos = (videosProp ?? (secondStage ? VOICED_2ND : VOICED_1ST)).filter((v) => !skipFiles.includes(v.file));
  const [idx, setIdx] = useState(0);
  const [playing, setPlaying] = useState(false);
  const ref = useRef<HTMLVideoElement>(null);
  const current = videos[idx] ?? videos[0];
  const [time, setTime] = useState(0);
  const [duration, setDuration] = useState(0);
  /** YouTube se načte až po kliknutí (iframe s autoplay); do té doby jen náhled. */
  const [ytStarted, setYtStarted] = useState(false);

  const play = () => {
    if (current.youtube) { setYtStarted(true); setPlaying(true); return; }
    const el = ref.current; if (el) void el.play().catch(() => {});
  };
  const toggle = () => { const el = ref.current; if (!el) return; if (el.paused) play(); else el.pause(); };
  const pick = (i: number) => {
    if (i === idx) { if (!videos[i].youtube) toggle(); return; }
    setIdx(i);
    if (videos[i].youtube) { setYtStarted(true); setPlaying(true); return; }
    setYtStarted(false);
    setPlaying(false);
    // nový zdroj se načte po renderu; pustit hned, jak je video připravené
    requestAnimationFrame(() => { const el = ref.current; if (el) void el.play().catch(() => {}); });
  };

  // všechna videa už stránka ukazuje u funkcí — sekce by byla prázdná
  if (!current) return null;

  return (
    <section className={`max-w-[1200px] mx-auto px-4 sm:px-6 ${className}`} aria-label="Videa z aplikace">
      <h2
        className={`${sansTitle ? 'font-bold tracking-[-0.01em]' : "font-['Cooper_Light',serif]"} text-[#001161] text-[30px] md:text-[38px] leading-tight`}
        style={sansTitle ? FF_SANS : undefined}
      >
        {title}
      </h2>
      <p className="mt-2 mb-7 max-w-[640px] text-[15px] leading-relaxed text-[#001161]/60" style={FF_SANS}>
        {body}
      </p>

      <div className={videos.length > 1 ? 'grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1.75fr)_minmax(0,1fr)] lg:items-start' : 'max-w-[860px]'}>
        <div className="relative overflow-hidden rounded-[20px] bg-[#eef0f6]">
          <div className="relative">
          {current.youtube ? (
            ytStarted ? (
              <iframe
                key={current.youtube}
                src={`https://www.youtube.com/embed/${current.youtube}?rel=0&modestbranding=1&autoplay=1`}
                title={current.title}
                className="block aspect-video w-full"
                allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
                allowFullScreen
              />
            ) : (
              <img src={voicedUrl(current, 'jpg')} alt="" className="block aspect-video w-full object-cover" />
            )
          ) : (
          <video
            key={current.file}
            ref={ref}
            src={voicedUrl(current, 'mp4')}
            poster={voicedUrl(current, 'jpg')}
            className="block aspect-video w-full cursor-pointer"
            playsInline
            preload="metadata"
            onClick={toggle}
            onPlay={() => setPlaying(true)}
            onPause={() => setPlaying(false)}
            onEnded={() => { setPlaying(false); if (idx < videos.length - 1) pick(idx + 1); }}
            onLoadedMetadata={(e) => { setDuration(e.currentTarget.duration || 0); setTime(0); }}
            onTimeUpdate={(e) => setTime(e.currentTarget.currentTime)}
          />
          )}
          {!playing && !(current.youtube && ytStarted) && (
            <button
              type="button"
              onClick={play}
              aria-label={`Přehrát video: ${current.title}`}
              className="absolute inset-0 grid place-items-center cursor-pointer"
            >
              <span className="grid size-16 place-items-center rounded-full bg-[#5b4fd8] text-white shadow-[0_8px_24px_rgba(91,79,216,0.45)] transition-transform hover:scale-105 sm:size-20">
                <Play className="ml-1 h-7 w-7 fill-current sm:h-8 sm:w-8" />
              </span>
            </button>
          )}
          </div>
          {controls && !current.youtube && (
            <VideoControlBar
              playing={playing}
              time={time}
              duration={duration}
              onToggle={toggle}
              onSeek={(t) => { const el = ref.current; if (el) { el.currentTime = t; setTime(t); } }}
              onFullscreen={() => openVideoFullscreen(ref.current)}
            />
          )}
        </div>

        {videos.length > 1 && (
          <ol className="flex flex-col gap-1" style={FF_SANS}>
            {videos.map((v, i) => {
              const active = i === idx;
              return (
                <li key={v.youtube ?? v.file}>
                  <button
                    type="button"
                    onClick={() => pick(i)}
                    aria-current={active ? 'true' : undefined}
                    className={`flex w-full items-center gap-3.5 rounded-[14px] p-2 text-left transition-colors cursor-pointer ${active ? 'bg-[#f0eeff]' : 'hover:bg-[#f6f6fb]'}`}
                  >
                    <span className="relative block w-[112px] shrink-0 overflow-hidden rounded-[10px] bg-[#eef0f6]">
                      <img src={voicedUrl(v, 'jpg')} alt="" className="block aspect-video w-full object-cover" loading="lazy" />
                      <span className="absolute bottom-1 right-1 rounded-md bg-[#001161]/75 px-1.5 py-px text-[10.5px] font-semibold text-white tabular-nums">{v.len}</span>
                    </span>
                    <span className="min-w-0">
                      <span className={`flex items-center gap-1.5 text-[14.5px] font-bold ${active ? 'text-[#5b4fd8]' : 'text-[#001161]'}`}>
                        {active && playing && <span className="inline-block size-1.5 rounded-full bg-[#5b4fd8] animate-pulse" aria-hidden="true" />}
                        {v.title}
                      </span>
                      <span className="block text-[12.5px] leading-snug text-[#001161]/55">{v.note}</span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ol>
        )}
      </div>
    </section>
  );
}
