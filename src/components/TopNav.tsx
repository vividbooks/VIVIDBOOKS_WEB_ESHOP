import { Phone } from 'lucide-react';
import { Link } from 'react-router';
import { useCart } from '../contexts/CartContext';
import { useEffect } from 'react';
import { getTrialCtaVariant, markTrialCtaExposure, openCtaHref, singleOpenCta, trialCtaHref } from '../lib/abTrialCta';
import { trackWebEvent } from '../utils/webAnalytics';
import { presenceFirstName, useVividbooksPresence } from '@/lib/vividbooksPresence';

const FF = { fontFamily: "'Fenomen Sans', sans-serif" } as const;

const BTN_BASE =
  "flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl font-['Fenomen_Sans',sans-serif] text-[14px] font-bold whitespace-nowrap transition-all hover:scale-[1.03] active:scale-[0.97]";

export function TopNav() {
  const { itemCount, toggleCart } = useCart();
  const presence = useVividbooksPresence();
  const presenceName = presenceFirstName(presence);
  // A/B test (15. 12. 2026): A = „Vyzkoušet zdarma“ + „Otevřít učebnice“, B = jen „Otevřít učebnice“
  // (nepřihlášený → formulář trialu). Viz lib/abTrialCta.
  const trialVariant = getTrialCtaVariant();
  const single = singleOpenCta(trialVariant);
  const openHref = openCtaHref(!!presenceName, trialVariant);
  const openGoesToTrial = !presenceName && single;
  const trackClick = (cta: string, to: string) =>
    trackWebEvent({ event: 'cta_click', path: window.location.pathname, props: { test: 'trial_cta', cta, to, place: 'nav' } });
  useEffect(() => {
    if (presenceName) return;
    markTrialCtaExposure((variant) =>
      trackWebEvent({ event: 'ab_exposure', path: window.location.pathname, props: { test: 'trial_cta', ab: variant, place: 'nav' } }),
    );
  }, [presenceName]);

  return (
    <nav className="hidden md:flex fixed top-0 left-[245px] right-0 z-[55] bg-white border-b border-gray-100 h-14 items-center px-8 select-none">
      <div className="flex items-center gap-4 mx-auto">
        <Link
          to="/kontakt"
          className="flex items-center gap-2 text-[#001161] font-['Fenomen_Sans',sans-serif] text-[14px] font-bold hover:text-[#ff6a35] transition-colors"
        >
          <Phone className="w-4 h-4" />
          <span>{'Zavolejte n\u00e1m: +420\u00a0602\u00a0227\u00a0674'}</span>
        </Link>

        <span className="w-px h-6 bg-[#001161]/10" />

        {/* Přihlášenému už zkoušku zdarma nenabízíme — pozná se podle presence cookie. */}
        {!presenceName && !single && (
          <a
            href={trialCtaHref()}
            onClick={() => trackClick('vyzkouset', 'ukazka')}
            className={`${BTN_BASE} bg-[#7C3AED] hover:bg-[#6D28D9] text-white shadow-sm`}
          >
            {'Vyzkou\u0161et zdarma'}
          </a>
        )}

        {itemCount > 0 && (
          <button
            type="button"
            onClick={toggleCart}
            className="flex items-center gap-2 px-4 py-2.5 rounded-[12px] bg-[#16a34a] hover:bg-[#15803d] text-white font-bold text-[14px] transition-all hover:scale-[1.03] active:scale-[0.97] shadow-[0_4px_14px_rgba(22,163,74,0.35)] cursor-pointer"
          >
            <svg className="w-[18px] h-[18px] shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2.5}
                d="M3 3h2l.4 2M7 13h10l4-10H5.4M7 13L5.4 5M7 13l-1.5 6h11M10 19a1 1 0 100 2 1 1 0 000-2zm7 0a1 1 0 100 2 1 1 0 000-2z"
              />
            </svg>
            <span style={FF}>{'Ko\u0161\u00edk'}</span>
            <span
              style={FF}
              className="w-5 h-5 rounded-full bg-white text-[#16a34a] text-[11px] font-bold flex items-center justify-center"
            >
              {itemCount}
            </span>
          </button>
        )}

        <Link
          to={openHref}
          {...(openGoesToTrial ? {} : { target: '_blank', rel: 'noopener noreferrer' })}
          onClick={() => trackClick('otevrit', openGoesToTrial ? 'formular' : 'aplikace')}
          title={presence?.school || undefined}
          className={`${BTN_BASE} bg-[#ff6a35] hover:bg-[#e8551f] text-white shadow-sm group`}
        >
          {presenceName ? `Otev\u0159\u00edt u\u010debnice jako ${presenceName}` : 'Otev\u0159\u00edt u\u010debnice'}
          <svg
            className="w-4 h-4 shrink-0 transition-transform group-hover:translate-x-0.5"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
          >
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M14 5l7 7m0 0l-7 7m7-7H3" />
          </svg>
        </Link>
      </div>
    </nav>
  );
}
