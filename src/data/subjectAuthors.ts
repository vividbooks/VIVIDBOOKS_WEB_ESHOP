import imgFrantisekCab from '../assets/team/frantisek-cab.png';
import imgVitekSkop from '../assets/team/vitek-skop.png';
import imgMartinaKullova from '../assets/team/martina-kullova.webp';
import imgJitkaKrbcova from '../assets/team/jitka-krbcova.webp';
import imgEvaSrailova from '../assets/team/eva-srailova.webp';
import imgKaterinaMachovaOndrejova from '../assets/team/katerina-machova-ondrejova.jpg';
import imgKarelVojir from '../assets/team/karel-vojir.jpg';
import imgAdamNejedly from '../assets/team/adam-nejedly.jpg';
import imgNadaVondrova from '../assets/team/nada-vondrova.jpg';
import imgAlexandrStropek from '../assets/team/alexandr-stropek.webp';
import imgLukasKyjanek from '../assets/team/lukas-kyjanek.jpg';

/** Autor učebnic s fotkou pro kartu „AUTOR / AUTORKA“ na stránce předmětu a v detailu sešitu. */
export type SubjectAuthor = {
  id: string;
  name: string;
  /** Rozhoduje o štítku AUTOR / AUTORKA. */
  female: boolean;
  /** Bez fotky se v kroužku ukážou iniciály. */
  photo?: string;
  /** Přiblížení a posun ve kruhovém výřezu (jako na stránce Kontakt). */
  cropScale?: number;
  objectPositionY?: string;
  nudgeY?: string;
  /** Podle tohoto textu se autor pozná v poli „autori“ u produktu. */
  match: string;
};

const A = {
  cab: { id: 'cab', name: 'František Cáb', female: false, photo: imgFrantisekCab, cropScale: 1.4, objectPositionY: '34%', nudgeY: '8px', match: 'Cáb' },
  skop: { id: 'skop', name: 'Vítek Škop', female: false, photo: imgVitekSkop, cropScale: 2, objectPositionY: '36%', nudgeY: '6px', match: 'Škop' },
  kullova: { id: 'kullova', name: 'Martina Kullová', female: true, photo: imgMartinaKullova, match: 'Kullov' },
  vondrova: { id: 'vondrova', name: 'Naďa Vondrová', female: true, photo: imgNadaVondrova, cropScale: 2.4, objectPositionY: '30%', nudgeY: '9px', match: 'Vondrov' },
  havlickova: { id: 'havlickova', name: 'Radka Havlíčková', female: true, match: 'Havlíčkov' },
  krbcova: { id: 'krbcova', name: 'Jitka Krbcová', female: true, photo: imgJitkaKrbcova, match: 'Krbcov' },
  srailova: { id: 'srailova', name: 'Eva Šrailová', female: true, photo: imgEvaSrailova, cropScale: 1.08, match: 'Šrailov' },
  machova: { id: 'machova', name: 'Kateřina Machová Ondřejová', female: true, photo: imgKaterinaMachovaOndrejova, match: 'Ondřejov' },
  rosova: { id: 'rosova', name: 'Anna Rosová', female: true, match: 'Rosov' },
  vojir: { id: 'vojir', name: 'Karel Vojíř', female: false, photo: imgKarelVojir, match: 'Vojíř' },
  nejedly: { id: 'nejedly', name: 'Adam Nejedlý', female: false, photo: imgAdamNejedly, match: 'Nejedl' },
  cermak: { id: 'cermak', name: 'Adam Čermák', female: false, match: 'Čermák' },
  kyjanek: { id: 'kyjanek', name: 'Lukáš Kyjánek', female: false, photo: imgLukasKyjanek, match: 'Kyjánek' },
  bodlakova: { id: 'bodlakova', name: 'Alexandra Bodláková', female: true, match: 'Bodlákov' },
  mekota: { id: 'mekota', name: 'Tomáš Měkota', female: false, match: 'Měkota' },
  haspl: { id: 'haspl', name: 'Filip Hašpl', female: false, match: 'Hašpl' },
  stropek: { id: 'stropek', name: 'Alexandr Stropek', female: false, photo: imgAlexandrStropek, match: 'Stropek' },
} satisfies Record<string, SubjectAuthor>;

