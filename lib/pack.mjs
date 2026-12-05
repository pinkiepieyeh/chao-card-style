// 用改好的 display_text 生成可直接交给 chao_submit_pack 的 cards 数组，并调用 chao-cards 的 savePack 落盘。
import { loadChao, findCard } from './catalog.mjs';
import { checkCard } from './check.mjs';

export function buildStyleCards(entries, { chao, catalog, registry }) {
  const cards = [], summaries = [], errors = [];
  for (const [index, entry] of (entries ?? []).entries()) {
    const row = findCard(catalog, entry?.card_id);
    if (!row) {
      errors.push({ path: `cards/${index}`, message: `找不到 card_id：${entry?.card_id ?? '(空)'}` });
      continue;
    }
    const displayText = String(entry.display_text ?? '').trim();
    if (!displayText) {
      errors.push({ path: `cards/${index}`, message: 'display_text 不能为空。' });
      continue;
    }
    const card = { ...row.definition, display_text: displayText };
    const result = checkCard({ definition: card, text: displayText, chao, registry, catalog });
    summaries.push({ card_id: row.card_id, name: card.name, text: displayText, summary: result.summary, issues: result.issues });
    if (result.summary.errors) {
      for (const issue of result.issues.filter(item => item.level === 'error')) errors.push({ path: `cards/${index}`, message: `${card.name}：${issue.message}` });
      continue;
    }
    cards.push({ card, replaces: { card_id: row.card_id, revision: row.revision } });
  }
  return { ok: errors.length === 0, cards, summaries, errors };
}

export async function saveStylePack({ name, author, description, entries, allowWarnings = true }) {
  const chao = await loadChao();
  if (!chao) return { ok: false, error: '找不到 dsh-plugin-chao-cards。请先安装制卡插件，或设置 CHAO_CARDS_DIR。' };
  if (!chao.cardsApi?.savePack) return { ok: false, error: '当前 chao-cards 版本没有导出 savePack。' };
  const built = buildStyleCards(entries, { chao, catalog: chao.catalog, registry: chao.registry });
  if (!built.ok) return built;
  if (!allowWarnings && built.summaries.some(item => item.summary.warnings)) return { ok: false, errors: [{ path: '', message: '文案还有警告，未允许带警告打包。' }], summaries: built.summaries };
  const result = await chao.cardsApi.savePack({ name, author, description, cards: built.cards });
  return { ...result, cards: built.cards, style_summaries: built.summaries };
}
