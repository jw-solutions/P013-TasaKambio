/**
 * Internacionalizacion (i18n) nativa en 7 idiomas sin recarga para RateCents.
 * Idioma base 'es' embebido (0 descargas extra); 6 idiomas adicionales cargados bajo demanda (< 86 KB/idioma).
 * 0 innerHTML, 0 estilos inline.
 */

export const SUPPORTED_LANGS = Object.freeze(['es', 'en', 'pt-BR', 'pt-PT', 'fr', 'de', 'it']);

const STORAGE_PRIMARY = 'rc.ui_lang';
const STORAGE_ECOSYSTEM = 'jw_lang';

const INTL_LOCALE_MAP = Object.freeze({
  es: 'es-VE',
  en: 'en-US',
  'pt-BR': 'pt-BR',
  'pt-PT': 'pt-PT',
  fr: 'fr-FR',
  de: 'de-DE',
  it: 'it-IT'
});

export const BASE_ES = Object.freeze({
  'skip.main': 'Saltar al contenido principal',
  'nav.aria': 'Navegación principal',
  'nav.mobileAria': 'Menú de navegación móvil',
  'nav.menuToggle': 'Abrir menú de navegación',
  'nav.calculator': 'Calculadora',
  'nav.projection': 'Historial y Proyección X',
  'nav.guides': 'Guías',
  'nav.homeAria': 'RateCents Inicio',
  'nav.langLabel': 'Seleccionar idioma',
  'nav.themeToggle': 'Cambiar tema claro u oscuro',
  'brand.badgeCalc': 'Precisión al centavo',
  'brand.badgeProj': 'Proyección referencial',
  'brand.badgePosts': 'Guías',
  'calc.eyebrow': 'Conversión bidireccional multi-país',
  'calc.heading': 'Calculadora de cambio · Venezuela y LATAM/Europa',
  'calc.amountLabel': 'Monto',
  'calc.amountHelp': 'Acepta coma decimal (es-VE) o punto.',
  'calc.fromLabel': 'Moneda origen',
  'calc.toLabel': 'Moneda destino',
  'calc.veRefLabel': 'Referencia Venezuela (VES)',
  'calc.swapBtn': '⇄ Invertir',
  'calc.swapAria': 'Invertir moneda origen y destino',
  'calc.refreshBtn': 'Actualizar',
  'calc.resultEyebrow': 'Resultado estimado',
  'calc.invalidAmount': 'Ingresa un monto válido',
  'calc.loadingRate': 'Cargando tasa aplicada...',
  'calc.waitingTimestamp': 'Esperando marca de tiempo...',
  'calc.appliedRate': 'Tasa aplicada: 1 {from} = {rate} {to} (inversa: 1 {to} = {inverse} {from})',
  'calc.updatedLine': 'Actualizado: {time} · {source} · Caché: {cache}',
  'status.init': 'Iniciando...',
  'status.loading': 'Consultando tasas...',
  'status.live': 'Datos en vivo',
  'status.fallback': 'Modo referencia local',
  'status.error': 'Error de inicialización: {msg}',
  'source.live': 'Fuente en vivo',
  'source.fallback': 'Referencia local (fallback)',
  'veRefs.eyebrow': 'Referencias activas Venezuela',
  'veRefs.heading': 'Tasas de referencia configuradas',
  'veRefs.cardMeta': '1 {currency} · {state}',
  'veRefs.liveTag': 'En vivo',
  'veRefs.fallbackTag': 'Referencia fallback',
  'trend.eyebrow': 'Historial y tendencia',
  'trend.heading': 'Vista resumida (30 días + horizonte referencial)',
  'trend.toggle': 'Mostrar u ocultar resumen de tendencia',
  'trend.openProjection': 'Abrir proyección a fecha X',
  'trend.chartAria': 'Tendencia histórica 30 días y proyección a {days} días para USD/VES',
  'guides.eyebrow': 'Guías y recursos del ecosistema',
  'guides.heading': 'Artículos prácticos de tesorería y calidad técnica',
  'guides.toggle': 'Mostrar u ocultar guías recientes',
  'guides.post1Title': 'Control de flujo multimoneda en PYMEs sin sobrecargar planillas',
  'guides.post2Title': 'Por qué estandarizar código DAX, SQL y Python acelera reportes financieros',
  'guides.readMore': 'Leer guía →',
  'proj.eyebrow': 'Análisis ligero en cliente',
  'proj.heading': 'Historial y Proyección a Fecha Futura X',
  'proj.refLabel': 'Referencia cambiaria',
  'proj.dateLabel': 'Fecha futura objetivo (X)',
  'proj.chartAria': 'Serie histórica y escenarios de proyección hacia {date}',
  'proj.scConservative': 'Escenario Conservador',
  'proj.scConservativeNote': 'Banda inferior (-0.85σ)',
  'proj.scBase': 'Escenario Base',
  'proj.scBaseNote': 'Tendencia amortiguada ({sign}{pct}%)',
  'proj.scOptimistic': 'Escenario Superior',
  'proj.scOptimisticNote': 'Banda superior (+0.85σ)',
  'proj.narrativeEyebrow': 'Capa narrativa desacoplada del modelo',
  'proj.narrativeHeading': 'Lectura e interpretación de escenarios',
  'proj.narrativeToggle': 'Mostrar u ocultar lectura metodológica',
  'proj.tableEyebrow': 'Trayectoria por hitos',
  'proj.tableHeading': 'Tabla de escenarios hacia fecha X',
  'proj.tableToggle': 'Mostrar u ocultar tabla detallada de hitos',
  'proj.colDate': 'Fecha',
  'proj.colHorizon': 'Horizonte',
  'proj.colConservative': 'Conservador',
  'proj.colBase': 'Base',
  'proj.colOptimistic': 'Superior',
  'proj.loadError': 'Error cargando proyección: {msg}',
  'proj.disclaimer': 'Aviso informativo: las proyecciones y escenarios a fecha futura son estimaciones estadísticas basadas en datos históricos de referencia. No constituyen asesoría financiera, recomendación de inversión ni garantía de tasa futura.',
  'narr.dirUp': 'ascendente',
  'narr.dirDown': 'descendente',
  'narr.dirFlat': 'estable',
  'narr.headline': 'Escenario referencial {pair} hacia {date} (+{days} días)',
  'narr.summary': 'Partiendo de {lastRate} ({lastDate}), la tendencia histórica reciente luce {dir}. El escenario base estima {base} ({sign}{pct}% frente a la última observación).',
  'narr.band': 'Rango referencial estimado: Conservador {conservative} — Superior {optimistic} (volatilidad diaria observada: {vol}%).',
  'narr.method': 'Cálculo determinista en cliente sobre serie histórica con amortiguación exponencial de tendencia y bandas simétricas de dispersión.',
  'footer.aria': 'Ecosistema JW Solutions',
  'footer.titleAria': 'Más sitios de jw-solutions',
  'footer.subtitle': 'Sitios y herramientas activas del ecosistema JW Solutions.',
  'footer.tag.hub': 'Hub',
  'footer.tag.academy': 'Academia',
  'footer.tag.tool': 'Herramienta',
  'footer.tag.calculator': 'Calculadora',
  'footer.desc.jw-solutions': 'Portal central de arquitectura, soluciones digitales y productos web.',
  'footer.desc.codelabstudio': 'Rutas prácticas de desarrollo, laboratorios guiados y tips semanales.',
  'footer.desc.code-formatter': 'Formateador, validador y limpiador de código multi-lenguaje en cliente.',
  'footer.desc.ratecents': 'Calculadora cambiaria rápida y comparador de tasas en tiempo real.',
  'footer.copyright': '© 2026 {brand}',
  'plans.eyebrow': 'Nivelación transparente',
  'plans.heading': 'Plan Básico ($0) vs. Plan Pro (Pases 30d / 90d / 365d + Trial 7d)',
  'plans.toggle': 'Ver comparativa de planes',
  'plans.basicTitle': 'Plan Básico ($0)',
  'plans.basicBadge': 'Siempre gratis',
  'plans.basicFeat1': 'Calculadora bidireccional completa (VES, USD, EUR, COP, CLP, PEN).',
  'plans.basicFeat2': 'Caché offline resiliente en tu dispositivo sin registro obligatorio.',
  'plans.basicFeat3': 'Resumen de tendencia y proyección referencial básica a fecha X.',
  'plans.proTitle': 'Plan Pro',
  'plans.proBadge': 'Trial 7 días · Prepago',
  'plans.proFeat1': 'Alertas de tasa objetivo configurables y sincronizadas.',
  'plans.proFeat2': 'Historial extendido (> 30 días) y pares favoritos multi-dispositivo.',
  'plans.proFeat3': 'Exportación limpia (CSV / JSON) de conversiones y escenarios.',
  'plans.ctaTrial': 'Probar 7 días o elegir pase',
  'plans.projProCta': 'Historial extendido y CSV (Pro)',
  'plans.badgeTrial': 'Trial 7d',
  'plans.badgePro': 'Pro',
  'pro.dialogTitle': 'RateCents Pro — Pases prepago y Trial 7 días',
  'pro.closeAria': 'Cerrar ventana',
  'pro.dialogLead': 'Sin renovación automática sorpresa. La calculadora base sigue 100 % operativa offline en Plan Básico ($0).',
  'pro.passGroupAria': 'Seleccionar duración del pase',
  'pro.pass30d': 'Pase 30d',
  'pro.pass90d': 'Pase 90d',
  'pro.pass365d': 'Pase 365d',
  'pro.btnStartTrial': 'Activar Trial 7 días',
  'pro.btnCheckout': 'Continuar con pase',
  'pro.btnCopySummary': 'Copiar resumen',
  'pro.statusOfflineHint': 'Modo local activo: conecta tu cuenta en api.jw-solutions.com para sincronizar Pro.',
  'pro.statusConnecting': 'Conectando con api.jw-solutions.com...',
  'pro.statusTrialActive': 'Trial Pro de 7 días activado correctamente.',
  'pro.statusAuthRequired': 'Inicia sesión en JW Solutions para activar Trial o pases Pro.',
  'pro.statusCheckoutReady': 'Orden de pase {pass} lista para completar.',
  'pro.statusOfflineFallback': 'API sin conexión o sin sesión activa: sigues operando en Plan Básico ($0) local sin interrupciones.',
  'pro.statusActivePlan': 'Tu acceso RateCents Pro está activo y sincronizado.',
  'pro.copyOk': 'Resumen copiado al portapapeles.',
  'pro.copyFail': 'No se pudo copiar automáticamente.',
  'calc.quickAmountsAria': 'Montos rápidos',
  'calc.copySummaryBtn': 'Copiar resumen',
  'calc.copyOk': 'Resumen copiado al portapapeles.',
  'calc.copyFail': 'No se pudo copiar automáticamente.',
  'calc.copySummaryTemplate': '{amount} {from} → {converted} {to} | Tasa aplicada: 1 {from} = {rate} {to} | {source} · {time} | {domain}',
  'calc.spreadPill': 'Brecha BCV vs. mercado: {sign}{pct} %',
  'proj.vol.low': 'Estable · Volatilidad diaria {daily} % (anualizada {annual} %)',
  'proj.vol.moderate': 'Volatilidad Moderada · Volatilidad diaria {daily} % (anualizada {annual} %)',
  'proj.vol.high': 'Alta Volatilidad · Volatilidad diaria {daily} % (anualizada {annual} %)',
  'chart.hint': 'Pasa el puntero o enfoca un punto del gráfico para ver fecha y valores exactos.',
  'chart.historyPoint': '{date} · Referencia observada: {rate} VES',
  'chart.projPoint': '{date} (+{days}d) · Conservador: {conservative} | Base: {base} | Optimista: {optimistic} VES',
  'chart.pointAriaHistory': 'Dato histórico {date}: {rate} VES',
  'chart.pointAriaProj': 'Proyección {date} (+{days} días): Conservador {conservative}, Base {base}, Optimista {optimistic} VES',
  'widgetGen.eyebrow': 'Integración para sitios y blogs',
  'widgetGen.heading': 'Generador de Widget embebible (iframe)',
  'widgetGen.toggle': 'Mostrar u ocultar código embebible',
  'widgetGen.lead': 'Incrusta el conversor ligero de RateCents en tu sitio web o blog sin afectar el rendimiento.',
  'widgetGen.fromLabel': 'Moneda origen',
  'widgetGen.toLabel': 'Moneda destino',
  'widgetGen.amountLabel': 'Monto inicial',
  'widgetGen.codeLabel': 'Código HTML listo para pegar',
  'widgetGen.copyBtn': 'Copiar código iframe',
  'widgetGen.previewBtn': 'Abrir vista previa',
  'widgetGen.copyOk': 'Código iframe copiado al portapapeles.',
  'widgetGen.copyFail': 'No se pudo copiar el código automáticamente.',
  'plans.trialLabel': 'Trial 7d',
  'pro.channelGroupAria': 'Seleccionar modalidad de pago',
  'pro.chBinance': 'Binance Pay / P2P (USDT)',
  'pro.chPaypal': 'PayPal / Tarjeta Internacional (USD)',
  'pro.chCrypto': 'Cripto Multi-Wallet',
  'pro.logoutBtn': 'Cerrar sesión',
  'pro.sessionActiveLabel': 'Sesión activa',
  'pro.authTabLogin': 'Iniciar sesión',
  'pro.authTabRegister': 'Crear cuenta',
  'pro.authEmailPlaceholder': 'Correo electrónico',
  'pro.authPassPlaceholder': 'Contraseña (10+ caracteres)',
  'pro.authSubmitLogin': 'Iniciar sesión',
  'pro.authSubmitRegister': 'Crear cuenta y activar',
  'pro.authInvalid': 'Verifica tu correo y usa una contraseña válida (10+ caracteres al registrarte).',
  'pro.authSuccess': 'Sesión iniciada correctamente.',
  'pro.authExists': 'Ya existe una cuenta con ese correo. Inicia sesión.',
  'pro.authInvalidCreds': 'Correo o contraseña incorrectos.',
  'pro.statusTrialUsed': 'Esta cuenta o dispositivo ya utilizó el bono Trial de 7 días.',
  'pro.statusChannelUnavailable': 'Este canal de pago no está habilitado en este momento.',
  'pro.statusOrderPaid': '¡Pago confirmado! Tu pase Pro ya está activo.',
  'pro.statusOrderPending': 'Orden pendiente de confirmación. Vuelve a verificar en unos instantes.',
  'pro.orderCodeLabel': 'Orden:',
  'pro.orderAmountLabel': 'Total:',
  'pro.openCheckoutBtn': 'Abrir checkout seguro ↗',
  'pro.verifyOrderBtn': 'Verificar pago',
  'pro.binanceUidLabel': 'UID Binance',
  'pro.paypalHint': 'Completa el pago en la nueva pestaña y pulsa «Verificar pago».',
  'pro.txidPlaceholder': 'TxID de Binance (6–80 caracteres)',
  'pro.txidSubmit': 'Reportar TxID',
  'pro.txidInvalid': 'Ingresa un TxID válido (6 a 80 caracteres alfanuméricos).',
  'pro.txidReported': 'TxID registrado para verificación automática.',
  'pro.orderExpired': 'La orden expiró. Genera una nueva orden de pase.',
  'veRefs.shortBcv': 'BCV',
  'veRefs.shortMarket': 'Mercado',
  'veRefs.shortAvg': 'Promedio',
  'veRefs.shortEurBcv': 'EUR BCV',
  'calc.shareOrCopyBtn': 'Compartir / Copiar resumen',
  'calc.shareOk': 'Resumen compartido.',
  'posts.backToCalc': '← Volver a la calculadora RateCents',
  'posts.relatedEyebrow': 'Continuar leyendo',
  'posts.relatedHeading': 'Más guías y análisis publicados',
  'pwa.installBtn': 'Instalar App',
  'pwa.dialogTitle': 'Agregar RateCents a tu pantalla de inicio',
  'pwa.dialogLead': 'Abre RateCents en modo compacto instantáneo sin barra del navegador, incluso con conexión inestable.',
  'pwa.step1': '1. Toca el botón Compartir (⬆) o el menú (⋮) en tu navegador.',
  'pwa.step2': '2. Selecciona «Agregar a pantalla de inicio» y confirma.',
  'compact.toggleAria': 'Activar vista compacta',
  'compact.exitAria': 'Salir de vista compacta',
  'compact.navProj': 'Proyección X',
  'compact.navPro': 'Planes Pro',
  'compact.navFull': 'Vista completa',
  'pin.pinBtn': '📌 Anclar par',
  'pin.pinnedBtn': '📌 Par anclado',
  'pin.jumpBtn': '📌 Acceso rápido: {amount} {from} → {to}',
  'pin.pinnedStatus': 'Acceso rápido fijado: {from} → {to}.',
  'pin.unpinnedStatus': 'Acceso rápido desanclado.',
  'pin.restoredStatus': 'Acceso rápido cargado: {from} → {to}.'
});

