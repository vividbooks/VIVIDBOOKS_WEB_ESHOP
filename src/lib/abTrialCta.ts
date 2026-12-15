/**
 * A/B test tlačítek v hlavičce a v mobilním menu (Vítek 15. 12. 2026).
 *
 *  - A = dnešní stav: fialové „Vyzkoušet zdarma“ (3minutová ukázka aplikace bez přihlášení)
 *        + oranžové „Otevřít učebnice“ (rozcestník /otevrit),
 *  - B = jediné tlačítko „Otevřít učebnice“: přihlášený (cookie vb_id) jde do aplikace,
 *        nepřihlášený na formulář trialu /vyzkousejte (tam je nahoře „Už máte účet? Přihlásit se“).
 *
 * Přihlášený návštěvník vidí v obou variantách jen „Otevřít učebnice jako <jméno>“ → aplikace.
 *
 * Návštěvník dostane variantu náhodně 50/50 a drží si ji (localStorage, jen písmeno
 * varianty, žádné id ani osobní údaj), aby mu tlačítko neskákalo mezi stránkami
 * a návštěvami. Varianta se přidává k měření ve `web_events`:
 *  - `ab_exposure` jednou za návštěvu, když tlačítko uvidí (nepřihlášený návštěvník),
 *  - `props.ab` u `trial_submit`, `trial_form_start` a kliků — i když se z ukázky
 *    v aplikaci vrátí na formulář v nové záložce.
 *
 * Vyzkoušení varianty ručně: `?ab_trial=A` / `?ab_trial=B` (přepíše uloženou).
 * Konec testu: AB_TRIAL_CTA_ACTIVE = false → všichni dostanou FORCED_AFTER_TEST.
 */
import { APP_ENTRY_PATH, APP_PREVIEW_URL } from '../config/publicUrls';

export type TrialCtaVariant = 'A' | 'B';

export const AB_TRIAL_CTA_TEST = 'trial_cta';
export const AB_TRIAL_CTA_ACTIVE = true;
const FORCED_AFTER_TEST: TrialCtaVariant = 'A';

const STORAGE_KEY = 'vb_ab_trial_cta';
const EXPOSURE_FLAG = 'vb_ab_trial_cta_seen';
const TRIAL_PATH = '/vyzkousejte';

let cached: TrialCtaVariant | null = null;

function isVariant(v: unknown): v is TrialCtaVariant {
  return v === 'A' || v === 'B';
}

export function getTrialCtaVariant(): TrialCtaVariant {
  if (!AB_TRIAL_CTA_ACTIVE) return FORCED_AFTER_TEST;
  if (cached) return cached;
  if (typeof window === 'undefined') return 'A';
  let v: TrialCtaVariant | null = null;
  try {
    const forced = new URLSearchParams(window.location.search).get('ab_trial')?.toUpperCase();
    if (isVariant(forced)) v = forced;
  } catch { /* nic */ }
  if (!v) {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (isVariant(stored)) v = stored;
    } catch { /* nic */ }
  }
  if (!v) v = Math.random() < 0.5 ? 'A' : 'B';
  try { localStorage.setItem(STORAGE_KEY, v); } catch { /* bez úložiště platí varianta jen pro tuhle stránku */ }
  cached = v;
  return v;
}

/** Varianta B: místo dvou tlačítek jen jedno „Otevřít učebnice“. */
export function singleOpenCta(variant: TrialCtaVariant = getTrialCtaVariant()): boolean {
  return variant === 'B';
}

/** Kam vede fialové „Vyzkoušet zdarma“ (jen varianta A, nepřihlášený): ukázka aplikace. */
export function trialCtaHref(): string {
  return APP_PREVIEW_URL;
}

/** Kam vede oranžové „Otevřít učebnice“: přihlášený vždy do aplikace, nepřihlášený v B na formulář trialu. */
export function openCtaHref(loggedIn: boolean, variant: TrialCtaVariant = getTrialCtaVariant()): string {
  if (loggedIn) return APP_ENTRY_PATH;
  return singleOpenCta(variant) ? TRIAL_PATH : APP_ENTRY_PATH;
}

/** Zavolá se, když návštěvník tlačítko uvidí; do měření jde jednou za návštěvu. */
export function markTrialCtaExposure(track: (variant: TrialCtaVariant) => void): void {
  if (!AB_TRIAL_CTA_ACTIVE || typeof window === 'undefined') return;
  const variant = getTrialCtaVariant();
  try {
    if (sessionStorage.getItem(EXPOSURE_FLAG) === variant) return;
    sessionStorage.setItem(EXPOSURE_FLAG, variant);
  } catch { /* bez sessionStorage pošleme i tak */ }
  track(variant);
}
