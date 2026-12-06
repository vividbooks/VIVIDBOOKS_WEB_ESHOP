/**
 * Reference učitelů na produktových stránkách sešitů — výběr z podkladu `docs/reference-ucitelu.md`
 * (NPS dotazník, dotazníky po webinářích, pošta). U citací z NPS je od 29. 11. 2026 na pokyn Vítka
 * jméno s iniciálou příjmení a škola (`name`, `school`); výslovný souhlas učitelů se zveřejněním
 * zatím NEMÁME — před nasazením ho vyžádat, nebo pole vymazat. Ostatní mají jen křestní jméno a roli. `sourceRef` = kde citace leží, kvůli dohledání a žádosti o souhlas.
 * Po získání souhlasu doplnit `name` a `school` (a případně fotku).
 */
export type TeacherReference = {
  quote: string;
  /** Jak podepsat bez souhlasu: křestní jméno + role. */
  signature: string;
  /** Interní odkaz na zdroj (NPS id, webinářový dotazník, mail) — nezobrazuje se. */
  sourceRef: string;
  /** Jméno s iniciálou příjmení a škola (Vítek 29. 11. 2026: „Lukáš P., ZŠ Nezamyslice“) — z NPS dotazníku. */
  name?: string;
  school?: string;
  /** Ročníky, ke kterým citace výslovně patří — mají přednost na stránce daného ročníku. */
  grades?: number[];
};

export type SubjectReferences = {
  /** Podnadpis sekce: opakovaný motiv z referencí předmětu. */
  lead: string;
  items: TeacherReference[];
};

