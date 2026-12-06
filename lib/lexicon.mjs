// 语言类型清单：词条、触发、目标、效果、条件、期限、术语、Kards 奇怪语言、引擎操作。
import { readFileSync } from 'node:fs';

export const LEXICON = JSON.parse(readFileSync(new URL('./lexicon.json', import.meta.url), 'utf8'));

const RULES = [
  { re: /花费/g, good: '费用' },
  { re: /指向/g, good: '以…为对象 / 所选' },
  { re: /(?<!返)回手(?!牌)/g, good: '返回手牌' },
  { re: /除外/g, good: '移除' },
  { re: /移出对局/g, good: '暂时移除 / 移除' },
  { re: /检索/g, good: '从牌库将…加入手牌' },
  { re: /洗入卡组/g, good: '洗入牌库' },
  { re: /临时指挥点/g, good: '本回合获得的资源（可超过资源槽）' },
  { re: /不小于(\d+)/g, good: '不少于N' },
  { re: /再追加(\d+)点/g, good: '再造成N点伤害' },
  { re: /本局游戏[，,]\s*一回合一次/g, good: '本局游戏；这个效果1回合只能使用1次' },
  { re: /受到伤害前/g, good: '受到伤害后 / 伤害结算前' },
  { re: /行动前/g, good: '主动攻击前（伤害结算前）' },
  { re: /被守护目标/g, good: '被守护的友方单位' },
  { re: /敌方目标|友方目标|任意目标/g, good: '敌方单位 / 敌方单位或敌方总部 / 友方单位（写清楚）' },
  { re: /此卡/g, good: '这张卡' },
  { re: /恢复一点/g, good: '恢复1点' },
  { re: /共计恢复/g, good: '累计恢复' },
  { re: /奇数牌/g, good: '初始费用为奇数的牌' },
  { re: /与奋战不冲突/g, good: '与奋战可以同时生效' },
  { re: /初始花费|最终花费/g, good: '初始费用 / 最终费用' },
  { re: /(\d+)\s*伤(?!害)/g, good: '造成X点伤害' }
];

/** 按语言类型清单给文案提“不要这样写”的警告。 */
export function lintLexicon(text) {
  const content = String(text ?? '');
  const issues = [];
  const seen = new Set();
  for (const rule of RULES) {
    rule.re.lastIndex = 0;
    let match;
    while ((match = rule.re.exec(content)) !== null) {
      const key = rule.good + ':' + match[0] + ':' + match.index;
      if (seen.has(key)) continue;
      seen.add(key);
      issues.push({
        level: 'warn',
        code: 'lexicon',
        message: `不要写“${match[0]}”，建议“${rule.good}”。`,
        suggestion: rule.good,
        text: match[0],
        index: match.index
      });
      if (issues.length > 120) return issues;
    }
  }
  return issues;
}

export function lexiconSection(section = 'all') {
  if (section === 'all') return LEXICON;
  return LEXICON[section] ?? null;
}
