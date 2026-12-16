/**
 * DVPPTV — kurátorské seriály a kanály nad katalogem DVPP zdarma (docs/dvpptv/STRATEGIE.md).
 *
 * Čistá logika bez Reactu: seriál = pojmenovaná řada záznamů podle slugů z KV katalogu.
 * Dokud v adminu (`/marketing/dvpp` → Řady) nejsou řady založené, web bere tyto výchozí.
 * Jakmile admin řady má (`catalog.series`), mají přednost.
 *
 * Pravidlo obsahu: hook je vždy o předmětu a dětech, Vividbooks je odpověď, ne téma.
 * Produktová představení („Matematika pro 9. ročník“) proto do seriálů nedáváme,
 * zůstávají v řádku „Vividbooks v praxi“.
 */
import type { DvppCatalog, DvppCatalogVideo } from '../../utils/dvppApi';

export type TvChannelKey =
  | 'matematika' | 'cestina' | 'fyzika' | 'chemie' | 'prirodopis' | 'prvni-stupen'
  | 'trida' | 'ai' | 'reditelna' | 'povinna-skoleni' | 'aplikace';

export type TvSeriesDef = {
  id: string;
  channel: TvChannelKey;
  title: string;
  /** Jedna věta přes užitek pro učitele (ne o produktu). */
  pitch: string;
  host: string;
  /** Slugy záznamů v pořadí dílů. Neexistující slug se tiše přeskočí. */
  slugs: string[];
  /** Barva karty seriálu. */
  color: string;
};

/** Plánovaný díl, který ještě není natočený (Český jazyk, BOZP…). Ukazuje se jako „Připravujeme“. */
export type TvUpcoming = { title: string; note: string };

export type TvChannel = {
  key: TvChannelKey;
  title: string;
  emoji: string;
  color: string;
  upcoming?: TvUpcoming[];
};

export const TV_CHANNELS: TvChannel[] = [
  { key: 'matematika', title: 'Matematika', emoji: '➗', color: '#CEDCFF' },
  {
    key: 'cestina', title: 'Český jazyk', emoji: '✍️', color: '#FFE4E6',
    upcoming: [
      { title: 'Jak naučit děti číst s porozuměním', note: 'čtenářská gramotnost, 1.–5. ročník' },
      { title: 'Sloh, který děti baví psát', note: '2. stupeň' },
      { title: 'Pravopis bez drilu', note: 'hry a aktivity do hodiny' },
      { title: 'Nové psací písmo v praxi', note: 'písanky, leváci, velká tiskací' },
    ],
  },
  { key: 'fyzika', title: 'Fyzika', emoji: '⚡', color: '#F8F3E2' },
  { key: 'chemie', title: 'Chemie', emoji: '🧪', color: '#FFEC99' },
  { key: 'prirodopis', title: 'Přírodopis', emoji: '🌿', color: '#98FFDE' },
  { key: 'prvni-stupen', title: '1. stupeň', emoji: '🎒', color: '#5386FF' },
  { key: 'trida', title: 'Třída a metody', emoji: '🧭', color: '#FFE7C2' },
  { key: 'ai', title: 'AI a interaktivní výuka', emoji: '🤖', color: '#EFE3FF' },
  { key: 'reditelna', title: 'Ředitelna', emoji: '🏫', color: '#D8F3E6' },
  {
    key: 'povinna-skoleni', title: 'Povinná školení', emoji: '🦺', color: '#FFD6C7',
    upcoming: [
      { title: 'BOZP pro pedagogické pracovníky', note: 'vstupní i periodické, test a záznam o školení' },
      { title: 'Požární ochrana', note: 'periodické školení zaměstnanců' },
      { title: 'GDPR ve škole', note: 'co smí učitel s fotkou, známkou a e-mailem' },
      { title: 'První pomoc na školním výletě', note: 'praktické minimum' },
    ],
  },
  { key: 'aplikace', title: 'Aplikace do hodiny', emoji: '🧩', color: '#DCEBFF' },
];

