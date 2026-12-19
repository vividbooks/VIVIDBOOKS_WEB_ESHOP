import React from 'react';
import { useLocation } from 'react-router';
import { productDetailPath, subjectToSlug } from '../utils/slugify';
import { newSubjectPath } from '../config/testHomepage';
import { useProducts } from '../contexts/ProductsContext';
import { CLOVEK_A_JEHO_SVET, catalogGroupMembers } from '../utils/catalogGroups';
import { subjectAnimationFor } from './SubjectAnimations';
import { TabletMockup } from './DeviceMockups';

/**
 * Homepage (zatím jen testovací kopie, TEST_HOMEPAGE_PATH): místo pásu sešitů předmětu tři velké karty řad.
 * Obálky bere z reálných produktů dané řady — na testovací verzi včetně neveřejných (`unpublished`).
 * Řada bez obálek se nezobrazí, pokud nemá `placeholder` (pak místo obálek modré sešity s názvem řady).
 */

type Cover = { name: string; image: string; product?: any };

type SeriesDef = {
  key: string;
  title: string;
  label: string;
  description: string;
  /** Hodnota `?typ=` na stránce předmětu (SERIES_TYP_PARAMS v SubjectPage); bez ní vede karta na celý předmět. */
  typ?: string;
  /** Hodnota `?rocnik=` na stránce předmětu (karty po ročnících na 1. stupni). */
  rocnik?: string;
  /** Z katalogu: obálky dílů jedné řady (1. díl vpředu) místo různých ročníků. */
  coverParts?: boolean;
  /** Pozadí karty (zatím jednotná světlá šedá webu; lze dát každé řadě jinou). */
  bg: string;
  /** Řada zatím není v katalogu — ukázat zástupné obálky místo skrytí karty. */
  placeholder?: boolean;
  /** Text na zástupné obálce (výchozí `title`). */
  placeholderText?: string;
  /** Vlastní proklik (např. do knihovny aplikace, když web obsah nemá). */
  href?: string;
  /** Ve spojeném řádku (APP_ONLY_GROUPS): předmět, jehož nadpis stojí nad kartou. Web pro něj nemá stránku
   * předmětu, takže karta vede na detail prvního sešitu řady (bez sešitu na `href`). */
  subject?: string;
  match?: (lowerName: string) => boolean;
  /** Karta digitální učebnice — obrázek online produktu předmětu (prop `digitalProduct`). */
  digital?: boolean;
  /** Z katalogu: obálky kterých ročníků dát přes sebe (pořadí v seznamu ročníků řady; první je vpředu), aby karty nebyly stejné. */
  coverGrades?: number[];
  /** Celý název řady, když karta ukazuje jen ročník (nadpis bloku na stránce předmětu, „Více o řadě …“). */
  fullTitle?: string;
  /** Text rozklikávacího „Více o řadě …“ na stránce předmětu; bez něj zástupný [TEXT] (texty nevymýšlet). */
  about?: string;
  /** Není to jiný formát téhož sešitu (atlasy): nenabízet ve formátech na detailu sešitu. */
  notFormat?: boolean;
  /** Bez karty na homepage; na stránce předmětu má kartu ve filtru úplně poslední (až za digitálem) a vlastní blok sešitů. */
  noCard?: boolean;
};

const MATH_SERIES: SeriesDef[] = [
  {
    key: 'krok',
    title: 'Krok za krokem',
    label: 'Pracovní sešity',
    description: 'Žáci objevují matematické jevy',
    typ: 'krok',
    bg: '#f8f9fc',
    coverGrades: [0, 2, 3],
    match: (n) => n.includes('krok za krokem'),
    // Skill vividbooks + popisek řady na živé stránce předmětu.
    about: 'Pro učitele, kteří nechají žáky samostatně objevovat. Vede žáky k vlastnímu objevování a procvičení učiva, v sešitě je víc volného místa na řešení.',
  },
  {
    // Vítek 11. 12. 2026: sešit Přijímací zkoušky jako vlastní kategorie, ne v „Další tituly“.
    // Musí stát před „Pro všechny“, jinak by ho pohltila, kdyby název obsahoval „pro všechny“.
    key: 'prijimacky',
    title: 'Přijímací zkoušky',
    label: 'Pracovní sešit',
    description: 'Příprava na jednotné přijímací zkoušky',
    typ: 'prijimacky',
    bg: '#f8f9fc',
    noCard: true,
    notFormat: true,
    match: (n) => n.includes('přijímací'),
    // Text z popisu produktu na e-shopu (nic se nevymýšlí).
    about: 'Příprava na jednotné přijímací zkoušky z matematiky na střední školy podle revidovaných zkoušek. Včetně interaktivní aplikace.',
  },
  {
    key: 'pro-vsechny',
    title: 'Pro všechny',
    label: 'Pracovní sešity',
    description: 'Spousta úloh v různých úrovních',
    typ: 'pro-vsechny',
    bg: '#f8f9fc',
    coverGrades: [0, 1, 3],
    match: (n) => n.includes('pro všechny'),
    about: 'Hodně procvičování a diferenciace: úlohy ve 3 úrovních obtížnosti (zelená, oranžová, červená) a rozsáhlá online aplikace s tisíci úlohami. Díky pestrým úlohám různé obtížnosti vede k důkladnému pochopení. Obě řady lze kombinovat.',
  },
  {
    key: 'moje-matematika',
    title: 'Učebnice matematiky',
    label: 'Učebnice / portfolio',
    description: 'Učební text s vlastním prostorem',
    typ: 'moje-matematika',
    bg: '#f8f9fc',
    placeholder: true,
    match: (n) => n.includes('moje matematik'),
    // Podle skillu matematika-ucebnice-s-ukoly (učební text spojený s úkoly listu Krok za krokem).
    about: 'Učebnice a pracovní sešit v jednom: výklad učiva propojený s úkoly a s místem na vlastní řešení, které si žák nechá jako portfolio.',
  },
  {
    key: 'digital',
    title: 'Digitální učebnice',
    label: 'Digitální přístup',
    description: 'Listy, testy a příklady na tabuli i u žáků',
    typ: 'digital',
    bg: '#f8f9fc',
    digital: true,
    about: 'Jednotlivé listy na tabuli i u žáků, testy a tisíce příkladů v různých obtížnostech. Zdarma ke škole od 15 ks sešitů.',
  },
];

const PHYSICS_SERIES: SeriesDef[] = [
  {
    key: 'krok',
    title: 'Krok za krokem',
    label: 'Pracovní učebnice',
    description: 'Žáci objevují fyzikální jevy',
    typ: 'krok',
    bg: '#f8f9fc',
    match: (n) => n.includes('krok za krokem'),
    // Texty řad Fyziky podle autora (František Cáb, 29. 11. 2026), Krok za krokem zkrácený.
    about: 'Pracovní učebnice, ve které žák fyziku sám objevuje: přes obrázky, pokusy a simulace dojde k jevům a hned je procvičí.',
  },
  {
    key: 'pro-vsechny',
    title: 'Pro všechny',
    label: 'Pracovní sešity',
    description: 'Spousta úloh v různých úrovních',
    typ: 'pro-vsechny',
    bg: '#f8f9fc',
    coverGrades: [0, 1, 2],
    match: (n) => n.includes('pracovní sešit') && !n.includes('krok za krokem'),
    // Nový popis od Vítka 29. 11. 2026 (stejný pro fyziku i chemii, jen předmět)
    about: 'Pracovní sešit Pro všechny slouží k upevnění probraného učiva. Obsahuje pracovní listy, díky kterým si žáci ověří, že látce rozumějí, a volné listy pro zápis a výpočty. Tento pracovní sešit se tak může stát ideálním souhrnem potřebných vědomostí z fyziky na základní škole.',
  },
  {
    key: 'moje-fyzika',
    title: 'Učebnice fyziky',
    label: 'Učebnice / portfolio',
    description: 'Učební text s vlastním prostorem',
    typ: 'moje-fyzika',
    bg: '#f8f9fc',
    match: (n) => n.includes('moje fyzika'),
    about: 'Učební text podaný tak, aby mu žák porozuměl: látku vykládá na příkladech a obrázcích, vysvětluje jevy, zavádí pojmy a vztahy a ukazuje, jak se s nimi pracuje. Portfolio lze kombinovat s libovolnými materiály Vividbooks Fyzika.',
  },
  {
    key: 'digital',
    title: 'Digitální učebnice',
    label: 'Digitální přístup',
    description: 'Celá učebnice online, na tabuli i u žáků',
    typ: 'digital',
    bg: '#f8f9fc',
    digital: true,
    about: 'Celá učebnice online: výklad, interaktivní pracovní listy, testy a řešení – na tabuli i u žáků.',
  },
];

