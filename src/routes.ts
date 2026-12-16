import type { ComponentType } from 'react';
import React from 'react';
import type { RouteObject } from 'react-router';
import { createBrowserRouter, Navigate, Outlet } from 'react-router';
import { ChunkLoadErrorFallback } from './components/ChunkLoadErrorFallback';
import { RouteErrorBoundary } from './components/RouteErrorBoundary';
import { RouteHydrateFallback } from './components/RouteHydrateFallback';
import Root from './components/Root';
import { NEW_HOMEPAGE_AT_ROOT, TEST_HOMEPAGE_PATH } from './config/testHomepage';
import { RELEASE_PLAN_PATH } from './config/releasePlan';
import { PILOT_PROGRAM_PATH } from './config/pilotProgram';
import { CAREER_PREVIEW_PATH, CAREER_PUBLIC, CAREER_PUBLIC_PATH } from './config/careerPreview';

/** React Router 7: u každé `lazy` routy doplnit hydrateFallbackElement. */
function withLazyHydrateFallbacks(nodes: RouteObject[]): RouteObject[] {
  return nodes.map((node) => {
    const patched: RouteObject = { ...node };
    if (node.lazy != null && patched.hydrateFallbackElement == null) {
      patched.hydrateFallbackElement = React.createElement(RouteHydrateFallback);
    }
    if (node.children?.length) {
      patched.children = withLazyHydrateFallbacks(node.children as RouteObject[]);
    }
    return patched;
  });
}

function formatLazyImportError(e: unknown): string {
  if (e instanceof Error) return `${e.message}${e.stack ? `\n\n${e.stack}` : ''}`;
  return String(e);
}

/** Default export → RouteObject.lazy */
function lazyDefault(importer: () => Promise<{ default: ComponentType<unknown> }>) {
  return async () => {
    try {
      const m = await importer();
      return { Component: m.default };
    } catch (e) {
      if (import.meta.env.DEV) console.error('[routes] lazy route import failed', e);
      else console.warn('[routes] lazy chunk failed (deploy / cache?)', e);
      const devDetail = import.meta.env.DEV ? formatLazyImportError(e) : undefined;
      const Comp = () => React.createElement(ChunkLoadErrorFallback, { devDetail });
      return { Component: Comp };
    }
  };
}

/** Pojmenovaný export → RouteObject.lazy */
function lazyNamed<T extends Record<string, ComponentType<unknown>>>(
  importer: () => Promise<T>,
  name: keyof T,
) {
  return async () => {
    try {
      const m = await importer();
      return { Component: m[name] };
    } catch (e) {
      if (import.meta.env.DEV) console.error('[routes] lazy route import failed', e);
      else console.warn('[routes] lazy chunk failed (deploy / cache?)', e);
      const devDetail = import.meta.env.DEV ? formatLazyImportError(e) : undefined;
      const Comp = () => React.createElement(ChunkLoadErrorFallback, { devDetail });
      return { Component: Comp };
    }
  };
}

