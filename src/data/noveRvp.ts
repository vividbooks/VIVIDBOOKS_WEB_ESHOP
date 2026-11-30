/**
 * Společná fakta o novém RVP ZV pro web (stránka /nove-rvp i detail sešitu).
 *
 * Pravidla (rešerše 28. 11. 2026, viz NoveRvpPage):
 *  - povinný náběh 1. 9. 2028 v 1. a 6. ročníku, každý další rok přibude ročník na každém stupni;
 *  - na jaro 2027 MŠMT chystá další úpravu → netvrdit „plně v souladu“.
 */

/** Co se v oboru mění (NPI: Klíčové změny a inovace, 11/2025). Klíč = id předmětu na /nove-rvp. */
export const RVP_CHANGE: Record<string, string> = {
  fyzika: 'Posílené badatelské přístupy (hypotézy, měření, rozbor výsledků) a praktická činnost žáků. Méně teorie navíc.',
  'matematika-2': 'Matematika v reálných situacích. Nově základy pravděpodobnosti a kombinatoriky, méně náročné geometrie.',
  dejepis: 'Rozvoj historického myšlení, badatelská forma výuky a aktivní práce se zdroji.',
  zemepis: 'Od popisného zeměpisu k práci s mapami a daty a k aktuálním tématům.',
  chemie: 'Chemie v souvislostech běžného života a udržitelnosti. Důraz na aktivní a experimentální činnost žáků.',
  prirodopis: 'Méně faktografie a systematiky, víc základních principů a vazby na skutečný svět: zdraví, biodiverzitu a klima.',
  'matematika-1': 'Menší číselný obor, víc modelování a manipulace. Statistika a pravděpodobnost hravou formou.',
  prvouka: 'Propojení s každodenním životem, vlastní bádání žáků a učení zakotvené v místě, kde žijí.',
};

/** Jak učíme podle nového RVP — po předmětech (sdílí /nove-rvp a záložka „Nové RVP“ u sešitu). */
export interface RvpSubjectMethod {
  /** Kód výstupu z RVP (data NPI v Moje ŠVP). */
  ovuCode: string;
  /** Doslovné znění výstupu. */
  ovuText: string;
  ovuNote: string;
  /** Jak je složená lekce — podle metodických podkladů předmětu. */
  lesson: string[];
}

export const RVP_METHOD: Record<string, RvpSubjectMethod> = {
  'fyzika': {
    ovuCode: 'CAP-FYZ-003-ZV9-008',
    ovuText: 'Na základě vlastních experimentů popíše, co je zvuk, jeho vznik, vlastnosti a šíření.',
    ovuNote: 'Výstup nezačíná slovem „vyjmenuje“. Začíná vlastním experimentem.',
    lesson: [
      'Otázka nebo situace, kterou žáci znají ze života.',
      'Animace v interaktivní lekci. Třída odhaduje, co se stane, a diskutuje.',
      'Pokus nebo měření, kterým si odhad ověří.',
      'Zápis a úlohy v pracovním sešitu.',
    ],
  },
  'matematika-2': {
    ovuCode: 'MAT-MAT-001-ZV9-001',
    ovuText: 'Řeší problémy se zlomky v kontextu reálných situací.',
    ovuNote: 'Nestačí znát postup. Žák má situaci ze života převést na zlomky a výsledek posoudit.',
    lesson: [
      'Krátké zavedení na konkrétní situaci.',
      'Úlohy od konkrétního k abstraktnímu, po malých krocích.',
      'Slovní úloha ze života.',
      'Sebehodnocení: co už umím a kde potřebuju pomoct.',
    ],
  },
  'dejepis': {
    ovuCode: 'CAS-DEJ-001-ZV9-002',
    ovuText: 'Posoudí informační hodnotu a důvěryhodnost zdrojů z různých dějinných epoch.',
    ovuNote: 'Žák má se zdroji sám pracovat, ne si jen zapsat, co se stalo.',
    lesson: [
      'Úvodní otázka, na kterou třída hledá odpověď.',
      'Práce s prameny: dopis, deník, vyhláška, dobová fotografie.',
      'Úlohy, ve kterých žáci prameny porovnávají a vyvozují.',
      'Návrat k úvodní otázce a k tomu, co to znamená dnes.',
    ],
  },
  'zemepis': {
    ovuCode: 'GEO-GEO-001-ZV9-001',
    ovuText: 'Kriticky využívá mapy a další zdroje geografických dat pro vlastní učení i každodenní poznávání světa.',
    ovuNote: 'Mapa není obrázek k výkladu. Je to zdroj, ze kterého žák sám čte.',
    lesson: [
      'Úvodní otázka a fotografie místa.',
      'Práce s mapou a atlasem.',
      'Úlohy se slepou mapou a krátké výkladové karty.',
      'Shrnutí: co o místě víme a proč tam tak je.',
    ],
  },
  'chemie': {
    ovuCode: 'CAP-CHE-003-ZV9-011',
    ovuText: 'Navrhne a provede pozorování, demonstrace a pokusy včetně záznamu, zpracování a prezentace jejich výsledků.',
    ovuNote: 'Pokus má žák sám navrhnout, provést a vyhodnotit.',
    lesson: [
      'Otázka, na kterou třída hledá odpověď.',
      'Animace a otázky v interaktivní lekci.',
      'Pokus nebo badatelský list.',
      'Zápis a úlohy v pracovním sešitu. Ke každé lekci má učitel metodickou příručku.',
    ],
  },
  'prirodopis': {
    ovuCode: 'CAP-PRI-001-ZV9-002',
    ovuText: 'Na základě pokusu popíše faktory ovlivňující základní životní procesy v organismech včetně člověka.',
    ovuNote: 'I v přírodopise stojí na začátku pokus a pozorování.',
    lesson: [
      'Otázka nad obrázkem, textem nebo přírodninou.',
      'Práce s modelovým druhem místo obecné definice.',
      'Pozorování, pokus nebo práce s dalším zdrojem informací.',
      'Shrnutí vlastními slovy a souvislost s běžným životem.',
    ],
  },
  'matematika-1': {
    ovuCode: 'MAT-MAT-004-ZV5-010',
    ovuText: 'Experimentuje, eviduje a popisuje náhodné jevy.',
    ovuNote: 'Experimentování je v matematice 1. stupně přímo ve znění výstupu.',
    lesson: [
      'Činnost s pomůckami nebo modelem.',
      'Pracovní list: úlohy, které na činnost navazují.',
      'Diskuse o postupu, nejen o výsledku.',
    ],
  },
  'prvouka': {
    ovuCode: 'CJS-CJS-004-ZV5-020',
    ovuText: 'Porovná základní vlastnosti látek jednotlivých skupenství na základě vlastních pokusů.',
    ovuNote: 'Výstup oblasti Člověk a jeho svět pro konec 5. ročníku. Cesta k němu začíná v prvouce.',
    lesson: [
      'Otázka ze světa, který děti znají.',
      'Hodina v pracovní učebnici: pozorování, třídění, pokus.',
      'Venkovní výuka na místě, kam se třída vrací celý rok.',
    ],
  },
};

