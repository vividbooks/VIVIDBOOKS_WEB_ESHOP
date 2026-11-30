/**
 * „naše Fyzika“, ale „náš Přírodopis“ — přivlastňovací zájmeno podle rodu názvu předmětu.
 * Mužský rod: předměty na -pis (Přírodopis, Dějepis, Zeměpis), Český jazyk, Člověk a jeho svět.
 */
const MASCULINE = /(pis|jazyk|svět)$/i;

export function subjectPossessive(displayName: string): string {
  const name = displayName.trim();
  const first = name.split(/\s+/).slice(-1)[0] ?? name;
  return MASCULINE.test(name) || MASCULINE.test(first) || /^Člověk/i.test(name) ? 'náš' : 'naše';
}

/** „Co vše obsahuje náš Přírodopis?“ */
export const whatsInsideHeading = (displayName: string) =>
  `Co vše obsahuje ${subjectPossessive(displayName)} ${displayName}?`;
