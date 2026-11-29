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
  kyjanek: { id: 'kyjanek', name: 'Lukáš Kyjánek', female: false, match: 'Kyjánek' },
  haspl: { id: 'haspl', name: 'Filip Hašpl', female: false, match: 'Hašpl' },
  stropek: { id: 'stropek', name: 'Alexandr Stropek', female: false, photo: imgAlexandrStropek, match: 'Stropek' },
} satisfies Record<string, SubjectAuthor>;

/**
 * Autoři, které ukazujeme u předmětu. U přírodopisu záměrně jen Karel Vojíř a Adam Nejedlý
 * (ostatní spoluautoři zůstávají jen v textovém výpisu „Autoři“ v parametrech sešitu).
 */
const BY_SUBJECT: Record<string, SubjectAuthor[]> = {
  'matematika 2. stupeň': [A.cab],
  'matematika 1. stupeň': [A.vondrova, A.havlickova],
  fyzika: [A.cab],
  chemie: [A.kullova, A.cab],
  'přírodopis': [A.vojir, A.nejedly],
  prvouka: [A.krbcova, A.srailova],
  'český jazyk': [A.machova, A.rosova],
  dějepis: [A.cermak],
  zeměpis: [A.kyjanek],
  vlastivěda: [A.haspl],
  přírodověda: [A.haspl],
  'člověk a jeho svět': [A.haspl],
  informatika: [A.stropek],
};

const ALL: SubjectAuthor[] = Object.values(A);

const norm = (s: string | undefined | null) => String(s || '').trim().toLowerCase();

export function authorsForSubject(subject: string | undefined | null): SubjectAuthor[] {
  return BY_SUBJECT[norm(subject)] ?? [];
}

/**
 * Autoři pro detail produktu: z pole „autori“ jen ti, které u předmětu ukazujeme
 * (a Vítek, který spoluautorsky podepisuje jednu písanku). Pořadí drží text produktu.
 */
export function authorsForProduct(autori: string | undefined | null, category: string | undefined | null): SubjectAuthor[] {
  const text = String(autori || '');
  if (!text.trim()) return [];
  const allowed = new Set([...authorsForSubject(category), A.skop].map((a) => a.id));
  const restrictToSubject = authorsForSubject(category).length > 0;
  return ALL.filter((a) => text.includes(a.match) && (!restrictToSubject || allowed.has(a.id)))
    .sort((a, b) => text.indexOf(a.match) - text.indexOf(b.match));
}
