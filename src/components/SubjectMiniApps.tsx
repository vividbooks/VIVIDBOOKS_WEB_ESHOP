import React from 'react';
import { MATH_APPS, FYZIKA_APPS, type ShowcaseApp } from './SubjectAppShowcase';
import { formatTypography } from '../utils/formatTypography';
import { MathVoicedVideos, type VoicedVideo } from './MathInteractiveIncluded';

/** Namluvená videa k předmětu (public/<dir>/<file>.mp4 + .jpg) — ukážou se nad seznamem miniaplikací. */
function videosFor(category: string): VoicedVideo[] | null {
  const c = category.toLowerCase();
  const v = (file: string, title: string, note: string, len: string): VoicedVideo => ({ file, dir: 'videa', title, note, len });
  if (c.includes('přírodopis') || c.includes('prirodopis')) {
    return [v('3d-modely', '3D modely', 'Oko, buňka nebo žralok ze všech stran. Otočíte, přiblížíte a vložíte do vlastních materiálů.', '0:39')];
  }
  if (c.includes('chemi')) {
    return [
      v('nazvoslovnik', 'Názvoslovník', 'Z názvosloví udělá skládačku: žáci skládají vzorce a názvy sloučenin.', '0:33'),
      v('periodicka-tabulka', 'Periodická tabulka', 'Interaktivní tabulka prvků v knihovně chemie, přímo na tabuli.', '0:34'),
    ];
  }
  if (c.includes('zeměpis') || c.includes('zemepis') || c.includes('vlastivěd') || c.includes('vlastived')) {
    return [v('atlas', 'Atlas', 'Mapy ze světa až do Česka, vrstvy dat a úlohy přímo nad mapou.', '0:45')];
  }
  if (c.includes('prvouk') || c.includes('člověk a jeho svět') || c.includes('clovek a jeho svet')) {
    return [v('prvouka', 'Minihry prvouky', 'Poznávačky, ovoce a zelenina, hodiny: krátké hry k lekcím prvouky.', '0:42')];
  }
  if (c.includes('český jazyk') || c.includes('cesky jazyk') || c.includes('čeština') || c.includes('písank') || c.includes('pisank')) {
    return [v('pisanka', 'Písanka online', 'Nové psací písmo Vividbooks Script: ukázka tahu, obtahování s odměnami a hry s písmeny.', '1:05')];
  }
  return null;
}

/**
 * Miniaplikace k předmětu — pod záložkami „Co vše obsahuje naše …“ na stránce sešitu.
 * Výčet podle knihovny aplikace (platform_folders kind='application', stav 28. 11. 2026);
 * matematika a fyzika sdílí seznam se SubjectAppShowcase.
 */
const ICONS = 'https://qypiuvqglsmxdsnyazih.supabase.co/storage/v1/object/public/platform-admin/covers';

const CHEMIE_APPS: ShowcaseApp[] = [
  {
    name: 'Periodická tabulka prvků',
    body: 'Interaktivní tabulka: vlastnosti prvků, jejich skupiny a zajímavosti na jedno klepnutí. Hodí se na tabuli i do tabletu.',
    icon: `${ICONS}/application-icon-new-1781271340713.svg`,
    stage: '2. stupeň',
  },
  {
    name: 'Chemické pokusy',
    body: 'Pokusy, na které ve škole nemáte chemikálie ani laboratoř: postup, průběh a vysvětlení, co se v nich děje.',
    icon: `${ICONS}/application-icon-2f9eb516-edaf-4ea6-887a-94b9b3b7afd8-1787307297254.svg`,
    stage: '2. stupeň',
  },
];

const PRIRODOPIS_APPS: ShowcaseApp[] = [
  {
    name: '3D modely',
    body: 'Modely buněk, orgánů a živočichů, které si žáci otočí a prohlédnou ze všech stran.',
    icon: `${ICONS}/application-icon-new-1781271283728.svg`,
    stage: '2. stupeň',
  },
];

/** Jen skutečné miniaplikace (bez Vividboardu, listů a testů, ty jsou v záložkách nad tím). */
const FYZIKA_MINI = FYZIKA_APPS.filter((a) => !a.iconContain);

function appsFor(category: string): { title: string; apps: ShowcaseApp[] } | null {
  const cat = category.trim();
  // Fyzika: simulace a elektrický obvod jsou funkcí v hlavním přehledu (Vítek 29. 11. 2026) — tady jen zbytek.
  if (cat === 'Fyzika') return { title: 'Další aplikace k fyzice', apps: FYZIKA_MINI.filter((a) => !/simulac|obvod/i.test(a.name)) };
  if (cat === 'Chemie') return { title: 'Miniaplikace k chemii', apps: CHEMIE_APPS };
  if (cat === 'Přírodopis') return { title: 'Miniaplikace k přírodopisu', apps: PRIRODOPIS_APPS };
  if (/^Matematika/.test(cat)) {
    const first = /1\.\s*stupe/.test(cat);
    const apps = MATH_APPS.filter((a) => (first ? a.stage === '1. stupeň' : a.stage !== '1. stupeň'));
    return apps.length ? { title: 'Miniaplikace k matematice', apps } : null;
  }
  return null;
}

