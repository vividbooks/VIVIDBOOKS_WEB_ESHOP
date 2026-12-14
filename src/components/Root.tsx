import React, { useState, useEffect } from 'react';
import { Outlet, useNavigate, useLocation } from 'react-router';
import { Settings } from 'lucide-react';
import { Toaster } from 'sonner@2.0.3';
import { useProducts } from '../contexts/ProductsContext';
import { CartProvider } from '../contexts/CartContext';
import { BlogProvider } from '../contexts/BlogContext';
import { WebinarsProvider } from '../contexts/WebinarsContext';
import { NovinkyProvider } from '../contexts/NovinkyContext';
import { OrderNavProvider } from '../contexts/OrderNavContext';
import { DvppVideosProvider } from '../contexts/DvppVideosContext';
import { CartDrawer } from './checkout/CartDrawer';
import { AdminPanel } from './AdminPanel';
import { WebflowDebugPanel } from './WebflowDebugPanel';
import { PopupRenderer } from './PopupRenderer';
import { CookieConsentBar } from './CookieConsentBar';
import { GoogleConsentBridge } from './GoogleConsentBridge';
import { ClarityBridge } from './ClarityBridge';
import { WebflowLegacyRedirect } from './WebflowLegacyRedirect';
import { EshopHostRedirect } from './EshopHostRedirect';
import { IdentifiedWebEventTracker } from './IdentifiedWebEventTracker';
import { installWebAnalytics, trackPageView } from '../utils/webAnalytics';
import { jeNahledAsistenta } from '../utils/nahledAsistenta';

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  return null;
}

/** Anonymní měření chování (web_events) pro týdenní vyhodnocení marketingovým agentem. */
function WebAnalyticsTracker() {
  const { pathname } = useLocation();
  useEffect(() => {
    installWebAnalytics();
  }, []);
  useEffect(() => {
    trackPageView(pathname);
  }, [pathname]);
  return null;
}

function RootInner() {
  const { fetchProducts } = useProducts();
  const navigate = useNavigate();
  // Náhled v panelu Asistenta: bez lišty s cookies a vyskakovacích oken, jen obsah stránky.
  const nahled = jeNahledAsistenta();
  const showAdminAccess = typeof window !== 'undefined'
    && new URLSearchParams(window.location.search).get('admin') === 'true';

  return (
    <>
      <ScrollToTop />
      <IdentifiedWebEventTracker />
      <WebAnalyticsTracker />
      <EshopHostRedirect />
      <WebflowLegacyRedirect />
      <Toaster
        position="top-center"
        richColors
        toastOptions={{
          style: { fontFamily: "'Fenomen Sans', sans-serif", borderRadius: '999px' },
        }}
      />
      <WebflowDebugPanel />
      {showAdminAccess && (
        <button
          onClick={() => navigate('/admin')}
          className="fixed bottom-4 right-4 z-[200] bg-[#04036b] text-white p-3 rounded-full shadow-lg hover:bg-[#03025a] transition-colors opacity-50 hover:opacity-100"
          title="Admin"
        >
          <Settings className="size-5" />
        </button>
      )}
      <CartDrawer />
      {/* Popup Manager renderer */}
      {!nahled && <PopupRenderer />}
      {!nahled && <CookieConsentBar />}
      <GoogleConsentBridge />
      <ClarityBridge />
      <Outlet />
    </>
  );
}

export default function Root() {
  return (
    <CartProvider>
      <BlogProvider>
        <WebinarsProvider>
          <NovinkyProvider>
            <DvppVideosProvider>
              <OrderNavProvider>
                <RootInner />
              </OrderNavProvider>
            </DvppVideosProvider>
          </NovinkyProvider>
        </WebinarsProvider>
      </BlogProvider>
    </CartProvider>
  );
}