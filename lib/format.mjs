// 安全的文案格式化：只做术语、词条行、标点的统一，不改变语义。
import { keywordLine, keywordName } from './spec.mjs';

function keywordOnlyLine(line, definition, registry) {
  const names = new Set((definition?.keywords ?? []).map(binding => keywordName(registry, binding.id, binding.version)));
  if (!names.size) return false;
  const cleaned = String(line).replace(/[（）()\d\s、，,]/g, '');
  if (!cleaned) return false;
  // 逐个词条名剥离；剩下的只能是数字/分隔符，已经在上一步去掉
  let rest = cleaned;
  for (const name of [...names].sort((a, b) => b.length - a.length)) rest = rest.split(name).join('|');
  return rest.split('|').every(part => part === '');
}

const TERM_RULES = [
  { from: /指挥点槽/g, to: '资源槽', code: 'term-resource-slot' },
  { from: /指挥点/g, to: '资源', code: 'term-resource' },
  { from: /牌组/g, to: '牌库', code: 'term-deck' },
  { from: /卡组/g, to: '牌库', code: 'term-deck' },
  { from: /死亡/g, to: '阵亡', code: 'term-death' },
  { from: /一回合一次|每回合一次/g, to: '（1回合1次）', code: 'term-limit' },
  { from: /加(\d+)加(\d+)/g, to: '+$1/+$2', code: 'term-stats' },
  { from: /移除([^，。；\n]{0,10})(词条|守护|烟幕|伏击|冲击|重甲|闪击)/g, to: '使$1失去$2', code: 'term-lose-keyword' },
  { from: /[ \t]+([，。；：、])/g, to: '$1', code: 'punct-space' },
  { from: /([，。；：、])[ \t]+/g, to: '$1', code: 'punct-space' },
  { from: /[ \t]{2,}/g, to: ' ', code: 'space' },
  { from: /\n{3,}/g, to: '\n\n', code: 'blank-line' }
];

export function formatText(input, definition, registry, { kind } = {}) {
  let text = String(input ?? '').replace(/\r\n?/g, '\n').trim();
  const changes = [];
  const apply = (from, to, code) => {
    const before = text;
    text = text.replace(from, to);
    if (before !== text) changes.push({ code, before: before.slice(0, 120), after: text.slice(0, 120) });
  };

  for (const rule of TERM_RULES) apply(rule.from, rule.to, rule.code);

  const expected = keywordLine(definition, registry);
  if (expected) {
    const lines = text.split('\n');
    if (lines[0].trim() !== expected) {
      changes.push({ code: 'keyword-line', before: lines[0], after: expected });
      let end = 0;
      while (end < lines.length && keywordOnlyLine(lines[end], definition, registry)) end += 1;
      if (end === 0 && /、/.test(lines[0]) && lines[0].length < 40 && !/[：。]/.test(lines[0])) {
        lines.splice(0, 1, expected);
      } else if (end === 0) {
        lines.unshift(expected);
      } else {
        lines.splice(0, end, expected);
      }
      text = lines.join('\n');
    }
  }

  if ((kind ?? definition?.kind) === 'order') {
    const before = text;
    text = text.replace(/^使用时：/gm, '');
    if (before !== text) changes.push({ code: 'order-prefix', before: '使用时：', after: '' });
  }

  text = text.replace(/\n{3,}/g, '\n\n').trim();
  return { text, changes };
}
