/**
 * „Metodika“ pod obsahem sešitu na stránce produktu: záznamy webinářů, které představují témata
 * nebo řadu sešitu, u matematiky 2. stupně videometodika Františka Cába z YouTube.
 * Nic se nevymýšlí — data jsou ta samá jako ve slideru webinářů na stránce předmětu
 * (DVPP záznamy, plánované webináře) a playlist metodiky matematiky; vzhled = box „Obsah sešitu“.
 */
import React, { useMemo } from 'react';
import { useNavigate } from 'react-router';
import { Play, Radio } from 'lucide-react';
import { useDvppVideos } from '../contexts/DvppVideosContext';
import { useWebinars } from '../contexts/WebinarsContext';
import { webinarMatchesSubject } from './SubjectWebinarsSlider';
import { getYoutubeThumbnail, extractYoutubeId, dvppCardWash } from './DvppVideoCard';
import { MATH_METHODOLOGY_PLAYLIST_VIDEOS, MATH_METHODOLOGY_PLAYLIST_URL } from '../data/mathMethodologyYoutubePlaylist';

const FF = { fontFamily: "'Fenomen Sans', sans-serif" } as const;

const ascii = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const STOP = new Set(['vividbooks', 'metodika', 'matematiky', 'matematika', 'webinar', 'webinare', 'zaznam', 'jejich', 'pro', 'jak', 'aneb', 'pokrocile', 'pokrocila', 'zakladni', 'uvod', 'pracovni', 'sesit', 'rocnik', 'ucebnice', 'fyzika', 'fyziky', 'chemie', 'prirodopis', 'prirodopisu']);
/** Kmeny slov (prvních 5 písmen) — „zlomky“ ~ „zlomků“, „trojúhelník“ ~ „trojúhelníku“. */
function stems(text: string): Set<string> {
  return new Set(
    ascii(text)
      .split(/[^a-z0-9]+/)
      .filter((w) => w.length >= 4 && !STOP.has(w))
      .map((w) => w.slice(0, 5)),
  );
}
const overlap = (a: Set<string>, b: Set<string>) => [...a].filter((x) => b.has(x)).length;

/** Ročníky zmíněné v textu („pro 9. ročník“, „6. třídu“, „6.–9. ročník“ = rozsah). */
function gradesIn(text: string): Set<number> {
  const t = ascii(text);
  const out = new Set<number>();
  for (const m of t.matchAll(/(\d)\.\s*[-–]\s*(\d)\.\s*(rocni|trid)/g)) for (let g = +m[1]; g <= +m[2]; g++) out.add(g);
  for (const m of t.matchAll(/(\d)\.\s*(rocni|trid)/g)) out.add(+m[1]);
  return out;
}
/** Představení řady / novinky — smí se ukázat i bez zmínky ročníku nebo kapitoly. */
const SERIES_INTRO = /predstav|nov[aeyo]?\s+rad|nova rada|nove rady/;

type Row = { key: string; title: string; meta: string; thumb?: string; wash?: string; live?: boolean; open: () => void };

const OTHER_SUBJECTS = [/prvouk/, /matemat/, /chemi/, /fyzik/, /prirodopis/, /dejepis/, /zemepis/, /cesk[yeo]/, /pisank/, /vlastived/, /prirodoved/, /informatik/];

