#!/usr/bin/env node
/**
 * Compilador estatico idempotente de articulos (posts/) para P013-TasaKambio.
 * - Cero dependencias externas (Node >= 18).
 * - Cero carga de RAM residente en VPS (genera HTML estatico puro).
 * - Valida canonical, ausencia de PII/secretos, 0 marcadores sin resolver y exclusion de slugs prohibidos.
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ROOT, SLUG_RE, EXCLUDED_SLUGS, registerCompiled } from './posts-manifest.js';
import { resolveCanonicalBaseUrl, resolvePostsOutputDir } from '../src/config/site-config.js';

const SECRET_OR_PII_PATTERNS = [
  /\bAIza[0-9A-Za-z_-]{35}\b/,
  /\bsk-[0-9A-Za-z]{20,}\b/,
  /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/i,
  /\b(?:V|E|J|G)-\d{6,9}\b/
];

export function escapeHtml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function scanForSecretsOrPii(text) {
  const hits = [];
  for (const re of SECRET_OR_PII_PATTERNS) {
    if (re.test(text)) hits.push(re.source);
  }
  return hits;
}

export function validatePostSource(post) {
  const errors = [];
  if (!post || typeof post !== 'object') return ['Fuente de post invalida.'];
  if (!SLUG_RE.test(post.slug || '')) errors.push(`Slug invalido: ${post.slug}`);
  if (EXCLUDED_SLUGS.includes(post.slug)) errors.push(`Slug prohibido: ${post.slug}`);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(post.date || '')) errors.push('Fecha invalida (esperado YYYY-MM-DD).');
  if (typeof post.title !== 'string' || !post.title.trim()) errors.push('Falta title.');
  if (typeof post.description !== 'string' || !post.description.trim()) errors.push('Falta description.');
  if (typeof post.tag !== 'string' || !post.tag.trim()) errors.push('Falta tag.');
  if (String(post.project_ref || '').toLowerCase().includes('segubot')) {
    errors.push('Referencia prohibida a P014-SeguBot.');
  }
  if (!Array.isArray(post.body) || post.body.length === 0) {
    errors.push('body debe contener al menos una seccion.');
  }
  const serialized = JSON.stringify(post);
  if (scanForSecretsOrPii(serialized).length > 0) {
    errors.push('Detectado posible secreto o PII en el contenido del articulo.');
  }
  return errors;
}

export function renderPostHtml(post, template, siteConfig, postsConfig = null) {
  const baseUrl = resolveCanonicalBaseUrl(siteConfig);
  const outDirSegment = resolvePostsOutputDir(siteConfig, postsConfig);
  const canonicalUrl = `${baseUrl}/${outDirSegment}/${post.slug}/`;
  const bodyHtml = post.body
    .map((sec) => {
      const parts = [];
      if (sec.h) parts.push(`        <h2>${escapeHtml(sec.h)}</h2>`);
      if (Array.isArray(sec.p)) {
        for (const p of sec.p) parts.push(`        <p>${escapeHtml(p)}</p>`);
      }
      if (Array.isArray(sec.ul)) {
        const items = sec.ul.map((li) => `<li>${escapeHtml(li)}</li>`).join('');
        parts.push(`        <ul>${items}</ul>`);
      }
      return parts.join('\n');
    })
    .join('\n');

  const tokens = {
    TITLE: escapeHtml(post.title),
    DESCRIPTION: escapeHtml(post.description),
    CANONICAL_URL: escapeHtml(canonicalUrl),
    OG_IMAGE_URL: escapeHtml(`${baseUrl}/assets/brand/og-default.png`),
    BRAND_NAME: escapeHtml(siteConfig.brand?.workingName || siteConfig.projectId || 'P013'),
    TAG: escapeHtml(post.tag),
    DATE_LABEL: escapeHtml(post.date),
    BODY_HTML: bodyHtml
  };

  const rendered = template.replace(/\{\{([A-Z_]+)\}\}/g, (_, key) => {
    if (!(key in tokens)) throw new Error(`Marcador desconocido en plantilla: ${key}`);
    return tokens[key];
  });

  if (/\{\{[A-Z_]+\}\}/.test(rendered)) {
    throw new Error('Quedaron marcadores sin resolver en el HTML compilado.');
  }
  return rendered;
}

export function compileAllPosts({ rootDir = ROOT } = {}) {
  const siteConfig = JSON.parse(fs.readFileSync(path.join(rootDir, 'site.config.json'), 'utf8'));
  const postsConfigPath = path.join(rootDir, siteConfig.posts?.configPath || path.join('content', 'posts-config.json'));
  const postsConfig = fs.existsSync(postsConfigPath)
    ? JSON.parse(fs.readFileSync(postsConfigPath, 'utf8'))
    : {};
  const template = fs.readFileSync(path.join(rootDir, 'content', 'templates', 'post.template.html'), 'utf8');
  const sourcesDir = path.join(rootDir, postsConfig.sourcesDir || path.join('content', 'posts'));
  const outputDirSegment = resolvePostsOutputDir(siteConfig, postsConfig);
  const outRoot = path.join(rootDir, outputDirSegment);
  const manifestPath = path.join(rootDir, postsConfig.manifestPath || siteConfig.posts?.manifestPath || path.join('content', 'posts-manifest.json'));
  const canonicalBaseUrl = resolveCanonicalBaseUrl(siteConfig);

  if (!fs.existsSync(sourcesDir)) return [];

  const compiled = [];
  const files = fs.readdirSync(sourcesDir).filter((f) => f.endsWith('.json')).sort();
  for (const file of files) {
    const post = JSON.parse(fs.readFileSync(path.join(sourcesDir, file), 'utf8'));
    const errors = validatePostSource(post);
    if (errors.length > 0) {
      throw new Error(`${file}: ${errors.join(' | ')}`);
    }
    const html = renderPostHtml(post, template, siteConfig, postsConfig);
    const outDir = path.join(outRoot, post.slug);
    fs.mkdirSync(outDir, { recursive: true });
    fs.writeFileSync(path.join(outDir, 'index.html'), html, 'utf8');
    registerCompiled(
      {
        slug: post.slug,
        dateIso: post.date,
        canonicalBaseUrl,
        projectRef: post.project_ref,
        outputDir: outputDirSegment
      },
      manifestPath
    );
    compiled.push(post.slug);
  }
  return compiled;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const list = compileAllPosts();
    console.log(`POSTS COMPILADOS: ${list.length}`);
  } catch (err) {
    console.error(`ERROR COMPILANDO POSTS: ${err.message}`);
    process.exit(1);
  }
}