const BIOLOGY_SERIES: SeriesDef[] = [
  {
    key: 'sesity',
    title: 'Pracovní sešity',
    label: '6.–9. ročník',
    description: 'Sešit ke každému ročníku',
    typ: 'sesity',
    bg: '#f8f9fc',
    coverGrades: [0, 1, 2],
    match: (n) => n.includes('pracovní sešit'),
    about: 'Pracovní sešit ke každému ročníku 6.–9. s úlohami k procvičení učiva.',
  },
  {
    key: 'muj-prirodopis',
    title: 'Učebnice přírodopisu',
    label: 'Učebnice / portfolio',
    description: 'Učební text s vlastním prostorem',
    typ: 'muj-prirodopis',
    bg: '#f8f9fc',
    match: (n) => n.includes('můj přírodopis'),
    about: 'Učebnice a pracovní sešit v jednom: výklad učiva propojený s úkoly a s místem na vlastní řešení, které si žák nechá jako portfolio.',
  },
  {
    key: 'digital',
    title: 'Digitální učebnice',
    label: 'Digitální přístup',
    description: 'Celá učebnice online, na tabuli i u žáků',
    typ: 'digital',
    bg: '#f8f9fc',
    digital: true,
    about: 'Celá učebnice online: výklad, interaktivní pracovní listy, testy a řešení – na tabuli i u žáků.',
  },
];

/** Chemie: díl 1 = 8. ročník, díl 2 = 9. ročník (Vítkův seznam řad). */
const CHEMISTRY_SERIES: SeriesDef[] = [
  {
    key: 'pro-vsechny',
    title: 'Pro všechny',
    label: 'Pracovní sešity',
    description: 'Sešit ke každému ročníku',
    typ: 'pro-vsechny',
    bg: '#f8f9fc',
    coverParts: true,
    // Dosavadní pracovní sešity chemie; „pracovní sešit“ je i v názvu řady Krok za krokem.
    match: (n) => n.includes('pracovní sešit') && !n.includes('krok za krokem'),
    about: 'Pracovní sešit Pro všechny slouží k upevnění probraného učiva. Obsahuje pracovní listy, díky kterým si žáci ověří, že látce rozumějí, a volné listy pro zápis a výpočty. Tento pracovní sešit se tak může stát ideálním souhrnem potřebných vědomostí z chemie na základní škole.',
  },
  {
    key: 'krok',
    title: 'Krok za krokem',
    label: 'Pracovní učebnice',
    description: 'Sešit pro 8. a 9. ročník',
    typ: 'krok',
    bg: '#f8f9fc',
    coverParts: true,
    match: (n) => n.includes('krok za krokem'),
    about: 'Pro učitele, kteří nechají žáky samostatně objevovat: žáci krok za krokem docházejí k chemickým jevům a hned je procvičí.',
  },
  {
    key: 'moje-chemie',
    title: 'Učebnice chemie',
    label: 'Učebnice / portfolio',
    description: 'Učební text s vlastním prostorem',
    typ: 'moje-chemie',
    bg: '#f8f9fc',
    coverParts: true,
    match: (n) => n.includes('moje chemie'),
    about: 'Učebnice a pracovní sešit v jednom: výklad učiva propojený s úkoly a s místem na vlastní řešení, které si žák nechá jako portfolio.',
  },
  {
    key: 'badatelsky-denik',
    title: 'Badatelský deník',
    label: '8.–9. ročník',
    description: 'Deník pro 8. a 9. ročník',
    typ: 'badatelsky-denik',
    bg: '#f8f9fc',
    coverParts: true,
    match: (n) => n.includes('badatelský deník'),
    about: 'Deník k pokusům: žáci do něj zapisují vlastní pozorování, měření a závěry.',
  },
  {
    key: 'digital',
    title: 'Digitální učebnice',
    label: 'Digitální přístup',
    description: 'Celá učebnice online, na tabuli i u žáků',
    typ: 'digital',
    bg: '#f8f9fc',
    digital: true,
    about: 'Celá učebnice online: výklad, interaktivní pracovní listy, testy a řešení – na tabuli i u žáků.',
  },
];

/** Dějepis a zeměpis: na webu zatím jen neveřejné sešity; testovací stránky předmětů je ukazují. */
// Mimo fyziku, chemii a přírodopis není digitální přístup celá učebnice, ale listy, testy a aplikace (Vítek 28. 11. 2026).
const DIGITAL_CARD: SeriesDef = {
  key: 'digital',
  title: 'Digitální učebnice',
  label: 'Digitální přístup',
  description: 'Listy a testy na tabuli i u žáků',
  typ: 'digital',
  bg: '#f8f9fc',
  digital: true,
  about: 'Jednotlivé listy na tabuli i u žáků, testy a interaktivní cvičení.',
};
/** Dějepis a zeměpis: digitální přístup zdarma od 15 ks sešitů, s aplikacemi atlas a časová osa. */
const DIGITAL_CARD_DZ: SeriesDef = {
  ...DIGITAL_CARD,
  description: 'Listy, testy, atlas a časová osa',
  about: 'Jednotlivé listy na tabuli i u žáků, testy a interaktivní aplikace jako atlas nebo časová osa. Zdarma ke škole od 15 ks sešitů.',
};

/** Kategorie Atlasy na stránce předmětu i na homepage (Vítek 3. 12. 2026): atlasy dřív padaly do „Další tituly“. */
/** `prefix`: začátek názvu atlasu daného předmětu (v řádku Dějepis a zeměpis jsou atlasy obou předmětů pohromadě). */
const atlasCard = (description: string, prefix: string): SeriesDef => ({
  key: 'atlasy',
  typ: 'atlasy',
  title: 'Atlasy',
  label: 'Atlasy',
  description,
  bg: '#f8f9fc',
  coverParts: true,
  notFormat: true,
  // „Velký školní atlas světa“ nezačíná na „školní“ — stačí „<prefix> atlas“ kdekoli v názvu (Vítek 4. 12. 2026).
  match: (n) => n.includes(`${prefix} atlas`),
});

const HISTORY_SERIES: SeriesDef[] = [
  {
    key: 'dejepis-krok',
    title: 'Krok za krokem',
    label: 'Pracovní sešity',
    description: 'Sešit pro 6., 7., 8. a 9. ročník',
    typ: 'krok',
    bg: '#f8f9fc',
    match: (n) => n.includes('dějepis') && n.includes('krok za krokem'),
    about: 'Pracovní sešit pro 6.–9. ročník: žáci pracují s prameny, dobovými fotkami a otázkami.',
  },
  {
    key: 'muj-dejepis',
    title: 'Učebnice dějepisu',
    label: 'Učebnice / portfolio',
    description: 'Učební text s vlastním prostorem',
    typ: 'muj-dejepis',
    bg: '#f8f9fc',
    // 6. ročník má zatím jen zástupnou obálku — dopředu skutečné obálky 7.–9. ročníku.
    coverGrades: [1, 2, 3],
    placeholder: true,
    match: (n) => n.includes('můj dějepis'),
    about: 'Učebnice a pracovní sešit v jednom: výklad učiva propojený s úkoly a s místem na vlastní řešení, které si žák nechá jako portfolio.',
  },
  atlasCard('Dějepisný atlas světa', 'dějepisný'),
  DIGITAL_CARD_DZ,
];

const GEO_SERIES: SeriesDef[] = [
  {
    key: 'zemepis-obecny',
    title: 'Zeměpis obecný',
    label: 'Pracovní sešity',
    description: 'Sešit pro 6. a 7. ročník',
    typ: 'obecny',
    bg: '#f8f9fc',
    match: (n) => n.includes('zeměpis obecný') && !n.includes('můj'),
    about: 'Pracovní sešit obecného zeměpisu pro 6. a 7. ročník.',
  },
  {
    key: 'zemepis-regionalni',
    title: 'Zeměpis regionální',
    label: 'Pracovní sešity',
    description: 'Sešit pro 6.–9. ročník',
    typ: 'regionalni',
    bg: '#f8f9fc',
    // Vpředu 6. a 7. ročník (skutečné obálky), pak 8.
    coverGrades: [0, 1, 2],
    match: (n) => n.includes('zeměpis regionální') && !n.includes('můj'),
    about: 'Pracovní sešit regionálního zeměpisu pro 6.–9. ročník.',
  },
  // Učebnice zeměpisu ve dvou řadách jako sešity: regionální 6.–9. a obecná 6.–7. (Vítek 5. 12. 2026).
  {
    key: 'muj-zemepis-regionalni',
    title: 'Učebnice zeměpisu regionální',
    label: 'Učebnice / portfolio',
    description: 'Učební text s vlastním prostorem, 6.–9. ročník',
    typ: 'muj-zemepis',
    bg: '#f8f9fc',
    placeholder: true,
    match: (n) => n.includes('můj zeměpis') && !n.includes('obecný'),
    about: 'Učebnice a pracovní sešit v jednom: výklad učiva propojený s úkoly a s místem na vlastní řešení, které si žák nechá jako portfolio.',
  },
  {
    key: 'muj-zemepis-obecny',
    title: 'Učebnice zeměpisu obecná',
    label: 'Učebnice / portfolio',
    description: 'Učební text s vlastním prostorem, 6. a 7. ročník',
    typ: 'muj-zemepis-obecny',
    bg: '#f8f9fc',
    placeholder: true,
    match: (n) => n.includes('můj zeměpis obecný'),
    about: 'Učebnice a pracovní sešit v jednom: výklad učiva propojený s úkoly a s místem na vlastní řešení, které si žák nechá jako portfolio.',
  },
  atlasCard('Školní atlas Česka a Školní atlas světa', 'školní'),
  DIGITAL_CARD_DZ,
];