const dictCache = new Map([['es', BASE_ES]]);
let currentLang = 'es';

export function normalizeLang(raw) {
  if (!raw || typeof raw !== 'string') return null;
  const cleaned = raw.trim().replace(/_/g, '-');
  if (!cleaned) return null;
  const lower = cleaned.toLowerCase();
  if (lower === 'pt-br' || lower.startsWith('pt-br')) return 'pt-BR';
  if (lower === 'pt-pt' || lower.startsWith('pt-pt')) return 'pt-PT';
  if (lower === 'pt') return 'pt-BR';
  const base = lower.split('-')[0];
  if (SUPPORTED_LANGS.includes(base)) return base;
  return null;
}

export function resolveLang({
  search = typeof location !== 'undefined' ? location.search : '',
  storage = typeof localStorage !== 'undefined' ? localStorage : null,
  navigatorLanguage = typeof navigator !== 'undefined' ? navigator.language : ''
} = {}) {
  try {
    const param = new URLSearchParams(search).get('lang');
    const fromUrl = normalizeLang(param);
    if (fromUrl) return fromUrl;
  } catch {
    /* ignore */
  }

  if (storage) {
    try {
      const fromOwn = normalizeLang(storage.getItem(STORAGE_PRIMARY));
      if (fromOwn) return fromOwn;
      const fromEco = normalizeLang(storage.getItem(STORAGE_ECOSYSTEM));
      if (fromEco) return fromEco;
    } catch {
      /* ignore */
    }
  }

  const fromNav = normalizeLang(navigatorLanguage);
  if (fromNav) return fromNav;
  return 'es';
}