/**
 * Autoři, které ukazujeme u předmětu (kartička s fotkou). U přírodopisu jen Karel Vojíř,
 * ostatní jako výpis „Spoluautoři“ vedle něj (Vítek 5. 12. 2026).
 */
const BY_SUBJECT: Record<string, SubjectAuthor[]> = {
  'matematika 2. stupeň': [A.cab],
  'matematika 1. stupeň': [A.vondrova, A.havlickova],
  fyzika: [A.cab],
  chemie: [A.kullova, A.cab],
  'přírodopis': [A.vojir],
  prvouka: [A.krbcova, A.srailova],
  'český jazyk': [A.machova, A.rosova],
  dějepis: [A.cermak],
  zeměpis: [A.mekota, A.cermak],
  vlastivěda: [A.haspl, A.vojir],
  přírodověda: [A.haspl, A.vojir],
  'člověk a jeho svět': [A.haspl, A.vojir],
  informatika: [A.stropek],
};

/** Spoluautoři vypsaní jménem za kartičkami autorů (pořadí jako v poli „autori“ v katalogu). */
const COAUTHORS: Record<string, string[]> = {
  'přírodopis': ['Anežka Blahnová', 'Kateřina Chlumová', 'Adam Nejedlý', 'Simona Nováková'],
};

const ALL: SubjectAuthor[] = Object.values(A);

const norm = (s: string | undefined | null) => String(s || '').trim().toLowerCase();

export function authorsForSubject(subject: string | undefined | null): SubjectAuthor[] {
  return BY_SUBJECT[norm(subject)] ?? [];
}

const baseSubject = (s: string | undefined | null) => norm(s).replace(/\s+\d+\.\s*stupe.*$/, '').trim();

/** Spoluautoři předmětu; u produktu jen ti, které jmenuje jeho pole „autori“. */
export function coauthorsFor(subject: string | undefined | null, autori?: string | null): string[] {
  const list = COAUTHORS[norm(subject)] ?? COAUTHORS[baseSubject(subject)] ?? [];
  return autori === undefined ? list : list.filter((n) => String(autori || '').includes(n));
}

/**
 * Autoři pro detail produktu: všichni ze seznamu výše, které text pole „autori“ jmenuje,
 * v pořadí podle textu. Spoluautoři mimo seznam (např. zbytek týmu přírodopisu) kartu nedostanou
 * a zůstávají jen ve výpisu „Autoři“ v parametrech sešitu.
 */
export function authorsForProduct(autori: string | undefined | null, category?: string | undefined | null): SubjectAuthor[] {
  const text = String(autori || '');
  if (!text.trim()) return [];
  const co = coauthorsFor(category);
  return ALL.filter((a) => text.includes(a.match) && !co.includes(a.name)).sort((a, b) => text.indexOf(a.match) - text.indexOf(b.match));
}

/** Autor s částí předmětu, kterou napsal (spojená stránka Člověk a jeho svět). */
export type SubjectAuthorWithPart = SubjectAuthor & { part?: string };

/**
 * Člověk a jeho svět spojuje Prvouku (1.–3. ročník) a Vlastivědu s Přírodovědou (4. ročník) s jinými autory
 * (Vítek 3. 12. 2026): u každého autora je vidět, kterou část napsal. Filtr řady (`?typ=`) nechá jen autory té části.
 */
export function authorsForSubjectPage(
  subject: string | undefined | null,
  cloveGroup: boolean,
  typ?: string | null,
): SubjectAuthorWithPart[] {
  if (!cloveGroup) return authorsForSubject(subject);
  const prvouka = BY_SUBJECT.prvouka.map((a) => ({ ...a, part: 'Prvouka' }));
  const ctvrta = BY_SUBJECT['vlastivěda'].map((a) => ({ ...a, part: 'Vlastivěda a přírodověda' }));
  if (typ === 'prvouka') return prvouka;
  if (typ === 'clovek-4') return ctvrta;
  return [...prvouka, ...ctvrta];
}
