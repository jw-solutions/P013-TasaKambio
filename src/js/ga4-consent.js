/**
 * Integracion GA4 (G-ZPCTT7N91T) con consentimiento compartido (.jw-solutions.com).
 * Cero innerHTML, cero style inline, cero PII. Solo carga gtag tras consentimiento explicito.
 */

const GA_ID = 'G-ZPCTT7N91T';
const CONSENT_KEY = 'jw_cookie_consent';
let gaLoaded = false;

function readConsentCookie() {
  try {
    const parts = document.cookie ? document.cookie.split(';') : [];
    for (let i = 0; i < parts.length; i += 1) {
      const item = parts[i].trim();
      if (item.startsWith(`${CONSENT_KEY}=`)) {
        const val = decodeURIComponent(item.slice(CONSENT_KEY.length + 1));
        if (val === 'granted' || val === 'denied') return val;
      }
    }
  } catch (_) {
    /* cookies bloqueadas */
  }
  return null;
}

function getSharedDomain() {
  const host = (location.hostname || '').toLowerCase();
  const parts = host.split('.').filter(Boolean);
  if (parts.length >= 2 && host !== 'localhost' && !/^\d+\.\d+\.\d+\.\d+$/.test(host)) {
    return `.${parts.slice(-2).join('.')}`;
  }
  return '';
}

function writeConsentCookie(value) {
  try {
    const domain = getSharedDomain();
    let attrs = '; Max-Age=31536000; Path=/; SameSite=Lax';
    if (domain && location.protocol === 'https:') {
      attrs += `; Domain=${domain}; Secure`;
    } else if (location.protocol === 'https:') {
      attrs += '; Secure';
    }
    document.cookie = `${CONSENT_KEY}=${encodeURIComponent(value)}${attrs}`;
  } catch (_) {
    /* sin persistencia en cookie */
  }
}

export function readConsent() {
  const fromCookie = readConsentCookie();
  if (fromCookie) {
    try { localStorage.setItem(CONSENT_KEY, fromCookie); } catch (_) {}
    return fromCookie;
  }
  try {
    const saved = localStorage.getItem(CONSENT_KEY);
    if (saved === 'granted' || saved === 'denied') {
      writeConsentCookie(saved);
      return saved;
    }
  } catch (_) {
    /* almacenamiento bloqueado */
  }
  return null;
}

function removeGACookies() {
  const host = location.hostname || '';
  const shared = getSharedDomain();
  const domains = ['', host, `.${host}`];
  if (shared && !domains.includes(shared)) domains.push(shared);
  (document.cookie || '').split(';').forEach((raw) => {
    const name = raw.split('=')[0].trim();
    if (name === '_ga' || name === '_gid' || name === '_gat' || name.startsWith('_ga_')) {
      domains.forEach((d) => {
        document.cookie = `${name}=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/${d ? `; domain=${d}` : ''}`;
      });
    }
  });
}

function loadGA4() {
  window[`ga-disable-${GA_ID}`] = false;
  if (gaLoaded) return;
  gaLoaded = true;
  window.dataLayer = window.dataLayer || [];
  window.gtag = function gtag() { window.dataLayer.push(arguments); };
  const script = document.createElement('script');
  script.async = true;
  script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(GA_ID)}`;
  document.head.appendChild(script);
  window.gtag('js', new Date());
  window.gtag('config', GA_ID, { anonymize_ip: true });
}

export function applyConsent(value) {
  if (value !== 'granted' && value !== 'denied') return;
  writeConsentCookie(value);
  try { localStorage.setItem(CONSENT_KEY, value); } catch (_) {}
  if (value === 'granted') {
    loadGA4();
  } else {
    window[`ga-disable-${GA_ID}`] = true;
    removeGACookies();
  }
}

export function initGa4Consent() {
  const consent = readConsent();
  if (consent === 'granted') {
    loadGA4();
  } else {
    window[`ga-disable-${GA_ID}`] = true;
    if (consent === 'denied') removeGACookies();
  }
}
