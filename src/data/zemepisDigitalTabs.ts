/**
 * Argumenty stránky Digitální učebnice zeměpisu — FUNKCE digitální učebnice, ne tiskoviny
 * (Vítek 28. 11. 2026). V adminu (Karty předmětu) zatím žádné nejsou; až je někdo vyplní, mají přednost.
 * Obrázky jsou snímky z úvodní smyčky (public/zemepis-videa/uvod-smycka.mp4, skutečná aplikace),
 * podklad panelu = podklad videa #f1f3f8.
 */
const BG = '#f1f3f8';

export const ZEMEPIS_DIGITAL_TABS = [
  {
    id: 'zem-1',
    tabText: 'Listy na tabuli',
    contentHeadline: 'Úkol po úkolu, řešení jedním klepnutím',
    contentRichText:
      '✅ Každá kapitola jako interaktivní list na tabuli\n✅ Úkoly procházíte jeden po druhém, ostatní ustoupí do pozadí\n✅ Správnou odpověď odkryjete, až když na ni třída přijde',
    bgColor: BG,
    contentImage: '/zemepis-videa/funkce-reseni.jpg',
    contentImageFlat: true,
  },
  {
    id: 'zem-2',
    tabText: 'Vivid Atlas',
    contentHeadline: 'Mapy ze světa až do Česka',
    contentRichText:
      '✅ Svět, Evropa i Česko, mapa nebo glóbus\n✅ Státy, řeky, města a další vrstvy zapnete jedním kliknutím\n✅ Na tabuli i u žáků v tabletu',
    bgColor: BG,
    contentImage: '/zemepis-videa/funkce-atlas.jpg',
    contentImageFlat: true,
  },
  {
    id: 'zem-3',
    tabText: 'Data na mapě',
    contentHeadline: 'Teploty, srážky a další data přímo nad mapou',
    contentRichText:
      '✅ Barevná mapa dat pro celý svět\n✅ Klikněte na místo a uvidíte hodnotu i roční průběh v grafu\n✅ Srovnání míst vedle sebe',
    bgColor: BG,
    contentImage: '/zemepis-videa/funkce-data.jpg',
    contentImageFlat: true,
  },
  {
    id: 'zem-4',
    tabText: 'Učební text online',
    contentHeadline: 'Můj Zeměpis v aplikaci',
    contentRichText:
      '✅ Učební text po kapitolách, na tabuli i u žáků\n✅ Z kapitoly rovnou otevřete list s úkoly\n✅ Kód stránky z tištěné učebnice vás přenese na stejné místo v aplikaci',
    bgColor: BG,
    contentImage: '/zemepis-videa/funkce-ucebnice.jpg',
    contentImageFlat: true,
  },
];
