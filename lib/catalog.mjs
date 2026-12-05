// 定位并加载 dsh-plugin-chao-cards 的运行时；找不到时插件仍可做纯文本检查。
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { homedir } from 'node:os';
import { pathToFileURL } from 'node:url';
import { createRequire } from 'node:module';

let cache;

function profileRoots() {
  const roots = [];
  if (process.env.DSH_PROFILE_DIR) roots.push(process.env.DSH_PROFILE_DIR);
  roots.push(join(homedir(), '.dsh', 'profiles', 'desktop'));
  if (process.env.DSH_HOME) roots.push(join(process.env.DSH_HOME, 'profiles', 'desktop'));
  return roots;
}

export function chaoCandidates() {
  const out = [];
  if (process.env.CHAO_CARDS_DIR) out.push(process.env.CHAO_CARDS_DIR);
  for (const root of profileRoots()) out.push(join(root, 'node_modules', 'dsh-plugin-chao-cards'));
  try {
    const require = createRequire(import.meta.url);
    out.push(require.resolve('dsh-plugin-chao-cards'));
  } catch {}
  return [...new Set(out)];
}

export function chaoDir() {
  return chaoCandidates().find(dir => existsSync(join(dir, 'runtime', 'server', 'src', 'validation.js'))) ?? '';
}

export async function loadChao({ fresh = false } = {}) {
  if (cache && !fresh) return cache;
  const dir = chaoDir();
  if (!dir) return (cache = null);
  const validation = await import(pathToFileURL(join(dir, 'runtime', 'server', 'src', 'validation.js')).href);
  const catalogIo = await import(pathToFileURL(join(dir, 'runtime', 'tools', 'library', 'catalog_io.mjs')).href);
  const catalog = catalogIo.loadCatalog();
  const registry = catalogIo.registry(catalog);
  let cardsApi = null;
  try {
    cardsApi = await import(pathToFileURL(join(dir, 'lib', 'cards.mjs')).href);
  } catch {}
  return (cache = { dir, validation, catalogIo, catalog, registry, cardsApi });
}

export function latestCatalog() {
  const chao = chaoDir();
  if (!chao) return null;
  const path = join(chao, 'runtime', 'data', 'catalog.json');
  if (!existsSync(path)) return null;
  return JSON.parse(readFileSync(path, 'utf8'));
}

export function findCard(catalog, cardId) {
  return catalog?.cards?.find(card => card.card_id === cardId);
}

export function factionName(catalog, factionId) {
  const factions = catalog?.factions ?? [];
  const entry = factions.find(f => f.faction_id === factionId || f.definition?.id === factionId || f.id === factionId);
  return entry?.name ?? entry?.definition?.name ?? '';
}
