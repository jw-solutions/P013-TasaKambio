/**
 * Módulo de carga y validación de configuración modular (site.config.json).
 * Desacopla dominio, estado de Compuerta de Marca, mercados, caché TTL y enlaces del ecosistema.
 */

const REQUIRED_EXCLUDED_SECTIONS = Object.freeze([
  'tasas-de-cambio-bcv-hoy',
  'comision-para-retiro-de-dolares-en-bancos'
]);

export function validateSiteConfig(cfg) {
  const errors = [];
  if (!cfg || typeof cfg !== 'object') {
    return ['Configuracion raiz invalida o vacia.'];
  }
  if (!cfg.brand || typeof cfg.brand.workingName !== 'string') {
    errors.push('Falta brand.workingName.');
  }
  if (!cfg.markets || !Array.isArray(cfg.markets.currencies) || cfg.markets.currencies.length < 2) {
    errors.push('markets.currencies debe contener al menos 2 monedas.');
  }
  if (!cfg.cache || typeof cfg.cache.ratesTtlMs !== 'number' || cfg.cache.ratesTtlMs < 60000) {
    errors.push('cache.ratesTtlMs debe ser un numero >= 60000 ms.');
  }
  if (!cfg.projection || typeof cfg.projection.disclaimer !== 'string' || cfg.projection.disclaimer.trim().length < 20) {
    errors.push('projection.disclaimer obligatorio.');
  }
  const excluded = Array.isArray(cfg.securityAndCompliance?.excludedSections)
    ? cfg.securityAndCompliance.excludedSections
    : [];
  for (const slug of REQUIRED_EXCLUDED_SECTIONS) {
    if (!excluded.includes(slug)) {
      errors.push(`Seccion prohibida ausente en excludedSections: ${slug}`);
    }
  }
  const networkItems = Array.isArray(cfg.ecosystemLinks?.networkItems)
    ? cfg.ecosystemLinks.networkItems
    : [];
  const selfProjectId = String(cfg.projectId || 'P013-TasaKambio');
  for (const item of networkItems) {
    if (String(item.id || '').toLowerCase().includes('segubot') || String(item.url || '').toLowerCase().includes('segubot')) {
      errors.push('P014-SeguBot esta estrictamente excluido de ecosystemLinks.networkItems.');
    }
    if (item.id === selfProjectId && item.showInFooter && !cfg.ecosystemLinks?.p013SelfActive) {
      errors.push(`${selfProjectId} no puede mostrarse activo mientras p013SelfActive sea false.`);
    }
  }
  return errors;
}

export function resolveCanonicalBaseUrl(cfg) {
  const domain = typeof cfg?.brand?.domain === 'string' ? cfg.brand.domain.trim() : '';
  if (domain) {
    const cleanDomain = domain.replace(/^https?:\/\//i, '').replace(/\/+$/, '');
    return `https://${cleanDomain}`;
  }
  const canonical = typeof cfg?.brand?.canonicalBaseUrl === 'string' ? cfg.brand.canonicalBaseUrl.trim() : '';
  if (!canonical) {
    throw new Error('Debe definirse brand.domain o brand.canonicalBaseUrl en site.config.json.');
  }
  return canonical.replace(/\/+$/, '');
}

export function resolvePostsOutputDir(cfg, postsCfg = null) {
  const raw = postsCfg?.outputDir || cfg?.posts?.outputDir || 'posts';
  return String(raw).replace(/^\/+|\/+$/g, '');
}

export async function loadBrowserSiteConfig(configUrl = './site.config.json') {
  const response = await fetch(configUrl, {
    headers: { Accept: 'application/json' },
    cache: 'default'
  });
  if (!response.ok) {
    throw new Error(`No se pudo cargar site.config.json (HTTP ${response.status}).`);
  }
  const cfg = await response.json();
  const errors = validateSiteConfig(cfg);
  if (errors.length > 0) {
    throw new Error(`site.config.json invalido: ${errors.join(' | ')}`);
  }
  return cfg;
}

export function getActiveCurrencies(cfg) {
  return (cfg?.markets?.currencies || []).filter((c) => c && c.enabled !== false);
}

export function getSafeNetworkItems(cfg) {
  const excludedIds = new Set((cfg?.ecosystemLinks?.excludedProjects || []).map((s) => String(s).toLowerCase()));
  const selfActive = Boolean(cfg?.ecosystemLinks?.p013SelfActive);
  const selfIdLower = String(cfg?.projectId || 'P013-TasaKambio').toLowerCase();
  return (cfg?.ecosystemLinks?.networkItems || []).filter((item) => {
    if (!item || !item.showInFooter) return false;
    const idLower = String(item.id || '').toLowerCase();
    const urlLower = String(item.url || '').toLowerCase();
    if (excludedIds.has(idLower) || idLower.includes('segubot') || urlLower.includes('segubot')) {
      return false;
    }
    if (idLower === selfIdLower && !selfActive) {
      return false;
    }
    if (!item.url || !/^https:\/\/[a-z0-9.-]+/i.test(item.url)) {
      return false;
    }
    return item.status === 'active';
  });
}
