/**
 * Náhled větve na Vercelu (*.vercel.app): naše API pouští CORS jen produkčnímu webu a localhostu,
 * takže přímá volání z náhledové adresy prohlížeč zablokuje (chyběly slidy z administrace, webináře, formuláře…).
 * Tady proto na náhledu přesměrujeme fetch na stejný původ — Vercel je přepošle dál (rewrites ve vercel.json):
 *   …supabase.co/functions/v1/…            → /api/edge/…   (funkce webu)
 *   …supabase.co/functions/v1/api/… (ultra) → /api/app/…    (API aplikace)
 * Na vividbooks.com ani na localhostu se nic nemění.
 */
import { projectId } from './supabase/info';

const WEB_FUNCTIONS = `https://${projectId}.supabase.co/functions/v1/`;
const APP_API = 'https://qypiuvqglsmxdsnyazih.supabase.co/functions/v1/api';

function rewrite(url: string): string {
  if (url.startsWith(WEB_FUNCTIONS)) return `/api/edge/${url.slice(WEB_FUNCTIONS.length)}`;
  if (url.startsWith(APP_API)) return `/api/app${url.slice(APP_API.length)}`;
  return url;
}

export function installPreviewApiProxy(): void {
  if (typeof window === 'undefined') return;
  if (!window.location.hostname.endsWith('.vercel.app')) return;
  const original = window.fetch.bind(window);
  window.fetch = (input: RequestInfo | URL, init?: RequestInit) => {
    try {
      if (typeof input === 'string') return original(rewrite(input), init);
      if (input instanceof URL) return original(rewrite(input.toString()), init);
      if (input instanceof Request) {
        const next = rewrite(input.url);
        if (next !== input.url) return original(new Request(next, input), init);
      }
    } catch {
      /* když přepis selže, pošleme požadavek beze změny */
    }
    return original(input as RequestInfo, init);
  };
}
