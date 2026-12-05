// 给 DSH 网页面板用的审计接口：读线上卡库，返回问题、建议和一份安全格式化后的文案。
import { checkCard } from './check.mjs';
import { formatText } from './format.mjs';
import { loadChao } from './catalog.mjs';

const LIVE = 'https://raw.githubusercontent.com/xiangwu738-design/Chao/main/data/catalog.json';
const TTL = 5 * 60 * 1000;
let cache;

async function liveCatalog() {
  if (cache && Date.now() - cache.at < TTL) return cache.data;
  const response = await fetch(LIVE, { signal: AbortSignal.timeout(15000), headers: { 'user-agent': 'dsh-plugin-chao-card-style' } });
  if (!response.ok) throw new Error('HTTP ' + response.status);
  const data = await response.json();
  cache = { at: Date.now(), data };
  return data;
}

function registryOf(catalog) {
  return Object.fromEntries((catalog.keywords ?? []).map(entry => [`${entry.definition.id}@${entry.definition.version}`, { definition: entry.definition, definition_hash: entry.definition_hash, registry_status: 'approved' }]));
}

function timingFix(text) {
  return String(text ?? '')
    .replace(/阵亡时(?=（|：|，|。|$)/g, '阵亡后')
    .replace(/召唤时(?=（|：|，|。|$)/g, '召唤后')
    .replace(/受到攻击时(?=（|：|，|。|$)/g, '受到攻击后')
    .replace(/主动攻击时(?=（|：|，|。|$)/g, '主动攻击后')
    .replace(/攻击时(?=（|：|，|。|$)/g, '攻击后')
    .replace(/回合结束时(?=（|：|，|。|$)/g, '回合结束后')
    .replace(/回合开始时(?=（|：|，|。|$)/g, '回合开始后')
    .replace(/触发时(?=（|：|，|。|$)/g, '触发后');
}

export async function auditForWeb({ author = '', limit = 300 } = {}) {
  let catalog, source = 'live';
  try {
    catalog = await liveCatalog();
  } catch {
    const chao = await loadChao();
    if (!chao) return { ok: false, error: '读不到线上卡库，也找不到 dsh-plugin-chao-cards。' };
    catalog = chao.catalog;
    source = 'bundled';
  }
  const registry = registryOf(catalog);
  const cards = (catalog.cards ?? []).filter(card => !card.archived && (!author || card.author?.name === author));
  const rows = [];
  for (const card of cards) {
    const text = card.definition.display_text || card.rules_text || '';
    const result = checkCard({ definition: card.definition, text, registry, catalog });
    const issues = result.issues.filter(issue => issue.level !== 'info').map(issue => ({
      level: issue.level,
      code: issue.code,
      message: issue.message,
      suggestion: issue.suggestion ?? null
    }));
    if (!issues.length) continue;
    const formatted = formatText(text, card.definition, registry);
    const suggested = timingFix(formatted.text);
    rows.push({
      card_id: card.card_id,
      name: card.definition.name,
      author: card.author?.name ?? '',
      kind: card.definition.kind,
      cost: card.definition.cost,
      errors: result.summary.errors,
      warnings: result.summary.warnings,
      issues,
      suggested_text: suggested,
      changed: suggested !== text
    });
  }
  rows.sort((a, b) => b.errors - a.errors || b.warnings - a.warnings || a.name.localeCompare(b.name, 'zh'));
  return {
    ok: true,
    source,
    catalog_version: catalog.catalog_version ?? null,
    author,
    total: cards.length,
    matched: rows.length,
    shown: Math.min(rows.length, limit),
    cards: rows.slice(0, limit),
    summary: {
      cards: rows.length,
      errors: rows.reduce((sum, row) => sum + row.errors, 0),
      warnings: rows.reduce((sum, row) => sum + row.warnings, 0)
    }
  };
}