export function getCurrentLang() {
  return currentLang;
}

export function getIntlLocale(lang = currentLang) {
  return INTL_LOCALE_MAP[lang] || 'es-VE';
}

export function t(key, vars = {}, lang = currentLang) {
  const dict = dictCache.get(lang) || BASE_ES;
  const template = dict[key] ?? BASE_ES[key] ?? key;
  if (!vars || typeof vars !== 'object') return template;
  return String(template).replace(/\{([a-zA-Z0-9_]+)\}/g, (_, k) =>
    vars[k] !== undefined && vars[k] !== null ? String(vars[k]) : `{${k}}`
  );
}

export async function loadLanguageDict(lang, fetchFn = typeof fetch !== 'undefined' ? fetch : null) {
  const safeLang = normalizeLang(lang) || 'es';
  if (dictCache.has(safeLang)) return dictCache.get(safeLang);
  if (!fetchFn) return BASE_ES;

  const url = new URL(`../../data/i18n/${safeLang}.json`, import.meta.url);
  const res = await fetchFn(url, { headers: { Accept: 'application/json' } });
  if (!res.ok) {
    throw new Error(`No se pudo cargar diccionario i18n ${safeLang} (HTTP ${res.status}).`);
  }
  const parsed = await res.json();
  const merged = Object.freeze({ ...BASE_ES, ...parsed });
  dictCache.set(safeLang, merged);
  return merged;
}