export const TEACHER_REFERENCES: Record<string, SubjectReferences> = {
  Fyzika: {
    lead: 'Opakuje se jedno: fyzika srozumitelná i pro učitele, kteří fyziku nevystudovali.',
    items: [
      {
        quote:
          'Žáci učivu velmi dobře a rychle porozumí, zejména díky skvěle zpracovaným animacím.',
        signature: 'David, začínající učitel fyziky',
        sourceRef: 'webinář „Jak na hmotu a fyzikální veličiny“, 12. 11. 2026',
        grades: [6],
      },
      {
        quote:
          'Vaše pracovní sešity z fyziky jsou absolutně top, ty používáme a máme i licenci, doporučujeme je na všech školeních.',
        signature: 'Ondřejka, učitelka fyziky na ZŠ',
        sourceRef: 'mail vitek@, 25. 8. 2025, msg 198e0c55d72779cd',
      },
      {
        quote:
          'Koupila jsem si alespoň pracovní sešity a dle toho dělám výklad. Nejsem aprobovaná fyzikářka, proto jsem ráda, že i pro mě je krásně srozumitelný.',
        signature: 'Žaneta, učitelka fyziky',
        sourceRef: 'webinář „Jak nadchnout žáky pro fyziku“, 9. 9. 2026',
      },
      {
        quote:
          'Srozumitelné texty pro žáky i pro neaprobovanou učitelku fyziky. Spousta otázek i odpovědí, metodická podpora je super.',
        signature: 'Jana, učitelka fyziky na ZŠ',
        sourceRef: 'NPS 10, care_nps_history id 425',
        name: 'Jana Ch.',
        school: 'ZŠ Husova, Jičín',
      },
      {
        quote: 'Díky animacím žáci nad tématem přemýšlí. Je to pro „nefyzikáře“ úplně super nástroj.',
        signature: 'Radka, učitelka fyziky na ZŠ',
        sourceRef: 'NPS 10, care_nps_history id 619',
        name: 'Radka',
        school: 'ZŠ Dolní Rožínka',
      },
      {
        quote: 'Fyzika je naprosto úžasná a je mi líto, že nejsem dnes žákem. Bavila by mě ještě víc.',
        signature: 'Lucie, učitelka na ZŠ',
        sourceRef: 'mail vitek@, 22. 9. 2026, msg 1a0c99102b09f2a2',
      },
      {
        quote:
          'Pracovní listy jsou dokonalé, a hlavně animace, které využívám v chemii a fyzice skoro v každé hodině.',
        signature: 'Hana, učitelka fyziky a chemie na ZŠ',
        sourceRef: 'NPS 10, care_nps_history id 690',
        name: 'Hana N.',
        school: 'ZŠ Kravaře',
      },
      {
        quote: 'Aplikace žáky baví, velmi jim usnadňuje práci a lépe nás to vtáhne do dané problematiky.',
        signature: 'Tereza, učitelka fyziky na ZŠ',
        sourceRef: 'mail hello@, 17. 3. 2022, msg 17f96cb5d4d8828f',
      },
      {
        quote: 'Názorné animace, nepřehlcené pracovní sešity a návrhy na laboratorní práce.',
        signature: 'Michaela, učitelka fyziky na ZŠ',
        sourceRef: 'NPS 10, care_nps_history id 286',
        name: 'Michaela P.',
        school: 'ZŠ Broumovská, Liberec',
      },
    ],
  },
  'Matematika 2. stupeň': {
    lead: 'Učitelé oceňují postupné vyvozování a úlohy, ve kterých si najde své každý žák.',
    items: [
      {
        quote:
          'Líbí se mi postupné vyvozování — didakticky a lidsky je to to nejlepší, co může děti ve škole potkat. Mnohým žákům doslova odboural strach a pomohl jim zvládnout i těžší úlohy z přijímaček. Děkuji za úžasné pracáky.',
        signature: 'Silvie, učitelka matematiky',
        sourceRef: 'NPS 10, care_nps_history id 816',
        name: 'Silvie L.',
        school: 'ZŠ Trávník, Přerov',
        grades: [9],
      },
      {
        quote:
          'Začali jsme letos používat i matematiku a učitelé si libují. Nemusí vůbec nic připravovat, vše chronologicky navazuje, metodika výborná.',
        signature: 'Markéta, zástupkyně ředitele ZŠ',
        sourceRef: 'Slack #product_feedback, 23. 9. 2026',
      },
      {
        quote:
          'Odstupňovaná obtížnost, názornost, děti si samy vyvodí většinu věcí, a sešit můžu promítnout i na interaktivní tabuli.',
        signature: 'Romana, učitelka matematiky na ZŠ',
        sourceRef: 'NPS 10, care_nps_history id 872',
        name: 'Romana B.',
        school: 'ZŠ Dr. Edvarda Beneše, Praha 9',
      },
      {
        quote: 'Po prvních krůčcích s aplikací pro přijímací zkoušky jsou žáci nadšení, takže za svoje deváťáky děkuji za dobrou práci.',
        signature: 'Jana, učitelka matematiky na ZŠ',
        sourceRef: 'mail hello@, 8. 11. 2026, msg 1a1bc5a768143259',
        grades: [9],
      },
      {
        quote:
          'Místo toho, aby se děti učily mechanicky počítat, jsou vedeny k tomu, aby na principy přišly samy. Budou vědět, co zlomek nebo desetinné číslo znamená v praxi.',
        signature: 'Veronika, učitelka matematiky',
        sourceRef: 'webinář M 2. st., už na webu pilotáže (8e7d20c)',
      },
      {
        quote: 'Aplikace, které přidáváte, jsou skvělé! Moc děkuji za to, jak to prostředí pro nás učitele i pro žáky připravujete a vylepšujete.',
        signature: 'Beáta, učitelka matematiky',
        sourceRef: 'mail hello@, 13. 10. 2026, msg 1a136654b752a2f4',
      },
      {
        quote: 'Co je super, je ten Početník, co žáka po dvou příkladech posune na větší obtížnost, a když neumí, zase spadne.',
        signature: 'Valerie, učitelka matematiky',
        sourceRef: 'webinář M 2. st., už na webu pilotáže (8e7d20c)',
      },
      {
        quote: 'Gradované úlohy: zapojí se všichni od méně nadaných až po nadané žáky, každý si tady najde své.',
        signature: 'Martina, učitelka matematiky',
        sourceRef: 'NPS 10, care_nps_history id 723',
        name: 'Martina V.',
        school: 'ZŠ Cerhovice',
      },
      {
        quote: 'Děti milují QR kódy a počítané příklady berou jako hru, hlavně když vidí na tabuli, jak je kdo rychlý.',
        signature: 'Jana, učitelka matematiky na ZŠ',
        sourceRef: 'NPS 10, care_nps_history id 615',
        name: 'Jana H.',
        school: 'ZŠ Staré Město',
      },
    ],
  },
  'Matematika 1. stupeň': {
    lead: 'První zkušenosti učitelek, které se sešity Vividbooks začínají.',
    items: [
      {
        quote:
          'Druháci vzkazují autorkám učebnic matematiky a prvouky, že úžasnější učebnice „v\u00a0životě“ neviděli (to fakt řekli). A paní učitelky děkují za metodiku, prý je úplně super.',
        signature: 'Vzkaz ze 2. ročníku, Líbeznice',
        sourceRef: 'vzkaz přeposlaný Vítkem do chatu, 3. 12. 2026',
        grades: [2],
      },
      {
        quote: 'S vašimi sešity právě začínáme s prvňáčky a utvrdila jsem se v tom, že jsme volili dobře.',
        signature: 'Jaroslava, učitelka 1. stupně',
        sourceRef: 'webinář M 1. st., 4. 9. 2026',
        grades: [1],
      },
      {
        quote: 'Podle Vividbooks budeme letos učit poprvé a jsem z nich absolutně nadšená.',
        signature: 'Adéla, učitelka 1. stupně',
        sourceRef: 'webinář M 1. st., 4. 9. 2026',
      },
      {
        quote: 'Z aplikací jsem nadšená. Početníčky i s řešením a nasdílením jsou opravdu super.',
        signature: 'Jana, učitelka 1. stupně',
        sourceRef: 'mail, 14. 9. 2026, msg 1a09ee766033c3fc',
        grades: [1, 2],
      },
      {
        quote: 'Utvrdila jsem se v tom, že jsem se s Vividbooks vydala správnou cestou. Moc se těším na nové objevování, první úspěchy a AHA momenty.',
        signature: 'Vendula, učitelka 1. stupně',
        sourceRef: 'webinář M 1. st., už na webu pilotáže (8e7d20c)',
      },
    ],
  },
  Přírodopis: {
    lead: 'Přírodopis, který cílí na souvislosti a kompetence, ne na biflování.',
    items: [
      {
        quote:
          'Používám přírodopis už třetím rokem, učebnice je skvělá. Témata jsou velmi komplexně zpracovaná: lekce s otázkami, animace, texty, testy.',
        signature: 'Markéta, zástupkyně ředitele ZŠ',
        sourceRef: 'Slack #product_feedback, 23. 9. 2026',
      },
      {
        quote:
          'Velmi oceňuji metodickou inspiraci a pracovní listy, které jsou graficky atraktivní, takže žáky motivují, a mají zajímavě zvolené úkoly.',
        signature: 'Kateřina, učitelka přírodopisu na ZŠ',
        sourceRef: 'NPS 10, care_nps_history id 185',
        name: 'Kateřina D.',
        school: 'ZŠ Velký Beranov',
      },
      {
        quote: 'Výběr témat cílí na kompetence, ne jen na biflování znalostí. Témata jsou pestrá a zajímavá.',
        signature: 'Tereza, učitelka přírodopisu na ZŠ',
        sourceRef: 'NPS 10, care_nps_history id 888',
        name: 'Tereza L.',
        school: 'ZŠ Na Dlouhém lánu, Praha 6',
      },
      {
        quote: 'Nezabírá do zbytečných detailů, klade důraz na význam v přírodě a na souvislosti.',
        signature: 'Markéta, učitelka přírodopisu na ZŠ',
        sourceRef: 'NPS 10, care_nps_history id 750',
        name: 'Markéta K.',
        school: 'Jungmannova ZŠ Beroun',
      },
      {
        quote:
          'Líbí se mi pestrost aktivit, které díky Vividbooks mohu se žáky využít, a člověk si nemusí dlouho lámat hlavu nad tím, co zajímavého zařadit do hodiny. Aktivita se přesouvá na žáky.',
        signature: 'Dominika, začínající učitelka přírodopisu',
        sourceRef: 'webinář Př, 13. 9. 2026',
      },
    ],
  },
  Chemie: {
    lead: 'Chemie propojená s fyzikou a se životem kolem nás.',
    items: [
      {
        quote: 'Zakoupila jsem si na vyzkoušení chemii 1 a 2. Jsem nadšená, pracovní sešity jsou úžasně praktické.',
        signature: 'Učitelka chemie na ZŠ',
        sourceRef: 'kontaktní formulář webu → hello@, 1. 10. 2024, msg 1924950da97bb43d',
      },
      {
        quote:
          'Přehledná učebnice zaměřená na podstatu věcí a jevů. Oceňuji prolínání témat z fyziky a chemie a propracované pracovní listy.',
        signature: 'Markéta, učitelka chemie',
        sourceRef: 'NPS 9, care_nps_history id 688',
      },
      {
        quote:
          'Je to v našich podmínkách zatím jediná skutečná elektronická učebnice. Nikoli jen převedená papírovka do datové podoby.',
        signature: 'Jakub, učitel chemie a fyziky',
        sourceRef: 'NPS 10, care_nps_history id 527',
        name: 'Jakub S.',
        school: 'Gymnázium a ZŠ Františka Křižíka',
      },
      {
        quote: 'Animace využívám v chemii a fyzice skoro v každé hodině. Vividbooks je úžasná platforma.',
        signature: 'Hana, učitelka chemie a fyziky na ZŠ',
        sourceRef: 'NPS 10 id 690 + webinář F 21. 9. 2026',
      },
    ],
  },
  Prvouka: {
    lead: 'Prvouku si chválí učitelky starší i mladší, s různým stylem výuky.',
    items: [
      {
        quote:
          'Učebnice jsou, stejně jako pro 1. ročník, opět skvělé. Chválí si je kolegyně starší i mladší, s různým učitelským stylem.',
        signature: 'Markéta, učitelka 1. stupně',
        sourceRef: 'mail vitek@, 13. 11. 2026, msg 1a1d69bfd4b9953d',
        grades: [2],
      },
      {
        quote: 'I prvouka pro druháky je super. Děti baví, já se s ní sžívám a baví mě taky.',
        signature: 'Olga, učitelka 1. stupně',
        sourceRef: 'mail vitek@, 12. 11. 2026, msg 1a1cfa3968f2a54e',
        grades: [2],
      },
      {
        quote: 'Vaše prvouky jsou skvělé, moc ráda podle nich učím.',
        signature: 'Jana, učitelka 1. stupně',
        sourceRef: 'mail vitek@, 13. 11. 2026, msg 1a1d6cfc5370bb50',
      },
      {
        quote: 'Máme od vás prvouku a jsme s ní moc spokojení. Vaše materiály krásně doplňují to, co ve třídě děláme.',
        signature: 'Lucie, učitelka 1. stupně',
        sourceRef: 'mail, 6. 2. 2026, msg 19c32d68904453b8',
      },
      {
        quote: 'Prvouka nám v ročníku vyhovuje. Všem se to líbí a jsme spokojeni.',
        signature: 'Jakub, učitel 1. stupně',
        sourceRef: 'mail vitek@, 12. 11. 2026, msg 1a1cf9dc5f588812',
        grades: [1],
      },
      {
        quote: 'S materiály jsme moc spokojené, zvlášť doplňkové materiály jsou skvělé.',
        signature: 'Andrea, učitelka 1. stupně',
        sourceRef: 'mail vitek@, 12. 11. 2026, msg 1a1cf8bc9821cbb9',
      },
    ],
  },
};

/** Reference k sešitu na přepínání: nejdřív ty k jeho ročníku, pak obecné z předmětu (citace k jiným ročníkům ne). */
export function pickTeacherReferences(
  category: string | undefined,
  grade: number | null,
): { lead: string; items: TeacherReference[] } | null {
  const subject = TEACHER_REFERENCES[String(category || '').trim()];
  if (!subject || subject.items.length === 0) return null;
  const forGrade = grade ? subject.items.filter((r) => r.grades?.includes(grade)) : [];
  const general = subject.items.filter((r) => !r.grades || r.grades.length === 0);
  const items = [...forGrade, ...general];
  return items.length ? { lead: subject.lead, items } : null;
}
