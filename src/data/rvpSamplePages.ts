import data from './rvpSamplePages.json';

/**
 * Ukázková stránka sešitu s popisky „v čem je to podle nového RVP“ — záložka Nové RVP v detailu sešitu.
 * Data jsou v rvpSamplePages.json, klíč = slug ukázky v aplikaci (flipbook /ukazka/<slug>).
 * Obrázek je skutečná stránka z té ukázky: u starších řad z bucketu platform-admin/ukazky, u nových řad
 * (kreslí se až v prohlížeči) snímek stránky v public/rvp-ukazky. Body popisují jen to, co na stránce skutečně je;
 * každou stránku vybral a zkontroloval člověk/Claude proti obrázku (30. 11. 2026).
 * `top` = poloha značky v % výšky stránky; značka stojí vlevo vedle stránky, s `right` vpravo.
 */
export interface RvpSamplePage {
  title: string;
  /** Jedna věta: co je na stránce vidět z pohledu nového RVP. */
  lead: string;
  image: string;
  /** Rozměry obrázku v px (kvůli poměru stran). */
  w: number;
  h: number;
  points: { top: number; title: string; body: string; right?: boolean }[];
}

export const RVP_SAMPLE_PAGES = data as Record<string, RvpSamplePage>;

/** Slug ukázky z odkazu na flipbook (…/ukazka/fyzika-7?…). */
export function sampleSlugFromUrl(url: string | null | undefined): string | null {
  const m = String(url || '').match(/\/ukazka\/([^/?#]+)/);
  return m ? m[1] : null;
}