export function applyTranslations(root = document, lang = currentLang) {
  if (!root || typeof root.querySelectorAll !== 'function') return;

  for (const node of root.querySelectorAll('[data-i18n]')) {
    const key = node.getAttribute('data-i18n');
    if (key) node.textContent = t(key, {}, lang);
  }
  for (const node of root.querySelectorAll('[data-i18n-aria]')) {
    const key = node.getAttribute('data-i18n-aria');
    if (key) node.setAttribute('aria-label', t(key, {}, lang));
  }
  for (const node of root.querySelectorAll('[data-i18n-placeholder]')) {
    const key = node.getAttribute('data-i18n-placeholder');
    if (key) node.setAttribute('placeholder', t(key, {}, lang));
  }
  for (const node of root.querySelectorAll('[data-i18n-title]')) {
    const key = node.getAttribute('data-i18n-title');
    if (key) node.setAttribute('title', t(key, {}, lang));
  }
}

function syncUrlLang(lang) {
  if (typeof window === 'undefined' || !window.history?.replaceState) return;
  try {
    const url = new URL(window.location.href);
    if (lang === 'es') {
      url.searchParams.delete('lang');
    } else {
      url.searchParams.set('lang', lang);
    }
    window.history.replaceState({}, '', `${url.pathname}${url.search}${url.hash}`);
  } catch {
    /* ignore */
  }
}