export const TV_SERIES: TvSeriesDef[] = [
  {
    id: 'mat-jak-na-to', channel: 'matematika', color: '#CEDCFF', host: 'František Cáb',
    title: 'Matematika: jak na to', pitch: 'Zlomky, výrazy, úměrnost, procenta. Každé téma tak, aby ho pochopil i ten, kdo matiku „neumí“.',
    slugs: [
      'jak-rozmluvit-zaky-v-matematice', 'jak-na-zlomky-a-desetinna-cisla', 'jak-na-algebraicke-vyrazy',
      'jak-na-ulohy-s-umernosti', 'jak-na-praci-s-jednotkami', 'jak-na-procenta-ve-vividbooks-matematice',
      'jak-na-nova-temata-podle-noveho-rvp', 'jak-nadchnout-zaky-pro-matematiku-na-2-stupni',
    ],
  },
  {
    id: 'slovni-ulohy', channel: 'matematika', color: '#B8CBFF', host: 'prof. Naďa Vondrová',
    title: 'Slovní úlohy s prof. Vondrovou', pitch: 'Proč v nich děti chybují a jak jim pomoct. Didaktika z Pedagogické fakulty UK přímo do hodiny.',
    slugs: [
      'jak-na-slovni-ulohy', 'jak-na-slovni-ulohy-2-stupen', 'jak-nadchnout-zaky-pro-matematiku-na-1-stupni',
      'webinar-nove-rvp-a-matematika-jak-ucebnice-vividbooks-pomohou-ucitelum-s-revidovanymi-rvp',
    ],
  },
  {
    id: 'fyzika-ktera-bavi', channel: 'fyzika', color: '#F8F3E2', host: 'František Cáb',
    title: 'Fyzika, která baví', pitch: 'Jak žáky rozmluvit, nechat je bádat a nebát se chyb. Pokusy, simulace, obvody.',
    slugs: [
      'jak-rozmluvi-zaky-ve-fyzice', 'jak-nadchnout-zaky-pro-fyziku', 'jak-na-hmotu-a-fyzikalni-veliciny',
      'jak-na-elektricky-obvod---nova-aplikace-zdarma', 'novy-nastroj-na-fyzikalni-simulace', 'vyucovaci-hodina-fyziky',
    ],
  },
  {
    id: 'chemie-bez-strachu', channel: 'chemie', color: '#FFEC99', host: 'Martina Kullová',
    title: 'Chemie bez strachu', pitch: 'Jak z „nejobávanějšího předmětu“ udělat hodinu, na kterou se děti těší.',
    slugs: ['jak-rozmluvit-zaky-v-chemii', 'jak-nadchnout-zaky-pro-chemii', 'nove-rvp-a-chemie', 'vyucovaci-hodina-chemie'],
  },
  {
    id: 'prirodopis-nazivo', channel: 'prirodopis', color: '#98FFDE', host: 'Karel Vojíř',
    title: 'Přírodopis naživo', pitch: 'Aktivní výuka místo diktování zápisů. 3D modely, bádání, nové RVP.',
    slugs: [
      'jak-vytvorit-aktivni-vyuku-v-prirodopise', 'jak-na-aktivizaci-zaku-v-prirodopise',
      'nove-rvp-a-prirodopis-jak-ucebnice-vividbooks-pomohou-ucitelum-s-revidovanymi-rvp-pro-zv', 'vyucovaci-hodina-prirodopisu',
    ],
  },
  {
    id: 'badame-na-prvnim', channel: 'prvni-stupen', color: '#5386FF', host: 'učitelky 1. stupně',
    title: 'Bádáme na 1. stupni', pitch: 'Prvouka a matematika, při kterých děti zkoumají, ptají se a samy přicházejí na odpovědi.',
    slugs: [
      'badame-na-prvnim-stupni', 'jak-nadchnout-zaky-pro-prvouku', 'jak-propojit-moderni-metody-s-tradicni-prvoukou',
      'jak-nadchnout-zaky-pro-matematiku-na-1-stupni', 'nove-psaci-pismo-pro-21-stoleti',
    ],
  },
  {
    id: 'trida-a-metody', channel: 'trida', color: '#FFE7C2', host: 'Dan Brodníček a hosté',
    title: 'Třída, vztahy a metody', pitch: 'Skupinová práce, projekty, improvizace, simulační hry. Metody, které fungují v každém předmětu.',
    slugs: [
      'jak-na-skupinovou-praci-ve-vyuce', 'webinar-jak-na-projektovou-vyuku', 'metody-a-nastroje-ktere-pomahaji-ucitelum-strukturovat-hodinu',
      'radek-skarka-jak-improvizace-obohati-vasi-vyuku', 'jak-na-simulacni-hry-ve-vyuce', 'jak-na-vztahy-ve-tride',
      'webinar-posledni-vyucovaci-hodina-s-unikovou-hrou',
    ],
  },
  {
    id: 'ai-ve-skole', channel: 'ai', color: '#EFE3FF', host: 'Vítek Škop a hosté',
    title: 'AI ve škole prakticky', pitch: 'Co umělá inteligence opravdu ušetří: přípravy, testy, slovní hodnocení. Bez strašení i bez hype.',
    slugs: [
      'ai-v-praxi-pro-pedagogy', 'prakticke-tipy-pro-umelou-inteligenci-ve-vyuce', 'jak-se-stat-superucitelem-diky-ai',
      'umela-inteligence-na-zakladnich-skolach', 'miniwebinar-umela-inteligence',
    ],
  },
  {
    id: 'interaktivni-vyuka', channel: 'ai', color: '#DCEBFF', host: 'Vítek Škop',
    title: 'Interaktivní výuka za 10 minut přípravy', pitch: 'Hlasování, kvízy, soutěže týmů. Jak zapojit celou třídu, i když nemají mobily.',
    slugs: [
      'jednoducha-tvorba-zabavne-vyuky-s-vividboardem', 'jak-na-tvorbu-interaktivnich-materialu',
      'tvorba-interaktivnich-ucebnich-materialu-pro-zacatecniky', 'miniwebinar-novy-vividboard', 'webinar-stredobod-interaktivni-vyuky',
    ],
  },
  {
    id: 'reditelna', channel: 'reditelna', color: '#D8F3E6', host: 'ředitelé a ředitelky',
    title: 'Ředitelna', pitch: 'ŠVP, který lidé ve škole opravdu používají, vedení sborovny, komunikace s rodiči.',
    slugs: [
      'jak-tvorit-svp-tak-aby-byl-uzitecny-pro-kazdeho-ve-skole-z-pohledu-reditele',
      'jak-tvorit-svp-tak-aby-byl-uzitecny-pro-kazdeho-ve-skole-z-pohledu-ucitele',
      'petra-bakajsova---vedeni-skoly', 'petr-sobra---psychologie-a-koucovani', 'petr-hopfinger---jak-na-rodicovsky-handbook',
    ],
  },
  {
    id: 'aplikace-do-hodiny', channel: 'aplikace', color: '#DCEBFF', host: 'František Cáb',
    title: 'Aplikace do hodiny', pitch: 'Rýsování, elektrické obvody, simulace, adaptivní procvičování, přijímačky. Nástroje, které pustíte zítra.',
    slugs: [
      'novy-nastroj-na-rysovani-zdarma', 'jak-na-elektricky-obvod---nova-aplikace-zdarma', 'novy-nastroj-na-fyzikalni-simulace',
      'miniwebinar-adaptivni-procvicovani', 'predstaveni-aplikace-prijimaci-zkousky',
    ],
  },
];

