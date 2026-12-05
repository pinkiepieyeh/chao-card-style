// 文案规范的纯数据与纯函数，不依赖 DSH，方便单元测试。
export const SIN_NAMES = { wrath: '暴怒', lust: '色欲', sloth: '怠惰', gluttony: '暴食', gloom: '忧郁', pride: '傲慢', envy: '嫉妒' };
export const UNIT_NAMES = { infantry: '步兵', tank: '坦克', artillery: '炮兵', fighter: '战斗机', bomber: '轰炸机' };
export const KIND_NAMES = { unit: '单位', order: '指令', counter: '反制', field: '场地', hq: '总部' };

/** dsh-plugin-chao-cards 的 registry 是 {'id@version': entry}，也接受数组。 */
export function keywordEntry(registry, id, version) {
  if (!registry) return undefined;
  if (Array.isArray(registry)) return registry.find(e => e.definition?.id === id && (version === undefined || e.definition?.version === version));
  return registry[`${id}@${version}`] ?? Object.values(registry).find(e => e.definition?.id === id && (version === undefined || e.definition?.version === version));
}

export function keywordName(registry, id, version) {
  const entry = keywordEntry(registry, id, version);
  return entry?.definition?.name ?? id;
}

export function keywordParams(entry) {
  const params = entry?.definition?.parameters ?? {};
  const values = entry?.binding?.params ?? {};
  const out = [];
  for (const [key, schema] of Object.entries(params)) {
    const value = values[key];
    if (value === undefined) continue;
    out.push(String(value));
  }
  return out;
}

/** 卡面词条行：只写名称和层数，顿号分隔。 */
export function keywordLine(definition, registry) {
  const bindings = definition?.keywords ?? [];
  return bindings.map(binding => {
    const entry = keywordEntry(registry, binding.id, binding.version);
    const name = entry?.definition?.name ?? binding.id;
    const params = binding.params ?? {};
    const values = Object.values(params);
    return values.length ? `${name} ${values.join('/')}` : name;
  }).join('、');
}

export function filterWords(filter, registry, factions) {
  if (!filter) return [];
  const words = [];
  if (filter.sin) words.push(SIN_NAMES[filter.sin] ?? filter.sin);
  if (filter.keyword_id) words.push(keywordName(registry, filter.keyword_id));
  if (filter.unit_classes?.length) words.push(...filter.unit_classes.map(c => UNIT_NAMES[c] ?? c));
  if (filter.faction_id) {
    const faction = factions?.find(f => f.faction_id === filter.faction_id || f.definition?.id === filter.faction_id);
    words.push(faction?.name ?? faction?.definition?.name ?? filter.faction_id);
  }
  if (filter.row === 'front') words.push('前线');
  if (filter.row === 'support') words.push('后援线');
  if (filter.card_name) words.push(`【${filter.card_name}】`);
  if (filter.name_contains) words.push(filter.name_contains);
  return words;
}

export const BANNED_TERMS = [
  { re: /(?:^|[^\d])(\d+)\s*k(?![a-zA-Z])/g, code: 'k-notation', message: '不要用 k 表示行动费', suggestion: '写成“行动费X”或“支付X点资源”' },
  { re: /指挥点/g, code: 'term-resource', message: '“指挥点”应统一为“资源”', suggestion: '资源 / 资源槽' },
  { re: /卡组/g, code: 'term-deck', message: '“卡组”应统一为“牌库”', suggestion: '牌库' },
  { re: /加(\d+)加(\d+)/g, code: 'term-stats', message: '攻防加成应写成 +X/+Y', suggestion: '+X/+Y' },
  { re: /死亡/g, code: 'term-death', message: '应写“阵亡”', suggestion: '阵亡' },
  { re: /移除[^，。；\n]{0,10}(词条|守护|烟幕|伏击|冲击|重甲|闪击)/g, code: 'term-lose-keyword', message: '失去词条应写“失去”，不要写“移除”', suggestion: '使…失去…' },
  { re: /触发[^，。；\n]{0,10}(山地|闪击|守护|烟幕|伏击|冲击|重甲)/g, code: 'fake-trigger', message: '关键词不是“触发”出来的，应直接列出词条并写实际效果', suggestion: '词条单独一行' },
  { re: /总花费/g, code: 'vague-cost', message: '“总花费”不明确，写具体召唤对象或费用', suggestion: '召唤【A】【B】各1个' },
  { re: /对战(?![敌方友])/g, code: 'ambiguous-combat', message: '“对战”不明确，写“攻击…后”或“被攻击时”', suggestion: '攻击…后' },
  { re: /^使用时：/m, code: 'order-prefix', message: '指令不写“使用时：”，直接写效果', suggestion: '删掉“使用时：”' },
];

export function findTermIssues(text) {
  const issues = [];
  for (const rule of BANNED_TERMS) {
    rule.re.lastIndex = 0;
    let match;
    while ((match = rule.re.exec(text)) !== null) {
      issues.push({ code: rule.code, level: 'warn', message: rule.message, suggestion: rule.suggestion, text: match[0], index: match.index });
      if (issues.length > 80) return issues;
    }
  }
  return issues;
}