/** Homepage: dějepis a zeměpis v jednom řádku, karty vedou na testovací stránku svého předmětu. */
const HISTORY_GEO_SERIES: SeriesDef[] = [
  ...HISTORY_SERIES.filter((x) => !x.digital).map((x) => ({ ...x, subject: 'Dějepis' })),
  ...GEO_SERIES.filter((x) => !x.digital).map((x) => ({ ...x, subject: 'Zeměpis' })),
];

/** Karta po ročnících (1. stupeň): obálky dílů daného ročníku, proklik s filtrem ročníku. */


const APP_LIBRARY = 'https://nove.vividbooks.com/knihovna';


/** Typová karta 1. stupně (filtr podle typu): ročník se vybírá zvlášť tlačítky „N. ročník“. */
const typeCard = (key: string, typ: string, title: string, label: string, description: string, match: (n: string) => boolean, extra: Partial<SeriesDef> = {}): SeriesDef => ({
  key,
  typ,
  title,
  label,
  description,
  bg: '#f8f9fc',
  match,
  ...extra,
});

const MATH1_SERIES: SeriesDef[] = [
  // Po ročnících jako čeština (Vítek 28. 11. 2026): 1., 2. a 3. ročník zvlášť, každý ve třech dílech.
  ...[1, 2, 3].map((g) => typeCard(`m1-${g}`, `m1-${g}`, `Matematika ${g}`, 'Pracovní učebnice', `${g}. ročník ve třech dílech a Početníček`,
    // Početníček ročníku patří do jeho dlaždice, ne zvlášť (Vítek 28. 11. 2026); na obálkách jen díly 1–3.
    (n) => new RegExp(`\\b${g}\\. ročník \\/ (\\d\\. díl|početníček)`).test(n), { coverParts: true, fullTitle: `Matematika ${g}. ročník` })),
  DIGITAL_CARD,
];

/** Člověk a jeho svět 4. ročník (vlastivěda, přírodověda) jako typ. */
const CLOVEK_4_CARD: SeriesDef = typeCard('clovek-4', 'clovek-4', 'Člověk a jeho svět', 'Pracovní učebnice', 'Vlastivěda a přírodověda pro 4. ročník',
  (n) => n.startsWith('vlastivěda') || n.startsWith('přírodověda'), { placeholder: true, placeholderText: 'Člověk a jeho svět 4', coverParts: true });
const INFORMATIKA_SERIES: SeriesDef[] = [
  typeCard('informatika-sesit', 'sesit', 'Informatika', 'Pracovní učebnice', 'Informatika pro 4. ročník',
    (n) => n.startsWith('informatika'), { placeholder: true, placeholderText: 'Informatika 4', href: undefined }),
];

const PRVOUKA_CARD: SeriesDef = typeCard('prvouka', 'prvouka', 'Prvouka', 'Pracovní učebnice', '1.–3. ročník, každý ve dvou dílech',
  (n) => n.startsWith('prvouka'));
const PRVOUKA_SERIES: SeriesDef[] = [PRVOUKA_CARD, DIGITAL_CARD];

/** Člověk a jeho svět: Prvouka 1.–3. ročník, Člověk a jeho svět 4. ročník (vlastivěda + přírodověda), digitální učebnice Prvouky. */
const CLOVEK_SERIES: SeriesDef[] = [PRVOUKA_CARD, CLOVEK_4_CARD, atlasCard('Vlastivědný atlas světa', 'vlastivědný'), DIGITAL_CARD];

const CZECH_SERIES: SeriesDef[] = [
  {
    key: 'pisanky',
    title: 'Písanky',
    label: 'Vázané i nevázané písmo',
    description: 'Písanky, čáranky a Čárymáry pro předškoláky',
    typ: 'pisanky',
    bg: '#f8f9fc',
    coverParts: true,
    // i Písanka velkých písmen a Čárymáry pro předškoláky (jinak padaly do „Další tituly“)
    match: (n) => n.includes('pro vázané písmo') || n.includes('pro nevázané písmo') || n.includes('písanka velkých písmen') || n.includes('čárymáry'),
  },
  // Pracovní sešity češtiny: 1. ročník ve třech dílech a 4. ročník A/B jako dvě dlaždice
  // (Vítek 28. 11. 2026: 4. ročník jako vlastní dlaždice, „i když je to proti systému“).
  {
    key: 'cj-sesity',
    title: 'Český jazyk 1',
    fullTitle: 'Český jazyk 1. ročník',
    label: 'Pracovní učebnice',
    description: '1. ročník ve třech dílech',
    typ: 'cj',
    bg: '#f8f9fc',
    coverParts: true,
    match: (n) => n.includes('slabikář') || (n.includes('český jazyk') && n.includes('1. ročník') && !n.includes('čteme o') && !n.includes('čtení')),
  },
  {
    key: 'cj-4',
    title: 'Český jazyk 4',
    fullTitle: 'Český jazyk 4. ročník',
    label: 'Pracovní učebnice',
    description: '4. ročník, díl A a B',
    typ: 'cj-4',
    bg: '#f8f9fc',
    coverParts: true,
    match: (n) => n.includes('český jazyk') && n.includes('4. ročník') && !n.includes('čteme o') && !n.includes('čtení'),
  },
  // Čtení pro prvňáčky, Čtení o vlastivědě a o přírodovědě veřejně (Vítek 7. 12. 2026); Čtení o informatice a o prvouce 2 a 3 od 9. 12. 2026.
  {
    key: 'cteni',
    title: 'Čtení',
    label: 'Sešity',
    description: 'Čtení pro prvňáčky, o prvouce, o vlastivědě, o přírodovědě a o informatice',
    typ: 'cteni',
    bg: '#f8f9fc',
    match: (n) => n.includes('čtení pro prvňáčky') || n.includes('čtení o vlastivědě') || n.includes('čtení o přírodovědě') || n.includes('čtení o informatice') || n.includes('čtení o prvouce'),
  },
  DIGITAL_CARD,
];

/**
 * Řádky z předmětů, které na webu nemají stránku předmětu: na testovací homepage se přidají za `after`
 * a sešity kategorií `categories` (zatím neveřejné) se do nich sloučí; tlačítko celého předmětu chybí.
 */
export const APP_ONLY_GROUPS: { group: string; after: string; stupen: 1 | 2; categories: string[]; /** Řádek má vlastní nadpis a stránku předmětu (ne nadpisy v kartách). */ ownPage?: boolean }[] = [
  { group: 'Dějepis a zeměpis', after: 'Přírodopis', stupen: 2, categories: ['Dějepis', 'Zeměpis'] },
  { group: 'Informatika', after: CLOVEK_A_JEHO_SVET, stupen: 1, categories: ['Informatika'], ownPage: true },
];

/** Produkt v testovací variantě: ukázat i neveřejné (připravené) sešity; levácké a jinak skryté ne. */
export const isTestCatalogVisible = (p: any) =>
  (!p.hideFromCatalog || p.unpublished === true) && p.handedness !== 'left' && !p.hiddenForNow && !isReadingLiteracyBook(p);

/** Čtenářská gramotnost: První čtení a staré názvy „Čteme o…“ zatím mimo web (Vítek 5. 12. 2026); Čtení o vlastivědě a přírodovědě veřejně od 7. 12., Čtení o informatice od 9. 12. 2026. */
const isReadingLiteracyBook = (p: any) => {
  const n = String(p?.name || '').toLowerCase();
  return n.includes('první čtení') || n.includes('čteme o');
};

export const seriesOfBook = (group: string, p: any): SeriesDef | undefined => {
  const name = String(p.name || '').toLowerCase();
  return (SERIES_BY_GROUP[group] ?? []).find((s) =>
    s.typ && (s.digital ? p.type === 'online' : p.type !== 'online' && !!s.match?.(name)));
};

/** Nadpis řady na stránce předmětu: celý název (karty po ročnících), jinak název; dvě řady stejného názvu rozliší štítek. */
export function seriesTitle(group: string, s: { title: string; label: string; key: string; fullTitle?: string }): string {
  if (s.fullTitle) return s.fullTitle;
  const twin = (SERIES_BY_GROUP[group] ?? []).some((o) => o.key !== s.key && o.title === s.title);
  return twin ? `${s.title} · ${s.label}` : s.title;
}