export function WorkbookMethodology({
  subject,
  chapters,
  seriesName,
  grade,
  secondStage,
  general = false,
}: {
  /** Kategorie produktu (Matematika, Fyzika, Přírodopis…). */
  subject: string;
  /** Názvy kapitol z obsahu sešitu. */
  chapters: string[];
  /** Řada sešitu (Krok za krokem, Pro všechny…) — webinář představující řadu má přednost. */
  seriesName?: string;
  /** Ročník sešitu — webinář k jinému ročníku se nenabídne (Vítek 28. 11. 2026). */
  grade?: number | null;
  secondStage: boolean;
  /** Digitální učebnice (bez sešitu): obecná videometodika a nejnovější záznamy předmětu. */
  general?: boolean;
}) {
  const navigate = useNavigate();
  const { videos, topics } = useDvppVideos();
  const { webinars } = useWebinars();
  const base = subject.replace(/\s+\d+\.\s*stupe.*$/i, '').trim();
  const isMath2 = /matemati/i.test(base) && secondStage;
  const chapterStems = useMemo(() => stems(chapters.join(' ')), [chapters]);
  const seriesStems = useMemo(() => stems(seriesName ?? ''), [seriesName]);

  const rows = useMemo<Row[]>(() => {
    const out: Row[] = [];
    /**
     * Výběrově: jen to, co patří k tomuto sešitu. Zmínka jiného ročníku nebo stupně = pryč;
     * stejný ročník, kapitola sešitu, řada nebo představení řady = ano; obecné webináře předmětu ne.
     */
    const relevance = (title: string, body: string): number => {
      const all = `${title} ${body}`;
      const g = gradesIn(all);
      if (grade && g.size > 0 && !g.has(grade)) return -1;
      const a = ascii(all);
      if (secondStage && /1\.\s*stupe/.test(a) && !/2\.\s*stupe/.test(a)) return -1;
      if (!secondStage && /2\.\s*stupe/.test(a) && !/1\.\s*stupe/.test(a)) return -1;
      let sc = 0;
      if (grade && g.has(grade)) sc += 5;
      sc += overlap(stems(title), chapterStems) * 2 + overlap(stems(all), seriesStems) * 3 + overlap(stems(body), chapterStems) * 0.5;
      if (sc === 0 && SERIES_INTRO.test(ascii(title))) sc = 1;
      if (general) {
        // Obecný výběr (digitální učebnice): název jmenuje jiný předmět → nepatří sem (štítky DVPP se překrývají).
        const own = ascii(base);
        const other = OTHER_SUBJECTS.some((re) => re.test(ascii(title)) && !re.test(own));
        return other ? -1 : Math.max(sc, 1);
      }
      return sc;
    };
    // Plánovaný webinář k předmětu (registrace) — nejvýš jeden, ten nejbližší.
    const upcoming = webinars
      .filter((w) => !w.isPast && webinarMatchesSubject(w, subject) && relevance(w.title, `${w.subtitle ?? ''} ${w.description ?? ''}`) > 0)
      .sort((a, b) => new Date(a.year, a.monthNum - 1, a.day).getTime() - new Date(b.year, b.monthNum - 1, b.day).getTime())[0];
    if (upcoming) {
      out.push({
        key: `w-${upcoming.id}`,
        title: upcoming.title,
        meta: `Živý webinář ${upcoming.day}. ${upcoming.monthNum}. ${upcoming.year}`,
        thumb: upcoming.coverImage,
        wash: upcoming.coverImageBgColor || '#CEDCFF',
        live: true,
        open: () => navigate(`/webinar/${upcoming.slug || upcoming.id}`),
      });
    }

    if (isMath2) {
      // Videometodika: úvod k řadě + videa ke kapitolám sešitu.
      const scored = MATH_METHODOLOGY_PLAYLIST_VIDEOS.map((v, i) => ({
        v,
        s: i === 0 ? 0.5 : general ? (i < 4 ? 0.1 : 0) : overlap(stems(v.title.replace(/^.*?:\s*/, '')), chapterStems),
      })).filter((x) => x.s > 0);
      scored.sort((a, b) => b.s - a.s);
      const picked = [scored.find((x) => x.s === 0.5), ...scored.filter((x) => x.s !== 0.5)].filter(Boolean).slice(0, 5);
      for (const { v } of picked as { v: (typeof MATH_METHODOLOGY_PLAYLIST_VIDEOS)[number] }[]) {
        out.push({
          key: `yt-${v.id}`,
          title: v.title.replace(/^Metodika Vividbooks matematiky:\s*/i, ''),
          meta: 'Videometodika · YouTube',
          thumb: v.thumbnail,
          open: () => window.open(v.url, '_blank', 'noopener'),
        });
      }
    }

    // Záznamy webinářů (DVPP) k předmětu — přednost mají ty, které představují řadu nebo kapitoly sešitu.
    // Téma DVPP musí být přesně tento předmět (dřív „přírod…“ spojilo Přírodovědu s Přírodopisem).
    const topicIds = new Set(topics.filter((t) => { const tn = ascii(t.name).trim(); const b = ascii(base); return tn === b || tn.startsWith(`${b} `); }).map((t) => t.id));
    const subjectVideos = videos.filter((v) => v.topicIds.some((id) => topicIds.has(id)));
    const ranked = subjectVideos
      .map((v) => {
        return { v, s: relevance(v.name, String(v.description ?? '').replace(/<[^>]+>/g, ' ')) };
      })
      .filter((x) => x.s > 0)
      .sort((a, b) => b.s - a.s || String(b.v.airedAt ?? '').localeCompare(String(a.v.airedAt ?? '')));
    const seen = new Set<string>();
    const unique = ranked.filter(({ v }) => { const k = ascii(v.name).replace(/\s+/g, ' ').trim(); if (seen.has(k)) return false; seen.add(k); return true; });
    const recordings = unique.slice(0, isMath2 ? 2 : 4);
    for (const { v } of recordings) {
      const yt = extractYoutubeId(v.youtubeUrl);
      out.push({
        key: `d-${v.id}`,
        title: v.name,
        meta: 'Záznam webináře · DVPP zdarma',
        thumb: v.thumbnail || (yt ? getYoutubeThumbnail(yt) : undefined),
        wash: dvppCardWash(v),
        open: () => navigate(`/webinare/zaznam/${v.id}`),
      });
    }
    return out;
  }, [webinars, videos, topics, subject, base, isMath2, chapterStems, seriesStems, grade, secondStage, general, navigate]);

  if (rows.length === 0) return null;

  return (
    <div className="rounded-[24px] bg-[#f8f9fc] p-5 mt-4">
      <p className="font-['Fenomen_Sans',sans-serif] text-[11px] uppercase tracking-[0.15em] text-[#001161]/35 mb-1 font-bold">
        {'Metodika'}
      </p>
      <div>
        {rows.map((r) => (
          <button
            key={r.key}
            type="button"
            onClick={r.open}
            className="group flex w-full items-center gap-3 py-3 border-b border-[#001161]/6 text-left cursor-pointer"
          >
            <span
              className="relative flex-shrink-0 w-[72px] aspect-video rounded-[8px] overflow-hidden"
              style={{ background: r.wash ?? '#e8ecf7' }}
            >
              {r.thumb ? <img src={r.thumb} alt="" loading="lazy" className="absolute inset-0 w-full h-full object-cover" /> : null}
              <span className="absolute inset-0 flex items-center justify-center bg-[#001161]/10 group-hover:bg-[#001161]/25 transition-colors">
                {r.live ? <Radio className="w-4 h-4 text-white drop-shadow" /> : <Play className="w-4 h-4 text-white fill-white drop-shadow" />}
              </span>
            </span>
            <span className="min-w-0 flex-1">
              <span style={FF} className="block text-[14px] font-semibold text-[#001161] leading-snug group-hover:underline">
                {r.title}
              </span>
              <span style={FF} className={`block text-[12px] leading-snug mt-0.5 ${r.live ? 'text-[#E8942A] font-semibold' : 'text-[#001161]/40'}`}>
                {r.meta}
              </span>
            </span>
          </button>
        ))}
      </div>
      {isMath2 ? (
        <a
          href={MATH_METHODOLOGY_PLAYLIST_URL}
          target="_blank"
          rel="noopener noreferrer"
          style={FF}
          className="mt-3 inline-block text-[13px] font-bold text-[#7C3AED] hover:text-[#5B21B6] no-underline"
        >
          {'Celá videometodika na YouTube →'}
        </a>
      ) : (
        <button
          type="button"
          onClick={() => navigate('/webinare')}
          style={FF}
          className="mt-3 text-[13px] font-bold text-[#7C3AED] hover:text-[#5B21B6] cursor-pointer"
        >
          {'Všechny webináře →'}
        </button>
      )}
    </div>
  );
}
