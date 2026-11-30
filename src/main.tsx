import { createRoot } from 'react-dom/client';
import { HelmetProvider } from 'react-helmet-async';
import App from './App.tsx';
import './index.css';
import { syncGoogleConsentFromStorage } from './lib/googleConsentMode';
import { installChunkLoadRecovery } from './utils/installChunkLoadRecovery';
import { installAdminWriteAuth } from './lib/installAdminWriteAuth';
import { isVividbooksRemovableCacheKey } from './utils/vividbooksLocalStoragePreserve';
import { captureMarketingTouchpoint } from './utils/marketingTouchpoints';
import { installCzechNbsp } from './utils/installCzechNbsp';
import { installPreviewApiProxy } from './utils/installPreviewApiProxy';

// Náhled na *.vercel.app: API přes stejný původ (CORS) — musí být před prvním fetchem.
installPreviewApiProxy();
syncGoogleConsentFromStorage();
installChunkLoadRecovery();
installAdminWriteAuth();
installCzechNbsp();

// Stará verze ukládala celý katalog do localStorage a vyčerpala kvótu — OAuth pak nemohl zapsat session.
// Pozor: nemazat košík, cookie consent, checkout adresy, DVPP identity (viz vividbooksLocalStoragePreserve).
if (typeof window !== 'undefined') {
  try {
    for (let i = window.localStorage.length - 1; i >= 0; i--) {
      const k = window.localStorage.key(i);
      if (k && isVividbooksRemovableCacheKey(k)) window.localStorage.removeItem(k);
    }
  } catch {
    /* ignore */
  }
}

// Zachytit click ID / UTM při prvním načtení (best-effort, nesmí blokovat render).
void captureMarketingTouchpoint();

createRoot(document.getElementById('root')!).render(
  <HelmetProvider>
    <App />
  </HelmetProvider>,
);
  