/** Filtr `?typ=` testovací stránky předmětu podle karty řady; bez platné řady `null`. */
export function seriesBookFilter(group: string, typ: string | null): ((p: any) => boolean) | null {
  if (!typ || !(SERIES_BY_GROUP[group] ?? []).some((s) => s.typ === typ)) return null;
  return (p) => seriesOfBook(group, p)?.typ === typ;
}

/** Bez filtru řady: sešity v blocích podle řad (pořadí karet), nezařazené na konec; `null` u předmětů po ročnících. */
export function seriesBookBlocks(group: string, books: any[]): { key: string; title: string; books: any[] }[] | null {
  const series = (SERIES_BY_GROUP[group] ?? []).filter((s) => s.typ);
  if (series.filter((s) => !s.digital).length < 2) return null;
  const blocks = series.map((s) => ({
    key: s.key,
    title: s.digital ? 'Digitální přístup' : seriesTitle(group, s),
    books: books.filter((p) => seriesOfBook(group, p) === s),
  }));
  const rest = books.filter((p) => !seriesOfBook(group, p));
  // Stránka předmětu: digitální přístup vždy dole (Vítek 28. 11. 2026); na homepage zůstává první.
  const digitalKeys = new Set(series.filter((s) => s.digital).map((s) => s.key));
  // Řady bez karty (Přijímací zkoušky) až za hlavními řadami, před digitálním přístupem.
  const noCardKeys = new Set(series.filter((s) => s.noCard).map((s) => s.key));
  const ordered = [
    ...blocks.filter((b) => !digitalKeys.has(b.key) && !noCardKeys.has(b.key)),
    ...blocks.filter((b) => noCardKeys.has(b.key)),
    ...blocks.filter((b) => digitalKeys.has(b.key)),
  ];
  return [...ordered, { key: 'dalsi', title: 'Další tituly', books: rest }].filter((b) => b.books.length > 0);
}

/** Skupiny, jejichž karty mají na homepage zůstat v jednom řádku i při pěti kartách. */
const ONE_ROW_GROUPS = new Set(['Český jazyk', 'Chemie']);

/** Skupiny homepage (podle předmětu), které místo pásu sešitů ukazují karty řad. */
/** Digitální učebnice jako první karta řady (Vítek 28. 11. 2026: napřed digitál — 2. stupeň i čeština, matika a prvouka 1. st.). */
const digitalFirst = (list: SeriesDef[]): SeriesDef[] => [...list.filter((x) => x.digital), ...list.filter((x) => !x.digital)];

/** Řádek, kde má smysl ⓘ „čím se řady liší“: aspoň dvě řady s textem `about`. */
export const hasSeriesAbout = (group: string) => (SERIES_BY_GROUP[group] ?? []).filter((s) => s.about).length >= 2;

export const SERIES_BY_GROUP: Record<string, SeriesDef[]> = {
  'Matematika 2. stupeň': digitalFirst(MATH_SERIES),
  Fyzika: digitalFirst(PHYSICS_SERIES),
  Přírodopis: digitalFirst(BIOLOGY_SERIES),
  Chemie: digitalFirst(CHEMISTRY_SERIES),
  'Dějepis a zeměpis': HISTORY_GEO_SERIES,
  Dějepis: HISTORY_SERIES,
  Zeměpis: GEO_SERIES,
  'Matematika 1. stupeň': digitalFirst(MATH1_SERIES),
  Prvouka: digitalFirst(PRVOUKA_SERIES),
  'Český jazyk': digitalFirst(CZECH_SERIES),
  [CLOVEK_A_JEHO_SVET]: digitalFirst(CLOVEK_SERIES),
  Informatika: INFORMATIKA_SERIES,
};

/** Obálky témat digitální učebnice z aplikace (knihovna nove.vividbooks.com) — pro návrhy náhledu digitální učebnice. */
const APP_ASSETS = 'https://qypiuvqglsmxdsnyazih.supabase.co/storage/v1/object/public/platform-admin/files/assets/';
const DIGITAL_TOPICS: Record<string, Cover[]> = {
  Fyzika: [
    { name: 'Základy', image: `${APP_ASSETS}56445062-fb40-431a-b971-78c9167bbbdb-book-ae196c64-2124-4951-9b09-279dbea1b387-ae196c64-2124-4951-9b09-279dbea1b387/image/694d5ba44611ad23cba1db1a88dac0a49e99eaf6.jpg` },
    { name: 'Síly', image: `${APP_ASSETS}56445062-fb40-431a-b971-78c9167bbbdb-book-4b7cba6d-1dcf-4e74-aecd-92e9d4b69ea2-4b7cba6d-1dcf-4e74-aecd-92e9d4b69ea2/image/edfc05ce3ae2d7b84f8c5d9344c0ea22f8e98750.png` },
    { name: 'Kapaliny a plyny', image: `${APP_ASSETS}56445062-fb40-431a-b971-78c9167bbbdb-book-11-8a5f2956-ed92-4dea-b3fa-3754cef76d8a/image/7c696505e7652e5fb624dacb5d10c8a634c5e334.jpg` },
    { name: 'Optika', image: `${APP_ASSETS}56445062-fb40-431a-b971-78c9167bbbdb-book-6985106b-2525-43ef-8bea-dc59ff7c5156-6985106b-2525-43ef-8bea-dc59ff7c5156/image/166d06f23f949113ba94a742e9d8ec7ceaab6b3c.png` },
    { name: 'Energie', image: `${APP_ASSETS}56445062-fb40-431a-b971-78c9167bbbdb-book-1e01327f-17f2-40ca-86ed-be522a801ef3-1e01327f-17f2-40ca-86ed-be522a801ef3/image/a7e8d198aeaff00a2fcffbe714479e00e44d8a06.png` },
    { name: 'Akustika', image: `${APP_ASSETS}56445062-fb40-431a-b971-78c9167bbbdb-book-0256c342-a33e-4451-ad8b-5ae9dd94d401-0256c342-a33e-4451-ad8b-5ae9dd94d401/image/4f64b9f4bef72e1e9220c9aa5fb445c27b17b011.png` },
  ],
  'Přírodopis': [
    { name: 'Vznik života', image: `${APP_ASSETS}87d4d9a7-b620-4c44-9f9a-b3315086aabe-book-107-ba259038-719a-443a-a973-6a228893d4d8/image/3badc55e5a140b3540dd9799990278d9ccd8ce17.jpg` },
    { name: 'Bezobratlí živočichové', image: `${APP_ASSETS}87d4d9a7-b620-4c44-9f9a-b3315086aabe-book-6d9d8ce2-460e-43b8-a4be-16fe14cf0816-6d9d8ce2-460e-43b8-a4be-16fe14cf0816/image/d84b777b8ad1cb8e886bc44f60766475628c4159.jpg` },
    { name: 'Obratlovci', image: `${APP_ASSETS}87d4d9a7-b620-4c44-9f9a-b3315086aabe-book-8aaf292b-8c75-43f9-a8f7-f82609fc01be-8aaf292b-8c75-43f9-a8f7-f82609fc01be/image/38c447f3b44444bd4bd60a49ca5d692aeb0d6fc8.jpg` },
    { name: 'Houby a vyšší rostliny', image: `${APP_ASSETS}87d4d9a7-b620-4c44-9f9a-b3315086aabe-book-110-2348614c-7abd-42c1-946a-05b2f91da8b2/image/5091925419293a9fee046406bc8855c603becd2b.jpg` },
    { name: 'Člověk', image: `${APP_ASSETS}87d4d9a7-b620-4c44-9f9a-b3315086aabe-book-eb616f84-b40a-48dd-8aa8-098b557fa3bd-eb616f84-b40a-48dd-8aa8-098b557fa3bd/image/f9d71ff80c2f4de1086e8b98574182f8c30306e6.png` },
    { name: 'Geologie', image: `${APP_ASSETS}87d4d9a7-b620-4c44-9f9a-b3315086aabe-book-5288b72e-0145-4dae-b2d4-3a8490c11639-5288b72e-0145-4dae-b2d4-3a8490c11639/image/db137bb646599261dc0320d9f5048b2336f69c80.jpg` },
  ],
  Chemie: [
    { name: 'Chemie a bezpečnost', image: `${APP_ASSETS}48d19b2f-442d-4816-ae2b-a3ca6910ee8e-book-100-d9d44eb8-7c8c-44be-aa17-30ef39340d53/image/e82a893a4651b3d11c439d505348620172b2cf7c.png` },
    { name: 'Chemické látky a směsi', image: `${APP_ASSETS}48d19b2f-442d-4816-ae2b-a3ca6910ee8e-book-82-c044f1e8-6fc2-459f-83e5-225ffae73987/image/2daa1873bec0d581bd5c6905e049172324fea112.png` },
    { name: 'Atomy a prvky', image: `${APP_ASSETS}48d19b2f-442d-4816-ae2b-a3ca6910ee8e-book-73-f9014f55-63a1-4c71-911c-155cacc2e213/image/f10bdfb5ad270ba7c16273bab0ff8fd997d3e2ae.png` },
    { name: 'Chemická vazba', image: `${APP_ASSETS}48d19b2f-442d-4816-ae2b-a3ca6910ee8e-book-75b66a7c-90c8-49ff-bb20-2745db19c114-75b66a7c-90c8-49ff-bb20-2745db19c114/image/bb25d2d2d9b30538677837aa0f2e2467d66cde63.png` },
    { name: 'Chemické reakce', image: `${APP_ASSETS}48d19b2f-442d-4816-ae2b-a3ca6910ee8e-book-59c5badf-42c6-4e9f-98b1-b9a0e72cacc0-59c5badf-42c6-4e9f-98b1-b9a0e72cacc0/image/11d8c29c48f4273cede18cf5fbcdb16dcec21c31.png` },
    { name: 'Anorganické sloučeniny', image: `${APP_ASSETS}48d19b2f-442d-4816-ae2b-a3ca6910ee8e-book-9a908be8-f99a-470a-b507-e1366d279029-9a908be8-f99a-470a-b507-e1366d279029/image/57705e740a7154c5f8c96e988daad3b35965275b.jpg` },
  ],
};