/** Hodiny DVPP na díl, když záznam nemá vyplněnou délku (webináře mají 60–90 min). */
export const DEFAULT_HOURS_PER_EPISODE = 1;

export type TvSeries = TvSeriesDef & { episodes: DvppCatalogVideo[]; hours: number };

/** Všechny záznamy z katalogu bez duplicit (stejný záznam bývá ve více řádcích). */
export function allCatalogVideos(catalog: Pick<DvppCatalog, 'rows'>): DvppCatalogVideo[] {
  const seen = new Map<string, DvppCatalogVideo>();
  for (const row of catalog.rows) for (const v of row.videos) if (!seen.has(v.slug || v.id)) seen.set(v.slug || v.id, v);
  return [...seen.values()];
}

export function hoursOf(videos: DvppCatalogVideo[]): number {
  const minutes = videos.reduce((s, v) => s + (v.durationMinutes || DEFAULT_HOURS_PER_EPISODE * 60), 0);
  return Math.max(1, Math.round(minutes / 60));
}

/**
 * Seriály s dohledanými díly. Řady z adminu (`catalog.series`) mají přednost;
 * výchozí seriály se doplní jen pro kanály, které admin řada nepokrývá.
 * Seriál s méně než dvěma nalezenými díly se nezobrazí.
 */
