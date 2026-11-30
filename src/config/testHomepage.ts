/**
 * Neveřejná testovací kopie homepage (noindex, nikde neodkázaná) — adresa schválně těžko uhodnutelná.
 * Při změně upravit i hlavičku X-Robots-Tag ve vercel.json.
 */
export const TEST_HOMEPAGE_PATH = '/nahled-hp-rov3htqga4';

declare const __VB_NEW_WEB_PREVIEW__: boolean;

/**
 * Na localhostu (vite dev) je nová homepage rovnou na `/` — ladíme ji tam jako novou verzi.
 * Totéž platí pro náhled větve na Vercelu (VERCEL_ENV=preview, viz vite.config.ts), aby šla nová verze
 * proklikat z odkazu. Produkční build (`/` na vividbooks.com) tím není dotčen.
 */
export const NEW_HOMEPAGE_AT_ROOT =
  import.meta.env.DEV || (typeof __VB_NEW_WEB_PREVIEW__ !== 'undefined' && __VB_NEW_WEB_PREVIEW__);

/**
 * Kam vedou odkazy na stránku předmětu z nové verze webu (HP, karty řad, boční menu).
 * Na localhostu je nová verze celý web → `/predmet/…` (route renderuje variantu `test`);
 * v produkci zatím jen neveřejná kopie pod TEST_HOMEPAGE_PATH.
 * Jediné místo pravdy — boční menu i dlaždice HP tak vedou na stejnou stránku.
 */
export const NEW_SUBJECT_BASE = NEW_HOMEPAGE_AT_ROOT ? '/predmet' : `${TEST_HOMEPAGE_PATH}/predmet`;
export const newSubjectPath = (slug: string) => `${NEW_SUBJECT_BASE}/${slug}`;
