/**
 * Neveřejná testovací kopie homepage (noindex, nikde neodkázaná) — adresa schválně těžko uhodnutelná.
 * Při změně upravit i hlavičku X-Robots-Tag ve vercel.json.
 */
export const TEST_HOMEPAGE_PATH = '/nahled-hp-rov3htqga4';

declare const __VB_NEW_WEB_PREVIEW__: boolean;

/**
 * Nová verze webu je od 5. 12. 2026 ostrá i na vividbooks.com (Vítek) — homepage a /predmet/… všude.
 * Dřív jen localhost a náhled větve na Vercelu (__VB_NEW_WEB_PREVIEW__); návrat = vrátit podmínku.
 */
export const NEW_HOMEPAGE_AT_ROOT: boolean =
  true || import.meta.env.DEV || (typeof __VB_NEW_WEB_PREVIEW__ !== 'undefined' && __VB_NEW_WEB_PREVIEW__);

/**
 * Kam vedou odkazy na stránku předmětu z nové verze webu (HP, karty řad, boční menu).
 * Na localhostu je nová verze celý web → `/predmet/…` (route renderuje variantu `test`);
 * v produkci zatím jen neveřejná kopie pod TEST_HOMEPAGE_PATH.
 * Jediné místo pravdy — boční menu i dlaždice HP tak vedou na stejnou stránku.
 */
export const NEW_SUBJECT_BASE = NEW_HOMEPAGE_AT_ROOT ? '/predmet' : `${TEST_HOMEPAGE_PATH}/predmet`;
export const newSubjectPath = (slug: string) => `${NEW_SUBJECT_BASE}/${slug}`;

/**
 * noindex jen na skryté náhledové adrese. Varianta „test" běží od 5. 12. 2026 i na ostré homepage
 * a /predmet/… — tam musí zůstat indexovatelná (dřív dostávala noindex a Google ji vyřazoval).
 */
export const isHiddenPreviewPath = (): boolean =>
  typeof window !== 'undefined' && window.location.pathname.startsWith(TEST_HOMEPAGE_PATH);
