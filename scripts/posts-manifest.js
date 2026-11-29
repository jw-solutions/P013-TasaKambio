#!/usr/bin/env node
/**
 * Manifiesto editorial de idempotencia para P013-TasaKambio (content/posts-manifest.json).
 * Adaptado del patron auditado en P001-jw-solutions-website (sin dependencias externas, Node >= 18).
 *
 * Estados por articulo: COMPILED -> COMMITTED -> DEPLOYED | FAILED.
 * Escritura atomica (.tmp + renameSync) y verificacion de invariantes.
 *
 * CLI:
 *   node scripts/posts-manifest.js show
 *   node scripts/posts-manifest.js set <slug> <ESTADO>
 *   node scripts/posts-manifest.js verify
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const ROOT = path.resolve(__dirname, '..');
export const MANIFEST_FILE = path.join(ROOT, 'content', 'posts-manifest.json');
export const STATES = Object.freeze(['COMPILED', 'COMMITTED', 'DEPLOYED', 'FAILED']);
export const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
export const EXCLUDED_SLUGS = Object.freeze([
  'tasas-de-cambio-bcv-hoy',
  'comision-para-retiro-de-dolares-en-bancos'
]);

export function loadManifest(filePath = MANIFEST_FILE) {
  if (!fs.existsSync(filePath)) {
    return { version: 1, project: 'P013-TasaKambio', posts: [] };
  }
  return JSON.parse(fs.readFileSync(filePath, 'utf8'));
}

export function saveManifest(manifest, filePath = MANIFEST_FILE) {
  const dir = path.dirname(filePath);
  fs.mkdirSync(dir, { recursive: true });
  const tmp = `${filePath}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(manifest, null, 2) + '\n', 'utf8');
  fs.renameSync(tmp, filePath);
}

export function buildEventId(dateIso, slug) {
  return `p013-post-${String(dateIso).replace(/-/g, '')}-${slug}`;
}

export function registerCompiled(
  { slug, dateIso, canonicalBaseUrl, projectRef, outputDir = 'posts' },
  filePath = MANIFEST_FILE
) {
  if (!SLUG_RE.test(slug)) {
    throw new Error(`Slug invalido: ${slug}`);
  }
  if (EXCLUDED_SLUGS.includes(slug)) {
    throw new Error(`Slug prohibido por politica de exclusion: ${slug}`);
  }
  if (String(projectRef || '').toLowerCase().includes('segubot')) {
    throw new Error('P014-SeguBot esta excluido de articulos hasta disponibilidad comercial.');
  }

  const base = String(canonicalBaseUrl || '').trim().replace(/\/+$/, '');
  if (!base) {
    throw new Error('canonicalBaseUrl es obligatorio para registrar articulos.');
  }
  const cleanOutDir = String(outputDir || 'posts').replace(/^\/+|\/+$/g, '');
  const canonicalUrl = `${base}/${cleanOutDir}/${slug}/`;

  const manifest = loadManifest(filePath);
  const existing = manifest.posts.find((p) => p.slug === slug);
  if (existing) {
    if (existing.canonical_url !== canonicalUrl) {
      existing.canonical_url = canonicalUrl;
      saveManifest(manifest, filePath);
    }
    return existing;
  }

  const entry = {
    slug,
    status: 'COMPILED',
    published_at: `${dateIso}T14:00:00Z`,
    canonical_url: canonicalUrl,
    project_ref: projectRef || 'P001-jw-solutions-website',
    event_id: buildEventId(dateIso, slug)
  };
  manifest.posts.push(entry);
  saveManifest(manifest, filePath);
  return entry;
}

export function setPostStatus(slug, status, filePath = MANIFEST_FILE) {
  if (!STATES.includes(status)) {
    throw new Error(`Estado invalido: ${status} (${STATES.join(', ')})`);
  }
  const manifest = loadManifest(filePath);
  const entry = manifest.posts.find((p) => p.slug === slug);
  if (!entry) throw new Error(`Slug no registrado: ${slug}`);
  if (entry.status === status) return false;
  entry.status = status;
  saveManifest(manifest, filePath);
  return true;
}

export function verifyManifest(filePath = MANIFEST_FILE) {
  const manifest = loadManifest(filePath);
  const problems = [];
  const seenSlugs = new Set();
  const seenEvents = new Set();

  if (manifest.version !== 1) problems.push(`Version no soportada: ${manifest.version}`);
  if (!Array.isArray(manifest.posts)) {
    problems.push('Campo "posts" debe ser un arreglo.');
    return problems;
  }

  for (const post of manifest.posts) {
    if (!SLUG_RE.test(post.slug || '')) problems.push(`Slug invalido: ${post.slug}`);
    if (EXCLUDED_SLUGS.includes(post.slug)) problems.push(`Slug prohibido presente: ${post.slug}`);
    if (seenSlugs.has(post.slug)) problems.push(`Slug duplicado: ${post.slug}`);
    seenSlugs.add(post.slug);

    if (!STATES.includes(post.status)) problems.push(`${post.slug}: estado invalido ${post.status}`);
    if (seenEvents.has(post.event_id)) problems.push(`${post.slug}: event_id duplicado`);
    seenEvents.add(post.event_id);

    if (String(post.project_ref || '').toLowerCase().includes('segubot')) {
      problems.push(`${post.slug}: referencia prohibida a P014-SeguBot`);
    }
  }
  return problems;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [cmd, slug, status] = process.argv.slice(2);
  try {
    if (cmd === 'show') {
      console.log(JSON.stringify(loadManifest(), null, 2));
    } else if (cmd === 'set') {
      const changed = setPostStatus(slug, status);
      console.log(changed ? `${slug} -> ${status}` : `${slug} ya estaba en ${status}`);
    } else if (cmd === 'verify') {
      const problems = verifyManifest();
      problems.forEach((p) => console.error(`ERROR  ${p}`));
      console.log(problems.length ? `MANIFEST FALLO: ${problems.length} problema(s)` : 'MANIFEST OK');
      process.exit(problems.length ? 1 : 0);
    } else {
      throw new Error('Uso: node scripts/posts-manifest.js <show | set <slug> <ESTADO> | verify>');
    }
  } catch (err) {
    console.error(err.message);
    process.exit(1);
  }
}