export async function setLanguage(lang, { persist = true, updateUrl = true } = {}) {
  const target = normalizeLang(lang) || 'es';
  try {
    await loadLanguageDict(target);
  } catch {
    currentLang = 'es';
    applyTranslations(document, 'es');
    return 'es';
  }

  currentLang = target;
  if (typeof document !== 'undefined') {
    document.documentElement.lang = target;
    applyTranslations(document, target);
    const select = document.getElementById('rc-ui-lang');
    if (select && select.value !== target) {
      select.value = target;
    }
  }
  if (persist && typeof localStorage !== 'undefined') {
    try {
      localStorage.setItem(STORAGE_PRIMARY, target);
      localStorage.setItem(STORAGE_ECOSYSTEM, target);
    } catch {
      /* ignore */
    }
  }
  if (updateUrl) {
    syncUrlLang(target);
  }
  if (typeof window !== 'undefined' && typeof CustomEvent === 'function') {
    window.dispatchEvent(new CustomEvent('rc:lang', { detail: { lang: target } }));
  }
  return target;
}

export async function initI18n() {
  const initial = resolveLang();
  const select = typeof document !== 'undefined' ? document.getElementById('rc-ui-lang') : null;
  if (select) {
    select.value = initial;
    select.addEventListener('change', () => {
      setLanguage(select.value);
    });
  }
  await setLanguage(initial, { persist: false, updateUrl: false });
  return initial;
}
