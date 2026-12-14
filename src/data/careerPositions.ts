/**
 * Otevřené pozice pro sekci Kariéra na stránce Kontakt a pro samostatné stránky pozic.
 *
 * Texty inzerátů jsou v careerPositions.json (čte je i scripts/prerender-seo.mjs kvůli náhledu
 * odkazu při sdílení). Plat se v inzerátech neuvádí. Pozici skryjete nastavením `published: false`.
 * Pozice s `preview: true` je vidět jen na neveřejné adrese (CAREER_PREVIEW_PATH a CAREER_PREVIEW_PATH/<id>,
 * noindex), ne na /kontakt ani na /kariera — tak se nový inzerát pošle ke kontrole. Zveřejnění = smazat `preview`.
 * `id` je zároveň konec adresy stránky pozice, proto ho u zveřejněné pozice neměňte.
 */
import positions from './careerPositions.json';

export type CareerPosition = {
  id: string;
  title: string;
  /** Kde se pracuje (město, region, na dálku). */
  place: string;
  /** Krátké uvedení: proč pozice vzniká a koho hledáme. */
  intro: string;
  sections: { heading: string; items: string[] }[];
  /** Věta navíc pod výzvou k odpovědi (napište nám, co…). */
  closing?: string;
  published: boolean;
  /** Jen na neveřejné adrese (ke kontrole před zveřejněním). */
  preview?: boolean;
};

/** Odstavec o firmě nahoře v Kariéře i na stránce každé pozice (zadal Vítek 23. 11.). */
export const CAREER_ABOUT =
  'Věříme, že budoucnost nás všech je v dětech a jejich vzdělání, a proto měníme české vzdělávání odspodu. Vytváříme materiály, které učitelům pomáhají měnit styl výuky směrem k aktivnímu učení: učitel méně vysvětluje, více se ptá a zapojuje žáky, a ti sami zkoumají, počítají a řeší úlohy. Dnes s našimi interaktivními učebnicemi a pracovními sešity učí stovky škol.';

export const CAREER_CONTACT_EMAIL = 'vitek@vividbooks.com';

export const CAREER_POSITIONS: CareerPosition[] = positions;

/** Pozice, které se na dané stránce smí ukázat (na neveřejné adrese i ty s `preview`). */
export function visibleCareerPositions(onPreviewPath = false): CareerPosition[] {
  return CAREER_POSITIONS.filter((p) => p.published && (onPreviewPath || !p.preview));
}

export function findCareerPosition(id: string | undefined, onPreviewPath = false): CareerPosition | undefined {
  return visibleCareerPositions(onPreviewPath).find((p) => p.id === id);
}
