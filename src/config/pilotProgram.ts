/**
 * Akce „Pilotujte s námi“ — neveřejná stránka (noindex, nikde neodkázaná), adresa schválně těžko uhodnutelná.
 * Při změně adresy upravit i hlavičku X-Robots-Tag ve vercel.json.
 */
export const PILOT_PROGRAM_PATH = '/pilotujte-s-nami-r8w2qd';

/**
 * Vypínač odesílání přihlášek. Dokud je `null`, formulář nic nikam neposílá a jen ukáže,
 * že jde o náhled. Až bude hotový serverový endpoint (zápis přihlášky + e-mail obchodu),
 * doplň sem jeho cestu za `make-server-93a20b6f/` (např. `'pilotujte-s-nami/prihlaska'`).
 */
export const PILOT_SIGNUP_ENDPOINT: string | null = null;
