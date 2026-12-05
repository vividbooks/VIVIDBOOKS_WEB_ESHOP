/**
 * Akce „Pilotujte s námi“ — neveřejná stránka (noindex, nikde neodkázaná), adresa schválně těžko uhodnutelná.
 * Při změně adresy upravit i hlavičku X-Robots-Tag ve vercel.json.
 */
export const PILOT_PROGRAM_PATH = '/pilotujte-s-nami-r8w2qd';

/**
 * Kam se posílají přihlášky: cesta za `functions/v1/` webového Supabase. Funkce kabinet-trial
 * přihlášku přepošle do Kabinetu (registr_pilotovani_prihlasky), admin ji vidí v Mozku → Pilotování.
 * `null` = formulář nic neodesílá a jen ukáže, že jde o náhled.
 */
export const PILOT_SIGNUP_ENDPOINT: string | null = 'kabinet-trial/pilot-signup';
