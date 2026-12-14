import { useEffect, useRef } from 'react';
import { useLocation } from 'react-router';
import { COOKIE_CONSENT_CHANGED } from '@/lib/cookieConsentStorage';
import {
  clarityEvent,
  clarityUpgrade,
  isPrivatePath,
  onClarityRoute,
  setClarityTag,
  syncClarityWithConsent,
} from '@/lib/clarity';

const TRIAL_PATHS = new Set(['/vyzkousejte', '/vyzkousejte-kabinet']);
const UTM_KEYS = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content'] as const;

function isTrialCta(el: Element): boolean {
  const a = el.closest('a');
  const href = a?.getAttribute('href') || '';
  if (/\/vyzkousejte(?:$|[?#-])/.test(href)) return true;
  const text = (el.textContent || '').trim().toLowerCase();
  return text.length > 0 && text.length < 60 && /vyzkou[sš]/.test(text);
}

/**
 * Microsoft Clarity (T-534): načtení po souhlasu, značky stránky a zdroje,
 * vlastní události cesty na trial (klik na Vyzkoušet → příchod na /vyzkousejte).
 * Události formuláře (začal, chyba, odesláno) posílá TrialPage.
 */
export function ClarityBridge() {
  const location = useLocation();
  const prevPath = useRef<string | null>(null);

  useEffect(() => {
    syncClarityWithConsent();
    const onChanged = () => {
      syncClarityWithConsent();
      onClarityRoute(window.location.pathname);
    };
    window.addEventListener(COOKIE_CONSENT_CHANGED, onChanged);
    window.addEventListener('storage', onChanged);

    // Zdroj návštěvy z adresy (UTM) — jen jednou při vstupu.
    try {
      const p = new URLSearchParams(window.location.search);
      for (const k of UTM_KEYS) {
        const v = p.get(k);
        if (v) setClarityTag(k, v);
      }
      if (p.get('gclid') || p.get('gbraid') || p.get('wbraid')) setClarityTag('google_ads', 'ano');
      const ref = document.referrer ? new URL(document.referrer).hostname : '';
      if (ref && !ref.endsWith('vividbooks.com')) setClarityTag('odkud_web', ref);
    } catch {
      /* ignore */
    }

    const onClick = (e: MouseEvent) => {
      const t = e.target instanceof Element ? e.target.closest('a,button,[role="button"]') : null;
      if (!t || !isTrialCta(t)) return;
      const path = window.location.pathname;
      if (TRIAL_PATHS.has(path)) return; // tlačítka uvnitř formuláře trialu nepočítáme
      clarityEvent('klik_vyzkouset');
      setClarityTag('vyzkouset_odkud', path);
    };
    document.addEventListener('click', onClick, true);

    return () => {
      window.removeEventListener(COOKIE_CONSENT_CHANGED, onChanged);
      window.removeEventListener('storage', onChanged);
      document.removeEventListener('click', onClick, true);
    };
  }, []);

  useEffect(() => {
    const path = location.pathname;
    onClarityRoute(path);
    if (TRIAL_PATHS.has(path) && prevPath.current !== path) {
      clarityEvent('trial_stranka');
      clarityUpgrade('trial');
      if (prevPath.current && !isPrivatePath(prevPath.current)) setClarityTag('trial_predtim', prevPath.current);
    }
    prevPath.current = path;
  }, [location.pathname]);

  return null;
}