export const router = createBrowserRouter(
  withLazyHydrateFallbacks([
    {
      element: React.createElement(Outlet),
      errorElement: React.createElement(RouteErrorBoundary),
      children: [
    {
      path: '/hub',
      lazy: lazyNamed(() => import('./components/AgentHubPage'), 'AgentHubPage'),
    },
    {
      path: '/assistant',
      lazy: lazyDefault(() => import('./components/VividAssistantShellPage')),
    },
    {
      path: '/asistent',
      lazy: lazyDefault(() => import('./components/VividAssistantShellPage')),
    },
    {
      /** Neveřejná objednávka pro distributory — mimo Root (bez katalogové navigace a košíku). */
      path: '/distributor',
      lazy: lazyNamed(() => import('./components/distributor/DistributorOrderPage'), 'DistributorOrderPage'),
    },
    {
      /** Delší varianta odkazu — ať fungují i dřív rozeslané adresy. */
      path: '/distributor/objednavka',
      lazy: lazyNamed(() => import('./components/distributor/DistributorOrderPage'), 'DistributorOrderPage'),
    },
    {
      path: '/',
      Component: Root,
      children: [
        {
          path: 'webinar/:id/live',
          lazy: lazyNamed(() => import('./components/WebinarLiveRoute'), 'WebinarLiveRoute'),
        },
        {
          path: 'dvpp-webinare',
          lazy: lazyNamed(() => import('./components/DvppLeadMagnetPage'), 'DvppLeadMagnetPage'),
        },
        {
          /** DVPP zdarma — knihovna pro sborovny (docs/dvpp). Session přihlášeného drží DvppRoot. */
          lazy: lazyDefault(() => import('./components/dvpp/DvppRoot')),
          children: [
            { path: 'knihovna', lazy: lazyNamed(() => import('./components/dvpp/DvppLibraryPage'), 'DvppLibraryPage') },
            { path: 'knihovna/prihlaseni', lazy: lazyNamed(() => import('./components/dvpp/DvppLoginPage'), 'DvppLoginPage') },
            { path: 'knihovna/zaznam/:id', lazy: lazyNamed(() => import('./components/dvpp/DvppPlayerPage'), 'DvppPlayerPage') },
            { path: 'sborovna', lazy: lazyNamed(() => import('./components/dvpp/DvppStaffroomPage'), 'DvppStaffroomPage') },
            { path: 'sborovna/letacek', lazy: lazyNamed(() => import('./components/dvpp/DvppLeafletPage'), 'DvppLeafletPage') },
            { path: 's/:code', lazy: lazyNamed(() => import('./components/dvpp/DvppJoinPage'), 'DvppJoinPage') },
            { path: 'pro-reditele', lazy: lazyNamed(() => import('./components/dvpp/DvppDirectorsPage'), 'DvppDirectorsPage') },
            { path: 'kviz', lazy: lazyNamed(() => import('./components/dvpp/DvppQuizPage'), 'DvppQuizPage') },
          ],
        },
        {
          path: 'app-uvod',
          lazy: lazyNamed(() => import('./components/AppUvodPage'), 'AppUvodPage'),
        },
        {
          path: 'kampane/matematika-2-stupen',
          lazy: lazyNamed(() => import('./components/MathCampaignLandingPage'), 'MathCampaignLandingPage'),
        },
        // Pilotáž matematiky stažena 30. 10. 2026 — staré adresy z mailingu a hero slidu vedou na úvod.
        ...['matematika-pilotovani', 'pilotaz', 'kampane/pilotaz-matematiky'].map((path) => ({
          path,
          Component: () => React.createElement(Navigate, { to: '/', replace: true }),
        })),
        ...['atlas-zdarma', 'kampane/atlas-zemepisu', 'atlas'].map((path) => ({
          path,
          lazy: lazyNamed(() => import('./components/AtlasZdarmaLandingPage'), 'AtlasZdarmaLandingPage'),
        })),
        // Písanka online → přístup za e-mail (T-573, naostro 16. 12. 2026). Stará neveřejná adresa -v5k8 zůstává
        // (stejná stránka, kanonická adresa /pisanka-zdarma), ať fungují odkazy z doby skrytého testu.
        ...['pisanka-zdarma', 'pisanka-zdarma-v5k8'].map((path) => ({
          path,
          lazy: lazyNamed(() => import('./components/PisankaZdarmaLandingPage'), 'PisankaZdarmaLandingPage'),
        })),
        // 5 datových hodin zeměpisu jsou od T-574 součástí /atlas-zdarma („Jak začít“); stará neveřejná adresa tam přesměruje i s utm.
        {
          path: 'zemepis-hodiny-k3p9',
          Component: () => React.createElement(Navigate, { to: { pathname: '/atlas-zdarma', search: window.location.search, hash: '#jak-zacit' }, replace: true }),
        },
        ...['poradim-se-s-ai', 'kampane/poradim-se-s-ai'].map((path) => ({
          path,
          lazy: lazyNamed(() => import('./components/PoradimSeSAiLandingPage'), 'PoradimSeSAiLandingPage'),
        })),
        {
          path: 'kampane/editor-sesitu',
          lazy: lazyNamed(() => import('./components/WorkbookEditorLandingPage'), 'WorkbookEditorLandingPage'),
        },
        {
          path: 'katalog',
          lazy: lazyNamed(() => import('./components/CatalogCleanPage'), 'Catalog2027Page'),
        },
        // Katalog na školní rok 2027/2028 (včetně novinek, které jsou v e-shopu zatím skryté).
        {
          path: 'katalog-2027-2028',
          lazy: lazyNamed(() => import('./components/CatalogCleanPage'), 'Catalog2027Page'),
        },
        // Neveřejná časová osa vydání nových titulů (noindex, nikde neodkázaná).
        {
          path: RELEASE_PLAN_PATH.slice(1),
          lazy: lazyNamed(() => import('./components/ReleasePlanPage'), 'ReleasePlanPage'),
        },
        // Neveřejná akce Pilotujte s námi (noindex, nikde neodkázaná, odesílání přihlášek vypnuté).
        {
          path: PILOT_PROGRAM_PATH.slice(1),
          lazy: lazyNamed(() => import('./components/PilotProgramPage'), 'PilotProgramPage'),
        },
        {
          lazy: lazyDefault(() => import('./components/CatalogLayout')),
          children: [
            NEW_HOMEPAGE_AT_ROOT
              ? {
                  index: true,
                  lazy: async () => {
                    const { default: CatalogGrid } = await import('./components/CatalogGrid');
                    return { Component: () => React.createElement(CatalogGrid, { variant: 'test' }) };
                  },
                }
              : { index: true, lazy: lazyDefault(() => import('./components/CatalogGrid')) },
            // Neveřejná testovací kopie homepage (noindex, nikde neodkázaná) — změny se zapínají přes variant="test".
            {
              path: TEST_HOMEPAGE_PATH.slice(1),
              lazy: async () => {
                const { default: CatalogGrid } = await import('./components/CatalogGrid');
                return { Component: () => React.createElement(CatalogGrid, { variant: 'test' }) };
              },
            },
            // Testovací stránka předmětu (dlaždice řad nahoře), jen z testovací homepage.
            {
              path: `${TEST_HOMEPAGE_PATH.slice(1)}/predmet/:slug`,
              lazy: async () => {
                const { SubjectPageRoute } = await import('./components/SubjectPageRoute');
                return { Component: () => React.createElement(SubjectPageRoute, { variant: 'test' }) };
              },
            },
            {
              path: 'predmet/:slug',
              // Na localhostu je nová verze celý web → stejná stránka jako z nové HP (jinak by menu a HP vedly jinam).
              lazy: async () => {
                const { SubjectPageRoute } = await import('./components/SubjectPageRoute');
                return { Component: () => React.createElement(SubjectPageRoute, { variant: NEW_HOMEPAGE_AT_ROOT ? 'test' : 'live' }) };
              },
            },
            {
              path: 'produkt/:id',
              lazy: lazyNamed(() => import('./components/ProductDetailRoute'), 'ProductDetailRoute'),
            },
            { path: 'balicek/:bundleId', lazy: lazyNamed(() => import('./components/BundlePage'), 'BundlePage') },
            { path: 'objednat', lazy: lazyNamed(() => import('./components/OrderPage'), 'OrderPage') },
            {
              path: 'pokladna',
              lazy: lazyNamed(() => import('./components/checkout/CheckoutPage'), 'CheckoutPage'),
            },
            {
              path: 'platit',
              lazy: lazyNamed(() => import('./components/checkout/ResumePaymentPage'), 'ResumePaymentPage'),
            },
            {
              path: 'objednavka/dekujeme',
              lazy: lazyNamed(() => import('./components/checkout/OrderConfirmationPage'), 'OrderConfirmationPage'),
            },
            {
              path: 'objednavka/sledovani',
              lazy: lazyNamed(() => import('./components/checkout/OrderTrackingPage'), 'OrderTrackingPage'),
            },
            { path: 'nove-rvp', lazy: lazyNamed(() => import('./components/NoveRvpPage'), 'NoveRvpPage') },
            { path: 'o-vividbooks', lazy: lazyNamed(() => import('./components/FaktaPage'), 'FaktaPage') },
            { path: 'webinare', lazy: lazyNamed(() => import('./components/WebinarsPage'), 'WebinarsPage') },
            {
              path: 'webinare/zaznam/:id',
              lazy: lazyNamed(() => import('./components/DvppVideoDetailPage'), 'DvppVideoDetailPage'),
            },
            {
              path: 'webinar/:id/dotaznik',
              lazy: lazyNamed(() => import('./components/WebinarSurveyRedirectRoute'), 'WebinarSurveyRedirectRoute'),
            },
            {
              path: 'webinar/:id/dvpp-dotaznik',
              lazy: lazyNamed(() => import('./components/WebinarDvppDotaznikRedirectRoute'), 'WebinarDvppDotaznikRedirectRoute'),
            },
            {
              // Znovuvydání certifikátu pro toho, kdo dotazník už vyplnil.
              path: 'webinar/:id/certifikat',
              lazy: lazyNamed(() => import('./components/WebinarCertificateReissueRoute'), 'WebinarCertificateReissueRoute'),
            },
            {
              // Certifikát ze školení pro školu — odkaz posílá obchodník z adminu.
              path: 'skoleni/certifikat/:token',
              lazy: lazyNamed(() => import('./components/skoleni/SkoleniCertifikatPage'), 'SkoleniCertifikatPage'),
            },
            {
              path: 'webinar-dotaznik-vysledky/:token',
              lazy: lazyNamed(() => import('./components/WebinarSurveyPublicResultsPage'), 'WebinarSurveyPublicResultsPage'),
            },
            {
              path: 'webinar/:id',
              lazy: lazyNamed(() => import('./components/WebinarDetailRoute'), 'WebinarDetailRoute'),
            },
            { path: 'blog', lazy: lazyNamed(() => import('./components/BlogPage'), 'BlogPage') },
            { path: 'blog/:slug', lazy: lazyNamed(() => import('./components/BlogDetailRoute'), 'BlogDetailRoute') },
            { path: 'novinky', lazy: lazyNamed(() => import('./components/NovinkyPage'), 'NovinkyPage') },
            {
              path: 'novinky/:slug',
              lazy: lazyNamed(() => import('./components/NovinkaDetailRoute'), 'NovinkaDetailRoute'),
            },
            { path: 'vyzkousejte', lazy: lazyNamed(() => import('./components/TrialPage'), 'TrialPage') },
            /** Stejná stránka, ale trial jde přes Kabinet — souběžně se starou cestou. */
            { path: 'vyzkousejte-kabinet', lazy: lazyNamed(() => import('./components/TrialPage'), 'TrialPage') },
            { path: 'studenti', lazy: lazyNamed(() => import('./components/StudentProgramPage'), 'StudentProgramPage') },
            {
              path: 'studenti/aktualizace',
              lazy: lazyNamed(() => import('./components/StudentProgramPage'), 'StudentProgramUpdatePage'),
            },
            {
              path: 'studenti/obnovit',
              lazy: lazyNamed(() => import('./components/StudentProgramPage'), 'StudentProgramRenewPage'),
            },
            { path: 'akce', lazy: lazyNamed(() => import('./components/AkcePage'), 'AkcePage') },
            {
              path: 'dalsi-produkty',
              lazy: lazyNamed(() => import('./components/OtherProductsPage'), 'OtherProductsPage'),
            },
            { path: 'aplikace', lazy: lazyNamed(() => import('./components/AplikacePage'), 'AplikacePage') },
            { path: 'aplikace/:funkce', lazy: lazyNamed(() => import('./components/AplikacePage'), 'ExtraFunkcePage') },
            {
              path: 'otevrit',
              lazy: lazyNamed(() => import('./components/OtevritAplikaciPage'), 'OtevritAplikaciPage'),
            },
            { path: 'vividboard', lazy: lazyNamed(() => import('./components/VividboardPage'), 'VividboardPage') },
            { path: 'kontakt', lazy: lazyNamed(() => import('./components/ContactPage'), 'ContactPage') },
            // Neveřejný náhled stránky Kontakt se sekcí Kariéra (noindex, nikde neodkázaný).
            {
              path: CAREER_PREVIEW_PATH.slice(1),
              lazy: async () => {
                const { ContactPage } = await import('./components/ContactPage');
                return { Component: () => React.createElement(ContactPage, { careerPreview: true }) };
              },
            },
            // Samostatná stránka jedné pozice (jde poslat jako odkaz). Neveřejná adresa platí vždy,
            // veřejná až po zveřejnění Kariéry.
            {
              path: `${CAREER_PREVIEW_PATH.slice(1)}/:positionId`,
              lazy: lazyDefault(() => import('./components/CareerPositionPage')),
            },
            ...(CAREER_PUBLIC
              ? [
                  {
                    path: `${CAREER_PUBLIC_PATH.slice(1)}/:positionId`,
                    lazy: lazyDefault(() => import('./components/CareerPositionPage')),
                  },
                ]
              : []),
            { path: 'odhlaseni-z-newsletteru', lazy: lazyNamed(() => import('./components/NewsletterUnsubscribePage'), 'NewsletterUnsubscribePage') },
            { path: '*', lazy: lazyNamed(() => import('./components/NotFound'), 'NotFound') },
          ],
        },
      ],
    },
    {
      path: '/admin',
      lazy: lazyDefault(() => import('./components/admin/AdminLayout')),
      children: [
        { index: true, lazy: lazyDefault(() => import('./components/admin/AdminDashboard')) },
        { path: 'blog', lazy: lazyDefault(() => import('./components/admin/BlogEditor')) },
        { path: 'novinky', lazy: lazyDefault(() => import('./components/admin/NovinkyEditor')) },
        {
          path: 'kolekce/:collection',
          lazy: lazyDefault(() => import('./components/admin/CollectionBrowser')),
        },
        { path: 'stranky', lazy: lazyDefault(() => import('./components/admin/FixedPagesManager')) },
        { path: 'migrace', lazy: lazyDefault(() => import('./components/admin/MigrationPage')) },
        {
          path: 'objednavky',
          lazy: lazyNamed(() => import('./components/admin/AdminOrdersPage'), 'AdminOrdersPage'),
        },
        {
          path: 'objednavky/:id',
          lazy: lazyNamed(() => import('./components/admin/AdminOrderDetailPage'), 'AdminOrderDetailPage'),
        },
        {
          path: 'analytika',
          lazy: lazyNamed(() => import('./components/admin/AdminAnalyticsPage'), 'AdminAnalyticsPage'),
        },
        { path: 'skoly', lazy: lazyDefault(() => import('./components/admin/AdminSchoolsPage')) },
        { path: 'sklad', lazy: lazyDefault(() => import('./components/admin/AdminStockPage')) },
        {
          path: 'alerty',
          lazy: lazyNamed(() => import('./components/admin/AdminOrderAlertsPage'), 'AdminOrderAlertsPage'),
        },
        { path: 'balicky', lazy: lazyDefault(() => import('./components/admin/ProductBundlesPage')) },
        {
          path: 'plakaty',
          lazy: lazyNamed(() => import('./components/admin/AdminPosterOrdersPage'), 'AdminPosterOrdersPage'),
        },
        { path: 'agent', lazy: lazyNamed(() => import('./components/admin/AdminAgentPage'), 'AdminAgentPage') },
        {
          path: 'visual-editor',
          lazy: lazyDefault(() => import('./components/admin/VisualEditorPage')),
        },
      ],
    },
    {
      path: '/marketing',
      lazy: lazyDefault(() => import('./components/admin/AdminLayout')),
      children: [
        {
          index: true,
          lazy: lazyDefault(() => import('./components/admin/MarketingDashboard')),
        },
        { path: 'dvpp', lazy: lazyDefault(() => import('./components/admin/DvppDashboardPage')) },
        {
          path: 'skoleni-certifikaty',
          lazy: lazyDefault(() => import('./components/admin/SkoleniCertifikatyAdminPage')),
        },
        { path: 'webinare', lazy: lazyDefault(() => import('./components/admin/AdminWebinarPanel')) },
        { path: 'emaily', lazy: lazyDefault(() => import('./components/admin/EmailBuilder')) },
        { path: 'kalendar', lazy: lazyDefault(() => import('./components/admin/MarketingCalendar')) },
        { path: 'galerie', lazy: lazyDefault(() => import('./components/admin/ImageGallery')) },
        { path: 'popupy', lazy: lazyDefault(() => import('./components/admin/PopupManager')) },
        {
          path: 'registrace',
          lazy: lazyDefault(() => import('./components/admin/WebinarRegistraceAdmin')),
        },
        {
          path: 'kontakty',
          lazy: lazyDefault(() => import('./components/admin/MarketingContactsPage')),
        },
        { path: 'skoly', lazy: lazyDefault(() => import('./components/admin/SchoolsUploadPage')) },
        { path: 'studenti', lazy: lazyDefault(() => import('./components/admin/StudentProgramAdminPage')) },
        {
          path: 'growth-agent',
          lazy: lazyDefault(() => import('./components/admin/GrowthAgentPage')),
        },
        {
          path: 'ads',
          lazy: lazyDefault(() => import('./components/admin/UnifiedMarketingPage')),
        },
        {
          path: 'google-ads',
          lazy: lazyDefault(() => import('./components/admin/GoogleAdsGrowthPage')),
        },
        {
          path: 'performance',
          lazy: lazyDefault(() => import('./components/admin/MarketingPerformancePage')),
        },
        {
          path: 'growth-proposals',
          lazy: lazyDefault(() => import('./components/admin/GrowthProposalsPage')),
        },
        {
          path: 'marketing-agent',
          lazy: lazyDefault(() => import('./components/admin/MarketingAgent')),
        },
        { path: 'seo-agent', lazy: lazyDefault(() => import('./components/admin/SeoAgent')) },
        { path: 'rag', lazy: lazyDefault(() => import('./components/admin/RagPage')) },
        {
          path: 'image-agent/referencni-styly',
          lazy: lazyDefault(() => import('./components/admin/ReferenceStylesSettingsPage')),
        },
        { path: 'image-agent', lazy: lazyDefault(() => import('./components/admin/ImageAgentPage')) },
      ],
    },
    {
      path: '/mailing',
      lazy: lazyDefault(() => import('./components/admin/AdminLayout')),
      children: [
        {
          index: true,
          Component: () => React.createElement(Navigate, { to: '/mailing/emaily', replace: true }),
        },
        { path: 'novy-email', lazy: lazyDefault(() => import('./components/admin/EmailBuilder')) },
        { path: 'emaily', lazy: lazyDefault(() => import('./components/admin/EmailBuilder')) },
        { path: 'audience', lazy: lazyDefault(() => import('./components/admin/MailingAudiencePage')) },
        { path: 'kampane', lazy: lazyDefault(() => import('./components/admin/MailingCampaignsPage')) },
        { path: 'automatizace', lazy: lazyDefault(() => import('./components/admin/MailingAutomationsPage')) },
      ],
    },
    ],
  },
  ]),
  { basename: import.meta.env.BASE_URL },
);
