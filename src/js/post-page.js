/**
 * Controlador ligero para paginas de guias estaticas (posts/<slug>/index.html).
 * Inicializa menu movil, tema, i18n en 7 idiomas y footer "+ jw-solutions".
 */

import { loadBrowserSiteConfig } from '../config/site-config.js';
import { renderNetworkFooter } from './network-footer.js';
import { initUiShell } from './ui-shell.js';
import { initI18n, t } from './i18n.js';
import { initGa4Consent } from './ga4-consent.js';
import { fetchSessionEntitlement, updateNavUserBadge } from './api-client.js';

async function initPostPage() {
  initUiShell();
  await initI18n();

  const footerRoot = document.getElementById('network-footer');
  if (footerRoot) {
    const cfg = await loadBrowserSiteConfig('../../site.config.json');
    renderNetworkFooter(footerRoot, cfg, { homeHref: '../../index.html' });
    let ent = await fetchSessionEntitlement(cfg);
    updateNavUserBadge(ent, t);
    window.addEventListener('rc:lang', () => {
      renderNetworkFooter(footerRoot, cfg, { homeHref: '../../index.html' });
      updateNavUserBadge(ent, t);
    });
  }
}

initPostPage().catch(() => {
  /* degradacion silenciosa en vista de lectura estatica */
});

initGa4Consent();