/**
 * Předměty, kde revize mění obor od základu — v záložce Nové RVP se ukáže samostatný blok „co je jinak“.
 * Chemie: podle webináře „Nové RVP a chemie“ (Martina Kullová, 17. 6. 2026) a rešerše k novým řadám (9. 11. 2026).
 * Jen to, co v RVP nebo na webináři zaznělo; nic nepřikrášlovat.
 */
export interface RvpBigChange {
  title: string;
  lead: string;
  items: { title: string; body: string }[];
  /** Jak je na změnu postavená celá nová řada titulů. */
  seriesLead: string;
  /** Věta k jednotlivé řadě; klíč je regulární výraz na název produktu. */
  series: { match: RegExp; text: string }[];
  webinar?: { label: string; href: string };
}

export const RVP_BIG_CHANGE: Record<string, RvpBigChange> = {
  chemie: {
    title: 'V chemii je změna větší než v jiných předmětech',
    lead: 'Revize RVP přestavěla chemii od základu. Učivo už není řazené podle skupin látek, ale do tří okruhů podle toho, kde se žák s chemií potkává. Dohromady mají 14 výstupů a pořadí i hloubku učiva nechává RVP na škole.',
    items: [
      {
        title: 'Tři okruhy místo systematiky',
        body: 'Chemie a já (potraviny, trávení, látky v domácnosti, bezpečnost), Chemie a planeta Země (vzduch, voda, půda) a Chemie a společnost (suroviny, reakce, průmysl).',
      },
      {
        title: 'Značky a názvosloví v souvislostech',
        body: 'V RVP zůstávají, ale neučí se zvlášť jako tabulka k zapamatování. Žák je poznává u vzduchu, vody nebo půdy.',
      },
      {
        title: 'Bádání ve všech tématech',
        body: 'Výstup o pokusech prochází celým oborem: žák formuluje cíl, navrhne postup, zaznamená výsledky do tabulky a grafu a vyvodí závěr.',
      },
      {
        title: 'Méně výpočtů a organické chemie',
        body: 'Z výpočtů RVP výslovně jmenuje jen hmotnostní zlomek. Z organické chemie zůstávají hlavně živiny a paliva, alkoholy nebo aldehydy mezi hlavními výstupy nejsou.',
      },
      {
        title: 'Nová témata',
        body: 'Trávení, enzymy a hormony, etikety potravin a přídatné látky, data o kvalitě ovzduší, suroviny v Česku a ve světě, aktuální dění v chemii.',
      },
      {
        title: 'Hodnotí se i jinak než testem',
        body: 'RVP doporučuje hodnotit badatelské protokoly, schémata, myšlenkové mapy a postery a počítá se sebehodnocením žáků.',
      },
    ],
    seriesLead:
      'Nové tituly chemie jsou napsané přímo podle revidovaného RVP. Všechny tři řady mají stejnou osnovu: 10 celků a 44 kapitol, které dohromady pokrývají všech 14 výstupů.',
    series: [
      {
        match: /krok za krokem/i,
        text: 'Krok za krokem vede žáka kapitolou po otázkách: krátký výklad, snímky z animací, otázka, heslovité shrnutí.',
      },
      {
        match: /badatelsk/i,
        text: 'Badatelský deník je sešit na pokusy: badatelské listy a laboratorní práce, do kterých žák zapisuje otázku, postup, výsledky a závěr.',
      },
      {
        match: /moje chemie|portfolio/i,
        text: 'Moje Chemie je učební text s místem na vlastní práci: výklad s novými oddíly podle RVP, kontrolní otázky a sebehodnocení „Umím…“.',
      },
    ],
    webinar: { label: 'Záznam webináře Nové RVP a chemie', href: '/webinar/nove-rvp-a-chemie' },
  },
};
