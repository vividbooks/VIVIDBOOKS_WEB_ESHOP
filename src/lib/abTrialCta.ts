/**
 * A/B test tlačítka „Vyzkoušet zdarma“ v hlavičce a v mobilním menu (Vítek 15. 12. 2026).
 *
 *  - A = dnešní stav: tlačítko vede do 3minutové ukázky aplikace bez přihlášení,
 *  - B = tlačítko vede rovnou na formulář trialu /vyzkousejte.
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
import { APP_PREVIEW_URL } from '../config/publicUrls';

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

/** Kam vede „Vyzkoušet zdarma“ v hlavičce a v mobilním menu. */
export function trialCtaHref(variant: TrialCtaVariant = getTrialCtaVariant()): string {
  return variant === 'B' ? TRIAL_PATH : APP_PREVIEW_URL;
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