/** Dlaždice ročníků jako v knihovně aplikace (matematika a 1. stupeň nemají obálky témat). */
const DIGITAL_GRADES: Record<string, string[]> = {
  'Matematika 2. stupeň': ['6₁', '6₂', '7₁', '7₂', '8₁', '8₂', '9₁', '9₂'],
  Fyzika: ['6', '7', '8', '9'],
  'Přírodopis': ['6', '7', '8', '9'],
  Chemie: ['8', '9'],
  'Matematika 1. stupeň': ['1₁', '1₂', '1₃', '2₁', '2₂', '2₃'],
  'Český jazyk': ['1', '2', '3', '4', '5'],
  Prvouka: ['1', '2', '3'],
};
/** Pastelové barvy dlaždic — z palety štítků předmětů (CATEGORY_BG v UnifiedBookCard). */
const TILE_BG = ['#EEEAFF', '#E2F8FF', '#E8F9EE', '#FFF8E0', '#FFF2EC', '#FEF1F1'];

/**
 * Návrhy náhledu karty digitální učebnice (jen testovací homepage, `?dig=1`–`5`; bez parametru produktový obrázek).
 * 1 vějíř obálek témat · 2 tablet s knihovnou témat · 3 okno prohlížeče · 4 dlaždice ročníků · 5 sešit + tablet.
 */
function DigitalPreview({ variant, group, product, workbook, eager = false }: {
  variant: number;
  /** Kompaktní dlaždice (stránka předmětu): načíst hned — líné načítání ve vodorovném pásu na mobilu nenaběhne. */
  eager?: boolean;
  group: string;
  product?: Cover;
  workbook?: Cover;
}) {
  const topics = DIGITAL_TOPICS[group] ?? [];
  const grades = DIGITAL_GRADES[group] ?? [];
  // Bez obálek témat (matematika, 1. stupeň) padají návrhy 1–3 na dlaždice ročníků.
  const v = variant >= 1 && variant <= 3 && topics.length < 3 ? 4 : variant;
  const imgCls = 'absolute inset-0 h-full w-full object-contain transition-transform duration-300 group-hover/series:-translate-y-1';

  if (v === 1) {
    const pos = [
      'z-[3] shadow-lg group-hover/series:-translate-y-1',
      'z-[1] shadow-md -rotate-[14deg] -translate-x-[18%] group-hover/series:-rotate-[18deg] group-hover/series:-translate-x-[24%]',
      'z-[2] shadow-md rotate-[14deg] translate-x-[18%] group-hover/series:rotate-[18deg] group-hover/series:translate-x-[24%]',
    ];
    return (
      <>
        {topics.slice(0, 3).map((c, i) => (
          <img key={c.image} src={c.image} alt={i === 0 ? c.name : ''} loading={eager ? 'eager' : 'lazy'}
            className={`absolute left-[24%] bottom-[14%] w-[52%] origin-bottom rounded-[6px] transition-transform duration-300 ${pos[i]}`} />
        ))}
      </>
    );
  }
  if (v === 2) {
    return (
      <div className="absolute inset-x-[2%] top-[16%] -rotate-[4deg] rounded-[12px] bg-[#001161] p-[4%] shadow-lg transition-transform duration-300 group-hover/series:rotate-0">
        <div className="grid grid-cols-3 gap-[4%] rounded-[6px] bg-white p-[5%]">
          {topics.slice(0, 6).map((c) => (
            <img key={c.image} src={c.image} alt="" loading={eager ? 'eager' : 'lazy'} className="aspect-[570/808] w-full rounded-[3px] object-cover" />
          ))}
        </div>
      </div>
    );
  }
  if (v === 3) {
    return (
      <div className="absolute inset-x-0 top-[18%] overflow-hidden rounded-[10px] bg-white shadow-lg ring-1 ring-[#001161]/10 transition-transform duration-300 group-hover/series:-translate-y-1">
        <div className="flex items-center gap-[3%] bg-[#F0F2F8] px-[5%] py-[3%]">
          {[0, 1, 2].map((i) => <span key={i} className="size-[6px] rounded-full bg-[#001161]/25" />)}
          <span className="ml-[3%] truncate rounded-full bg-white px-2 text-[9px] text-[#001161]/60 font-['Fenomen_Sans',sans-serif]">nove.vividbooks.com</span>
        </div>
        <div className="grid grid-cols-3 gap-[5%] p-[6%]">
          {topics.slice(0, 3).map((c) => (
            <div key={c.image} className="min-w-0">
              <img src={c.image} alt="" loading={eager ? 'eager' : 'lazy'} className="aspect-[570/808] w-full rounded-[3px] object-cover shadow-sm" />
              <p className="mt-1 truncate text-center text-[8px] text-[#001161]/70 font-['Fenomen_Sans',sans-serif]">{c.name}</p>
            </div>
          ))}
        </div>
      </div>
    );
  }
  if (v === 4 && grades.length > 0) {
    const cols = grades.length > 6 ? 'grid-cols-4' : grades.length > 4 ? 'grid-cols-3' : 'grid-cols-2';
    return (
      <div className={`absolute top-[10%] rounded-[14px] bg-white p-[7%] shadow-lg ring-1 ring-[#001161]/5 transition-transform duration-300 group-hover/series:-translate-y-1 ${grades.length <= 4 ? 'inset-x-[16%]' : 'inset-x-0'}`}>
        <div className={`grid ${cols} gap-[8%]`}>
          {grades.map((g, i) => (
            <span key={g} style={{ backgroundColor: TILE_BG[i % TILE_BG.length] }}
              className="flex aspect-square items-center justify-center rounded-[8px] text-[#001161] font-['Fenomen_Sans',sans-serif] font-bold text-[15px] lg:text-[17px]">
              {g}
            </span>
          ))}
        </div>
      </div>
    );
  }
  if (v === 5 && workbook && product) {
    return (
      <>
        <img src={workbook.image} alt="" loading={eager ? 'eager' : 'lazy'}
          className="absolute left-[6%] top-[8%] w-[46%] -rotate-[8deg] rounded-[6px] shadow-md transition-transform duration-300 group-hover/series:-rotate-[12deg]" />
        <img src={product.image} alt={product.name} loading={eager ? 'eager' : 'lazy'}
          className="absolute right-0 bottom-[2%] w-[80%] object-contain transition-transform duration-300 group-hover/series:-translate-y-1" />
      </>
    );
  }
  return product ? <img src={product.image} alt={product.name} loading={eager ? 'eager' : 'lazy'} className={imgCls} /> : null;
}

const byOrder = (a: any, b: any) => (a.poradi ?? 999) - (b.poradi ?? 999);
const gradeOf = (name: string) => name.match(/(\d+)\.\s*ročník/i)?.[1] ?? name;
/** Podle ročníku (6. první), v rámci ročníku podle `poradi` (1. díl před 2.). */
const byGrade = (a: any, b: any) =>
  (Number(gradeOf(String(a.name || ''))) || 99) - (Number(gradeOf(String(b.name || ''))) || 99) || byOrder(a, b);

/** Ročník sešitu (pole `rocnik`, jinak „N. ročník“ v názvu) — pro zachování `?rocnik=` při přepnutí řady. */
const bookGrade = (b: any): string | null => {
  const raw = parseInt(String(b?.rocnik ?? ''), 10);
  if (!Number.isNaN(raw)) return String(raw);
  return String(b?.name || '').match(/(\d+)\.\s*ro[čc]n/i)?.[1] ?? null;
};