export function resolveTvSeries(catalog: Pick<DvppCatalog, 'rows' | 'series'>): TvSeries[] {
  const videos = allCatalogVideos(catalog);
  const bySlug = new Map(videos.map((v) => [v.slug, v] as const));
  const byId = new Map(videos.map((v) => [v.id, v] as const));
  const out: TvSeries[] = [];

  for (const s of catalog.series || []) {
    const episodes = s.videoIds.map((id) => byId.get(id) || bySlug.get(id)).filter((v): v is DvppCatalogVideo => !!v);
    if (episodes.length < 2) continue;
    out.push({
      id: s.id, channel: channelForSubjects(s.subjects), title: s.title, pitch: s.description, host: episodes[0].lecturer || 'Vividbooks',
      slugs: episodes.map((e) => e.slug), color: '#CEDCFF', episodes, hours: s.hours || hoursOf(episodes),
    });
  }
  const adminChannels = new Set(out.map((s) => s.channel));
  for (const def of TV_SERIES) {
    if (adminChannels.has(def.channel)) continue;
    const episodes = def.slugs.map((slug) => bySlug.get(slug)).filter((v): v is DvppCatalogVideo => !!v);
    if (episodes.length < 2) continue;
    out.push({ ...def, episodes, hours: hoursOf(episodes) });
  }
  return out;
}

export function channelForSubjects(subjects: string[] | undefined): TvChannelKey {
  const hay = (subjects || []).join(' ').toLowerCase();
  if (/mat/.test(hay)) return 'matematika';
  if (/česk|cesk|jazyk/.test(hay)) return 'cestina';
  if (/fyz/.test(hay)) return 'fyzika';
  if (/chem/.test(hay)) return 'chemie';
  if (/přír|prir/.test(hay)) return 'prirodopis';
  if (/prvou|1\. st/.test(hay)) return 'prvni-stupen';
  if (/ai|umělá|umela|vividboard/.test(hay)) return 'ai';
  if (/vedení|vedeni|švp|svp/.test(hay)) return 'reditelna';
  return 'trida';
}

/**
 * Milník sborovny pro komunikaci na webu. Musí odpovídat serveru (`dvpp/milestones.ts`):
 * do 10 pedagogů 4, 11–25 → 8, 26–50 → 12, nad 50 → 16 potvrzených kolegů.
 */
export function staffroomTargetFor(teachers: number): number {
  if (teachers <= 10) return 4;
  if (teachers <= 25) return 8;
  if (teachers <= 50) return 12;
  return 16;
}

/** dvpptv.cz servíruje DVPPTV landing na kořeni (stejně jako dvppzdarma.cz servíruje DVPP zdarma). */
export function isDvppTvHost(hostname?: string): boolean {
  const h = (hostname ?? (typeof window !== 'undefined' ? window.location.hostname : '')).replace(/^www\./, '').toLowerCase();
  return h === 'dvpptv.cz';
}