const CESTINA_APPS: ShowcaseApp[] = [
  {
    name: 'Písanka online',
    body: 'Psaní písmen a slov na tabletu podle správného tahu, jako v písance.',
    icon: `${ICONS}/application-icon-new-1781271438712.svg`,
    stage: '1. stupeň',
  },
];

/** Všechny miniaplikace po předmětech — pro přehled na stránce Nová aplikace. */
export function subjectAppGroups(): { subject: string; apps: ShowcaseApp[] }[] {
  return [
    { subject: 'Matematika', apps: MATH_APPS },
    { subject: 'Fyzika', apps: FYZIKA_MINI },
    { subject: 'Chemie', apps: CHEMIE_APPS },
    { subject: 'P\u0159\u00edrodopis', apps: PRIRODOPIS_APPS },
    { subject: '\u010cesk\u00fd jazyk', apps: CESTINA_APPS },
  ];
}

export function SubjectMiniApps({ category, embedded = false, skipVideoFiles = [] }: { category: string | undefined; /** Jako blok uvnitř prezentace (vlastní karta, bez okrajů stránky). */ embedded?: boolean; /** Videa, jejichž téma stránka už ukazuje jinde (např. funkce „3D modely“) — neopakovat. */ skipVideoFiles?: string[] }) {
  // Miniaplikace, jejichž téma už stránka ukazuje jinde, se nezopakují ani jako karta.
  const SKIP_APP: Record<string, RegExp> = { '3d-modely': /3d model/i, nazvoslovnik: /názvoslov/i, 'periodicka-tabulka': /periodick/i, 'chemicke-pokusy': /pokus/i };
  const skipApp = (name: string) => skipVideoFiles.some((f) => SKIP_APP[f]?.test(name));
  const foundAll = appsFor(String(category || ''));
  const found = foundAll ? { ...foundAll, apps: foundAll.apps.filter((a) => !skipApp(a.name)) } : foundAll;
  const subjectVideosAll = videosFor(String(category || ''))?.filter((v) => !skipVideoFiles.includes(v.file)) ?? null;
  const subjectVideos = subjectVideosAll && subjectVideosAll.length > 0 ? subjectVideosAll : null;
  if ((!found || found.apps.length === 0) && !subjectVideos) return null;
  const data = found && found.apps.length > 0 ? found : { title: 'Jak to vypadá v aplikaci', apps: [] as ShowcaseApp[] };
  return (
    <section
      className={embedded ? 'mt-6 rounded-[32px] bg-[#f8f9fc] p-5 sm:p-8 lg:mt-12' : 'bg-[#fafbfe] px-6 pb-14 pt-4 md:px-12'}
      aria-label={data.title}
    >
      <div className={embedded ? '' : 'mx-auto max-w-[1200px]'}>
        <h3
          className="text-[24px] leading-tight text-[#001161] md:text-[30px]"
          style={{ fontFamily: "'Cooper Light', serif" }}
        >
          {data.title}
        </h3>
        <p className="mb-6 mt-1.5 max-w-[640px] font-['Fenomen_Sans',sans-serif] text-[15px] leading-relaxed text-[#001161]/60">
          {'Součást digitálního přístupu: otevřete je přímo z knihovny a pustíte na tabuli.'}
        </p>
        {(() => {
          const videos = subjectVideos;
          return videos ? (
            <MathVoicedVideos
              secondStage
              videos={videos}
              title=""
              body=""
              className="mb-6 !px-0"
              controls
            />
          ) : null;
        })()}
        {data.apps.length > 0 && <ul className={`grid gap-3 sm:grid-cols-2 ${data.apps.length >= 3 ? 'lg:grid-cols-3' : ''}`}>
          {data.apps.map((app) => (
            <li key={app.name} className="flex gap-4 rounded-[20px] bg-white p-4 ring-1 ring-[#001161]/6">
              <img
                src={app.icon}
                alt=""
                loading="lazy"
                className={`h-14 w-14 shrink-0 rounded-[14px] shadow-sm ${app.iconContain ? 'bg-white object-contain p-2.5' : 'object-cover'}`}
              />
              <div className="min-w-0" style={{ fontFamily: "'Fenomen Sans', sans-serif" }}>
                <p className="flex flex-wrap items-baseline gap-x-2">
                  <span className="text-[16px] font-bold text-[#001161]">{app.name}</span>
                  <span className="text-[12px] font-bold text-[#001161]/40">{app.stage}</span>
                </p>
                <p className="mt-1 text-[13px] leading-snug text-[#001161]/62">{formatTypography(app.body)}</p>
              </div>
            </li>
          ))}
        </ul>}
      </div>
    </section>
  );
}