/** Číslo dílu: „2. díl“, nebo díl písmenem na konci názvu („… – A“, „… – B“). */
const partOf = (name: string) => {
  const n = Number(name.match(/(\d+)\.\s*díl/i)?.[1]);
  if (n) return n;
  const letter = name.match(/[–-]\s*([ABC])\s*$/)?.[1];
  return letter ? 'ABC'.indexOf(letter) + 1 : 99;
};

/** Až tři díly jedné řady: podle čísla dílu (bez dílu, např. čáranka, až za nimi), pak podle `poradi`. */
function pickParts(books: any[]): Cover[] {
  return [...books]
    .sort((a, b) => partOf(String(a.name || '')) - partOf(String(b.name || '')) || byOrder(a, b))
    .slice(0, 3)
    .map((b) => ({ name: b.name, image: b.image, product: b }));
}

/** Obálky různých ročníků (až tři): z každého ročníku první díl, pak vybrané podle `coverGrades`. */
function pickCovers(books: any[], order: number[] = [0, 1, 2]): Cover[] {
  const perGrade = new Map<string, any>();
  [...books].sort(byGrade).forEach((b) => {
    const g = gradeOf(String(b.name || ''));
    if (!perGrade.has(g)) perGrade.set(g, b);
  });
  const list = [...perGrade.values()];
  if (list.length === 0) return [];
  const picked = [...new Set(order.map((i) => list[i % list.length]))];
  return picked.map((b) => ({ name: b.name, image: b.image, product: b }));
}

/** Smyčky obrazovek aplikací (výřezy z videí) pro kartu digitální učebnice. */
const DIGITAL_SCREEN_VIDEOS: Array<[RegExp, string]> = [
  [/^(český jazyk|cesky jazyk|čeština)$/i, '/videa/pisanka-obrazovka.mp4'],
  [/^přírodopis$/i, '/videa/3d-modely-obrazovka.mp4'],
  [/^zeměpis$/i, '/videa/atlas-obrazovka.mp4'],
  [/^matematika\s*2\.?\s*stupe/i, '/matematika-videa/pocetnik-tablet.mp4'],
  // Prvouka 3/1 str. 41: přetahování samolepek plodů k rostlinám na nástěnce (scenare/prvouka-samolepky.json)
  [/^(prvouka|člověk a jeho svět)$/i, '/videa/prvouka-obrazovka.mp4'],
];

/** Obsah displeje tabletu digitální učebnice: výřez obrazovky z videa, jinak animace předmětu. */
export function digitalScreenContent(group: string): React.ReactNode | undefined {
  const g = String(group || '').trim();
  const screenVideo = DIGITAL_SCREEN_VIDEOS.find(([re]) => re.test(g))?.[1];
  if (screenVideo) {
    return (
      <video
        src={screenVideo}
        poster={screenVideo.replace(/\.mp4$/, '.jpg')}
        autoPlay
        muted
        loop
        playsInline
        preload="metadata"
        className="h-full w-full object-cover"
      />
    );
  }
  return subjectAnimationFor(g, { secondStage: /2\.?\s*stupe/i.test(g), className: 'aspect-square h-[88%] w-auto max-w-[88%]' });
}

