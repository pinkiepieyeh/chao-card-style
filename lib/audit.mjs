// 批量审计：对整个卡库跑一遍 check，输出按问题严重程度排序的清单。
import { checkCard } from './check.mjs';

export function auditCatalog({ catalog, registry, chao, author, onlyIssues = true, limit = 300 }) {
  const rows = [];
  for (const entry of catalog.cards ?? []) {
    if (entry.archived) continue;
    if (author && entry.author?.name !== author) continue;
    const text = entry.definition?.display_text || entry.rules_text || '';
    const result = checkCard({ definition: entry.definition, text, chao, registry, catalog });
    const issues = [...result.issues];
    if (entry.definition?.display_text) issues.unshift({ level: 'info', code: 'custom-text', message: '手写文案：需按简化规范复核。' });
    rows.push({
      card_id: entry.card_id,
      name: entry.definition?.name,
      author: entry.author?.name,
      kind: entry.definition?.kind,
      cost: entry.definition?.cost,
      has_display_text: Boolean(entry.definition?.display_text),
      summary: { ...result.summary, total: issues.length },
      issues
    });
  }
  const byCode = {};
  for (const row of rows) for (const issue of row.issues) byCode[issue.code] = (byCode[issue.code] ?? 0) + 1;
  const sorted = rows
    .filter(row => !onlyIssues || row.issues.length)
    .sort((a, b) => (b.summary.errors - a.summary.errors) || (b.summary.warnings - a.summary.warnings) || a.name.localeCompare(b.name, 'zh'));
  const cardsWithIssues = rows.filter(row => row.issues.length).length;
  return {
    total: rows.length,
    cards_with_issues: cardsWithIssues,
    errors: rows.reduce((sum, row) => sum + row.summary.errors, 0),
    warnings: rows.reduce((sum, row) => sum + row.summary.warnings, 0),
    by_code: byCode,
    rows: sorted.slice(0, limit)
  };
}