export function SeriesCards({
  mainGroup,
  books,
  digitalProduct,
  navigate,
  compact = false,
  digitalLast = false,
  onlyDigital = false,
  digitalTitle,
}: {
  mainGroup: string;
  books: any[];
  /** Online produkt předmětu (digitální učebnice); bez obrázku se karta digitální učebnice nezobrazí. */
  digitalProduct?: { name?: string; image?: string };
  navigate: (path: string) => void;
  /** Nízké karty naležato (stránka předmětu) — víc místa pro produkty pod nimi. */
  compact?: boolean;
  /** Stránka předmětu: karta digitální učebnice na konec (homepage ji má první). */
  digitalLast?: boolean;
  /** Rozcestník Digitální učebnice (/aplikace): jen karta digitální učebnice předmětu, bez obalu, s názvem předmětu. */
  onlyDigital?: boolean;
  digitalTitle?: string;
}) {
  /** Karty jsou jen na testovací verzi — vedou na testovací stránku předmětu (s dlaždicemi řad nahoře). */
  const subjectPath = newSubjectPath(subjectToSlug(catalogGroupMembers(mainGroup)[0]));
  const location = useLocation();
  const { products } = useProducts();
  /** Návrh náhledu digitální učebnice: `?dig=1`–`5` (jen pro srovnání variant). */
  const digVariant = Number(new URLSearchParams(location.search).get('dig')) || 0;
  /** Na stránce předmětu je karta aktivní, když její filtr odpovídá adrese. */
  const isActiveHref = (href: string) => {
    const [path, query] = href.split('?');
    if (!query || path !== location.pathname) return false;
    const current = new URLSearchParams(location.search);
    return [...new URLSearchParams(query)].every(([k, v]) => current.get(k) === v);
  };
  /** Rozbalený popis řady („Více o řadě …“) na stránce předmětu. */
  const [aboutKey, setAboutKey] = React.useState<string | null>(null);
  const toggleAbout = (key: string) => setAboutKey((k) => (k === key ? null : key));
  /** Homepage: ⓘ v rohu dlaždice rozbalí celý řádek — dlaždice se protáhnou a ukážou, čím se řady liší (`about`). */
  const [showAbout, setShowAbout] = React.useState(false);
  const rowHasAbout = !compact && hasSeriesAbout(mainGroup);
  const aboutLabel = (s: SeriesDef) => (s.digital ? 'Více o digitální učebnici' : `Více o řadě ${s.fullTitle ?? s.title}`);
  /** Animace předmětu pro kartu digitální učebnice (stejná jako v katalogu). */
  const digitalAnimation = React.useMemo(() => digitalScreenContent(mainGroup), [mainGroup]);
  const workbookCover = pickCovers(books.filter((b) => b.image), [0])[0];
  // Homepage, řádek Člověk a jeho svět: bez digitální učebnice a s Informatikou v témže řádku (Vítek 28. 11. 2026).
  const homeClovek = !digitalLast && !onlyDigital && mainGroup === CLOVEK_A_JEHO_SVET;
  const seriesList = onlyDigital
    ? (SERIES_BY_GROUP[mainGroup] ?? []).filter((x) => x.digital).map((x) => {
        // Cena z katalogu (nic se nevymýšlí): měsíční cena rozšířeného přístupu, jinak „zdarma od 15 ks“.
        const dp = digitalProduct as any;
        const monthly = String(dp?.priceMonthly || '').match(/\d[\d\s.]*/)?.[0]?.trim();
        const freeFrom15 = /zdarma od 15/i.test(String(dp?.price || ''));
        const description = monthly
          ? `Základní přístup zdarma od 15 ks sešitů, rozšířený od ${monthly} Kč měsíčně`
          : freeFrom15 ? 'Zdarma od 15 ks pracovních sešitů' : 'Digitální učebnice';
        return { ...x, title: digitalTitle ?? x.title, description };
      })
    : homeClovek
    ? [...(SERIES_BY_GROUP[mainGroup] ?? []).filter((x) => !x.digital), { ...INFORMATIKA_SERIES[0], key: 'informatika-v-clovek', subject: 'Informatika' }]
    : compact
    // Stránka předmětu: i řady bez karty na homepage (Přijímací zkoušky), až za hlavními řadami (Vítek 11. 12. 2026).
    ? [...(SERIES_BY_GROUP[mainGroup] ?? []).filter((x) => !x.noCard), ...(SERIES_BY_GROUP[mainGroup] ?? []).filter((x) => x.noCard)]
    : (SERIES_BY_GROUP[mainGroup] ?? []).filter((x) => !x.noCard);
  // Digitál za tištěné řady; řady bez karty na homepage (Přijímací zkoušky) úplně nakonec, až za digitál (Vítek 11. 12. 2026).
  const orderedSeries = digitalLast
    ? [
        ...seriesList.filter((x) => !x.digital && !x.noCard),
        ...seriesList.filter((x) => x.digital),
        ...seriesList.filter((x) => !x.digital && x.noCard),
      ]
    : seriesList;
  const cards = orderedSeries.map((s) => ({
    ...s,
    covers: s.digital
      ? (digitalProduct?.image ? [{ name: digitalProduct.name || s.title, image: digitalProduct.image }] : [])
      : (() => {
        // karta jiného předmětu (Informatika v řádku Člověk a jeho svět) bere obálky z celého katalogu
        const pool = s.subject && s.subject !== mainGroup ? products.filter(isTestCatalogVisible) : books;
        const own = pool.filter((b: any) => b.image && s.match?.(String(b.name || '').toLowerCase()));
        return s.coverParts ? pickParts(own) : pickCovers(own, s.coverGrades);
      })(),
  })).filter((s) => s.covers.length > 0 || s.placeholder);
  /** Na xl karty na výšku (obálka nahoře, text pod ní). */
  const stacked = !compact && cards.length >= 1;

  const renderCard = (s: (typeof cards)[number]) => {
          const [front] = s.covers;
          // Karta ze spojeného řádku: stránka svého předmětu, pokud ji test má, jinak detail sešitu.
          const ownPage = s.subject && SERIES_BY_GROUP[s.subject];
          const cardPath = ownPage ? newSubjectPath(subjectToSlug(s.subject!)) : subjectPath;
          // Digitální učebnice: rovnou detail produktu (stránka digitální učebnice), ne filtr seznamu.
          const digitalTarget = s.digital
            ? ((digitalProduct as any)?.type === 'online'
                ? digitalProduct
                : (() => {
                    // řádek „Člověk a jeho svět“ = digitální produkt v kategorii Prvouka
                    const cat = mainGroup === CLOVEK_A_JEHO_SVET ? 'Prvouka' : mainGroup;
                    return products.find((p: any) => p.type === 'online' && !p.unpublished && (p.category === cat || String(p.category || '').startsWith(`${cat} `)));
                  })())
            : undefined;
          const digitalHref = digitalTarget ? productDetailPath(digitalTarget as any, products) : null;
          const filterHref = digitalHref
            ? digitalHref
            : s.subject && !ownPage && front?.product
            ? productDetailPath(front.product, products)
            : s.href
            ? s.href
            : s.typ
            ? `${cardPath}?typ=${s.typ}`
            : s.rocnik ? `${cardPath}?rocnik=${s.rocnik}` : cardPath;
          const active = isActiveHref(filterHref);
          // Na stránce předmětu: přepnutí řady zachová vybraný ročník; druhý klik na aktivní kartu řadu zruší.
          // Jen když řada v tom ročníku nějaký sešit má — jinak by výběr skončil prázdný (ČJ 1. ročník + 4. ročník).
          const curRocnik = !s.href && !s.rocnik && location.pathname === subjectPath
            ? new URLSearchParams(location.search).get('rocnik')
            : null;
          const ownBooks = s.match ? books.filter((b) => s.match!(String(b.name || '').toLowerCase())) : [];
          const keptRocnik = curRocnik && (ownBooks.length === 0 || ownBooks.some((b) => bookGrade(b) === curRocnik))
            ? curRocnik
            : null;
          const withRocnik = (url: string) =>
            keptRocnik ? `${url}${url.includes('?') ? '&' : '?'}rocnik=${keptRocnik}` : url;
          const href = digitalHref ?? withRocnik(active ? subjectPath : filterHref);
          return (
            <a
              key={s.key}
              href={href}
              onClick={(e) => {
                if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0 || /^https?:/.test(href)) return;
                e.preventDefault();
                navigate(href);
              }}
              style={{ backgroundColor: s.bg }}
              aria-current={active ? 'page' : undefined}
              ref={active ? (el) => {
                // Na mobilu (vodorovný pás) posunout pás na vybranou dlaždici.
                const strip = el?.parentElement;
                if (el && strip && strip.scrollWidth > strip.clientWidth) strip.scrollLeft = el.offsetLeft - strip.offsetLeft;
              } : undefined}
              className={`group/series relative ${active ? 'ring-2 ring-inset ring-[#001161]' : ''} snap-start shrink-0 ${compact ? 'w-[42%] min-w-[140px] sm:w-[30%] md:min-w-0' : 'w-[40%] min-w-[136px] sm:w-[32%]'} md:w-auto flex ${compact ? 'flex-col gap-1 md:flex-row md:items-stretch md:gap-4' : 'flex-col gap-0 md:flex-row md:items-stretch md:gap-4'} ${stacked ? 'xl:flex-col xl:gap-0' : ''} rounded-[20px] ${compact ? 'p-3 lg:p-3.5 min-h-[120px]' : 'p-3 md:p-4 lg:p-5 min-h-[190px] lg:min-h-[220px]'} transition-all duration-200 hover:shadow-[0_12px_32px_-12px_rgba(0,17,97,0.25)] hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#001161]/30 focus-visible:ring-offset-2`}
            >
              <div className={`relative shrink-0 self-center aspect-square ${compact ? 'w-[74%] max-w-[112px] md:w-[40%] md:max-w-[124px] md:mr-3' : 'w-[80%] max-w-[190px] mt-9 md:mt-0 md:w-[46%] md:max-w-[180px]'} ${stacked ? 'xl:w-full xl:max-w-[190px] xl:self-center xl:mt-9' : ''}`}>
                {s.digital && front && digVariant === 0 && digitalAnimation && (
                  /* Animace předmětu (jako v katalogu) na displeji tabletu. */
                  <div className="absolute inset-0 flex items-center justify-center">
                    <TabletMockup className="w-full transition-transform duration-300 group-hover/series:-translate-y-1">
                      {digitalAnimation}
                    </TabletMockup>
                  </div>
                )}
                {s.digital && front && !(digVariant === 0 && digitalAnimation) && (
                  <DigitalPreview variant={digVariant} group={mainGroup} product={front} workbook={workbookCover} eager={compact} />
                )}
                {!s.digital && (() => {
                  /* Vějíř: obálky otočené kolem společného bodu dole, první vpředu uprostřed. */
                  const placeholder = s.covers.length === 0;
                  const slots = placeholder ? [null, null, null] : s.covers;
                  const pos = [
                    'z-[3] shadow-lg group-hover/series:-translate-y-1',
                    'z-[1] shadow-md -rotate-[14deg] -translate-x-[18%] group-hover/series:-rotate-[18deg] group-hover/series:-translate-x-[24%]',
                    'z-[2] shadow-md rotate-[14deg] translate-x-[18%] group-hover/series:rotate-[18deg] group-hover/series:translate-x-[24%]',
                  ];
                  const order = slots.length === 2 ? [0, 2] : [0, 1, 2];
                  return slots.map((c, i) => {
                    const cls = `absolute left-[24%] bottom-[14%] w-[52%] origin-bottom rounded-[6px] transition-transform duration-300 ${pos[order[i]]}`;
                    if (c) return <img key={i} src={c.image} alt={i === 0 ? c.name : ''} loading={compact ? 'eager' : 'lazy'} className={cls} />;
                    return (
                      <div key={i} className={`${cls} aspect-[210/297] bg-[#001161] ring-1 ring-white/25 flex items-center px-2`}>
                        {i === 0 && (
                          <span className={`text-white font-['Fenomen_Sans',sans-serif] font-bold leading-[1.05] ${compact ? 'text-[9px]' : 'text-[12px] lg:text-[14px]'}`}>
                            {s.placeholderText ?? s.title}
                          </span>
                        )}
                      </div>
                    );
                  });
                })()}
              </div>
              {rowHasAbout && s.about && (
                <span
                  role="button"
                  tabIndex={0}
                  aria-expanded={showAbout}
                  aria-label={showAbout ? 'Skrýt, čím se řady liší' : 'Čím se řady liší'}
                  title="Čím se řady liší"
                  onClick={(e) => { e.preventDefault(); e.stopPropagation(); setShowAbout((v) => !v); }}
                  onKeyDown={(e) => {
                    if (e.key !== 'Enter' && e.key !== ' ') return;
                    e.preventDefault(); e.stopPropagation(); setShowAbout((v) => !v);
                  }}
                  className={`absolute bottom-3.5 right-3.5 z-20 flex items-center justify-center size-8 rounded-full transition-colors cursor-pointer ${showAbout ? 'bg-[#001161] text-white' : 'bg-white text-[#001161]/70 hover:text-[#001161] shadow-sm'}`}
                >
                  <svg className="w-[18px] h-[18px]" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden>
                    <circle cx="12" cy="12" r="9" strokeWidth={2} />
                    <path strokeLinecap="round" strokeWidth={2.2} d="M12 11v5" />
                    <circle cx="12" cy="7.8" r="1.2" fill="currentColor" stroke="none" />
                  </svg>
                </span>
              )}
              <div className={`flex min-w-0 flex-1 flex-col ${rowHasAbout ? 'pb-7' : ''}`}>
                {/* Štítek nesmí přetéct z úzké karty: max. šířka sloupce, delší text se zalomí. */}
                <span className={`self-start max-w-full rounded-[12px] bg-white px-2.5 ${compact ? '' : 'max-md:absolute max-md:top-3 max-md:left-3 max-md:z-10 max-md:max-w-[calc(100%-1.5rem)] max-md:px-2 max-md:text-[10px]'} ${stacked ? 'xl:absolute xl:top-4 xl:left-4 xl:z-10 xl:max-w-[calc(100%-2rem)]' : ''} py-1 text-[#001161]/70 font-['Fenomen_Sans',sans-serif] text-[11px] lg:text-[12px] font-bold leading-tight`}>
                  {s.label}
                </span>
                <h3 className={`${compact ? 'md:mt-auto pt-1.5 md:pt-2 pb-0.5 !text-[14px] md:!text-[15px]' : 'max-md:my-0 max-md:pt-3 max-md:pb-1 max-md:!text-[14px] my-auto py-3'} ${stacked ? 'xl:my-0 xl:pt-5 xl:pb-1' : ''} text-[#001161] font-['Fenomen_Sans',sans-serif] font-semibold text-[16px] lg:text-[18px] leading-[1.1]`}>
                  {s.title}
                </h3>
                {compact && !s.rocnik && s.about ? (
                  // Stránka předmětu: místo popisku jen rozklikávací „Více o řadě …“ (text pod dlaždicemi).
                  <span
                    role="button"
                    tabIndex={0}
                    aria-expanded={aboutKey === s.key}
                    onClick={(e) => { e.preventDefault(); e.stopPropagation(); toggleAbout(s.key); }}
                    onKeyDown={(e) => {
                      if (e.key !== 'Enter' && e.key !== ' ') return;
                      e.preventDefault(); e.stopPropagation(); toggleAbout(s.key);
                    }}
                    className="self-start inline-flex items-center gap-1 text-[#001161]/70 hover:text-[#001161] font-['Fenomen_Sans',sans-serif] text-[12px] lg:text-[12.5px] leading-snug underline decoration-[#001161]/30 underline-offset-[3px] cursor-pointer"
                  >
                    {aboutLabel(s)}
                    <svg className={`w-3 h-3 shrink-0 transition-transform ${aboutKey === s.key ? 'rotate-180' : ''}`} fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden>
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M19 9l-7 7-7-7" />
                    </svg>
                  </span>
                ) : (
                  <p className={`text-[#001161]/70 font-['Fenomen_Sans',sans-serif] leading-snug ${compact ? 'text-[12px] lg:text-[12.5px]' : 'text-[12px] md:text-[13px] lg:text-[14px]'}`}>
                    {s.description}
                  </p>
                )}
                {rowHasAbout && s.about && (
                  <div className={`grid transition-[grid-template-rows,opacity] duration-300 ease-out ${showAbout ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0'}`} aria-hidden={!showAbout}>
                    <p className="overflow-hidden text-[#001161]/80 font-['Fenomen_Sans',sans-serif] text-[13px] lg:text-[13.5px] leading-relaxed">
                      <span className="block pt-2.5 mt-2.5 border-t border-[#001161]/10">{s.about}</span>
                    </p>
                  </div>
                )}
              </div>
            </a>
          );
  };

  /** Testovací homepage: karty řad nejvýš ve 4 sloupcích (Vítek), na užších šířkách 2, na mobilu vodorovný pás. */
  const HOME_COLS = 'md:grid-cols-2 xl:grid-cols-4';
  /** Český jazyk: pět karet (písanky, 1. a 4. ročník, čtenářská gramotnost, digitální) v jednom řádku. */
  const homeCols = ONE_ROW_GROUPS.has(mainGroup) ? 'md:grid-cols-2 xl:grid-cols-5' : HOME_COLS;
  const stripClass = (cols: string) =>
    `flex gap-3 md:gap-5 overflow-x-auto snap-x snap-mandatory pb-2 md:pb-0 md:grid md:overflow-visible ${cols}`;

  /* Spojený řádek: nad kartami nadpisy předmětů (Dějepis | Zeměpis). */
  if (onlyDigital) return <>{cards.map(renderCard)}</>;

  /* Homepage: Člověk a jeho svět a vedle něj Informatika — dva předměty v jednom řádku, každý se svým nadpisem. */
  if (homeClovek) {
    const blocks = [
      { subject: CLOVEK_A_JEHO_SVET, items: cards.filter((c) => !c.subject) },
      { subject: 'Informatika', items: cards.filter((c) => c.subject === 'Informatika') },
    ].filter((b) => b.items.length > 0);
    const total = blocks.reduce((n, b) => n + b.items.length, 0);
    return (
      <div className="mb-5 grid gap-y-6 md:gap-x-5 md:grid-cols-2 xl:[grid-template-columns:repeat(var(--n),minmax(0,1fr))]" style={{ ['--n' as any]: total }}>
        {blocks.map((b) => (
          <div
            key={b.subject}
            className="min-w-0 flex flex-col md:col-span-2 xl:col-[span_var(--span)/span_var(--span)]"
            style={{ ['--span' as any]: b.items.length }}
          >
            <div className="mb-3 flex flex-nowrap items-center justify-between gap-3 min-h-[52px] xl:min-h-[62px]">
              <h2
                className="text-[#001161] font-['Cooper_Light',serif] text-[24px] md:text-[34px] xl:text-[41px] leading-tight whitespace-nowrap cursor-pointer hover:opacity-75 transition-opacity"
                onClick={() => navigate(newSubjectPath(subjectToSlug(b.subject === CLOVEK_A_JEHO_SVET ? catalogGroupMembers(mainGroup)[0] : b.subject)))}
              >
                {b.subject}
              </h2>
              <button
                type="button"
                onClick={() => navigate(newSubjectPath(subjectToSlug(b.subject === CLOVEK_A_JEHO_SVET ? catalogGroupMembers(mainGroup)[0] : b.subject)))}
                aria-label={`Otevřít celý předmět ${b.subject}`}
                className={`shrink-0 flex items-center gap-2 rounded-xl border border-[#001161] text-[#001161] hover:bg-[#001161] hover:text-white font-['Fenomen_Sans',sans-serif] text-[13px] font-bold whitespace-nowrap transition-all cursor-pointer ${b.items.length > 1 ? 'px-4 py-2' : 'p-2.5'}`}
              >
                {/* jednosloupcový blok (Informatika): jen šipka, ať nadpis s tlačítkem drží jeden řádek */}
                {b.items.length > 1 ? 'Otevřít celý předmět' : null}
                <svg className="w-3.5 h-3.5 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M14 5l7 7m0 0l-7 7m7-7H3" />
                </svg>
              </button>
            </div>
            <div className="flex-1 -mx-4 md:mx-0 px-4 md:px-0">
              <div
                className="flex gap-3 md:gap-5 overflow-x-auto snap-x snap-mandatory pb-2 md:pb-0 md:grid md:overflow-visible"
                style={{ scrollbarWidth: 'none', gridTemplateColumns: `repeat(${b.items.length}, minmax(0, 1fr))` }}
              >
                {b.items.map(renderCard)}
              </div>
            </div>
          </div>
        ))}
      </div>
    );
  }

  if (cards.some((c) => c.subject)) {
    const blocks: { subject: string; items: typeof cards }[] = [];
    cards.forEach((c) => {
      const last = blocks[blocks.length - 1];
      if (last && last.subject === c.subject) last.items.push(c);
      else blocks.push({ subject: c.subject ?? '', items: [c] });
    });
    return (
      /* Homepage: předměty pod sebou, karty ve stejné mřížce jako ostatní řádky (4 sloupce). */
      <div className="mb-5 grid gap-y-4">
        {blocks.map((b) => (
          <div key={b.subject} className="min-w-0 flex flex-col">
            <h2 className="mb-3 text-[#001161] font-['Cooper_Light',serif] text-[24px] md:text-[34px] xl:text-[41px] leading-tight whitespace-nowrap">
              {b.subject}
            </h2>
            <div className="flex-1 -mx-4 md:mx-0 px-4 md:px-0">
              <div className={stripClass(HOME_COLS)} style={{ scrollbarWidth: 'none' }}>
                {b.items.map(renderCard)}
              </div>
            </div>
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className={`${compact ? 'mb-2' : 'mt-3 mb-5'} -mx-4 md:mx-0 px-4 md:px-0`}>
      {/* key = sada karet: když se po načtení produktů karty doplní před už zobrazené, pás se vykreslí znovu od začátku.
          Jinak ho scroll-snap na telefonu nechal přichycený na původní kartě a uživatel viděl až Digitální učebnici (T-665). */}
      <div
        key={cards.map((c) => c.key).join('|')}
        className={stripClass(!compact ? homeCols : cards.length >= 5 ? 'md:grid-cols-2 lg:grid-cols-3' : 'md:grid-cols-2 xl:grid-cols-4')}
        style={{ scrollbarWidth: 'none' }}
      >
        {cards.map(renderCard)}
      </div>
      {compact && (() => {
        const open = cards.find((c) => c.key === aboutKey);
        if (!open) return null;
        return (
          <div className="mt-3 rounded-[14px] bg-[#f8f9fc] px-4 py-3 font-['Fenomen_Sans',sans-serif] text-[#001161]">
            <p className="text-[14px] font-semibold">{aboutLabel(open)}</p>
            <p className="mt-1 text-[13.5px] leading-relaxed text-[#001161]/75">{open.about ?? '[TEXT]'}</p>
          </div>
        );
      })()}
    </div>
  );
}
