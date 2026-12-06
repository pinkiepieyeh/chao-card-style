// 文案审计：对照编译后的 abilities / keywords / play_target，找描述与效果不一致的地方。
import { keywordLine, keywordName, SIN_NAMES, UNIT_NAMES, findTermIssues } from './spec.mjs';
import { factionName } from './catalog.mjs';
import { lintLexicon } from './lexicon.mjs';

const TRIGGER_WORDS = {
  on_summon: ['召唤后', '召唤'],
  on_death: ['阵亡后', '阵亡', '死亡'],
  own_turn_start: ['己方回合开始后', '己方回合开始', '我方回合开始'],
  own_turn_end: ['己方回合结束后', '己方回合结束', '我方回合结束', '友方回合结束'],
  opponent_turn_start: ['对方回合开始后', '对方回合开始', '敌方回合开始'],
  opponent_turn_end: ['对方回合结束后', '对方回合结束', '敌方回合结束'],
  while_active: ['在场期间', '每当', '每有', '每具有', '每回合'],
  on_activate: ['主动'],
  after_attack: [/主动攻击[^，。；\n]{0,10}后/],
  after_move: ['移动后'],
  after_action: ['行动后'],
  own_unit_died: ['己方单位阵亡', '友方单位阵亡', '友方单位死亡'],
  enemy_unit_died: ['敌方单位阵亡', '敌方单位死亡', '敌方单位被消灭'],
  on_stack_gained: ['充能'],
  own_unit_deployed: ['部署'],
  enemy_card_played: [/敌方[^，。；\n]{0,8}打出/],
  own_card_played: ['己方打出'],
  on_kill: ['消灭'],
  on_damaged: ['受到伤害'],
  on_attacked: ['受到攻击'],
  next_own_unit_deployed: ['下一次部署'],
  on_reveal: ['触发前', '触发后', '结算前', '反制'],
  enemy_order_played: ['打出指令'],
  own_order_played: ['打出指令'],
  on_attack: ['主动攻击前', '主动攻击后（伤害结算前）', '主动攻击：'],
  on_attacked: ['受到攻击前', '受到攻击后（伤害结算前）', '受到攻击后'],
  after_attacked: ['受到攻击后'],
  own_order_played: ['指令结算前', '指令结算后'],
  enemy_order_played: ['指令结算前', '指令结算后'],
  on_destroyed: ['消灭', '阵亡'],
  schedule: ['后续第', '下一次'],
  own_counter_triggered: ['反制'],
  any_counter_triggered: ['反制'],
  unit_attack_changed: ['攻击力变化'],
};

const COUNTER_TRIGGER_WORDS = {
  enemy_unit_deployed: ['对方部署', '敌方部署'],
  enemy_order_played: ['对方打出指令', '敌方打出指令'],
  enemy_hq_attacked: ['对方攻击己方总部', '敌方攻击己方总部'],
  enemy_unit_attacked: ['对方攻击己方单位', '敌方攻击己方单位'],
  enemy_unit_moved_to_front: ['移动到前线'],
  enemy_unit_acted: ['对方单位行动', '敌方单位行动'],
  enemy_unit_ability_triggered: ['对方单位能力', '敌方单位能力'],
  unit_attack_changed: ['攻击力变化'],
  unit_deployed: ['部署'],
  unit_moved: ['移动'],
};
function counterTriggerGroups(trigger) {
  const list = Array.isArray(trigger) ? trigger : [trigger];
  return list.map(item => COUNTER_TRIGGER_WORDS[item] ?? []).filter(group => group.length);
}

function push(issues, level, code, message, extra = {}) {
  issues.push({ level, code, message, ...extra });
}

export function effectiveText(definition, registry, chao, expanded) {
  if (definition?.display_text) return String(definition.display_text);
  if (!chao) return '';
  try {
    return chao.validation.cardPresentation(definition, registry, expanded ?? definition).rules_text;
  } catch {
    return '';
  }
}

export function checkCard({ card, cardId, definition: givenDefinition, text, chao, registry, catalog }) {
  const issues = [];
  let definition = givenDefinition, expanded;

  if (!definition && card && chao && registry) {
    try {
      const compiled = chao.validation.compileCard(card, registry);
      definition = compiled.definition;
      expanded = compiled.compiled_program?.expanded_definition;
    } catch (error) {
      const details = error?.errors ?? error?.details ?? [];
      return {
        ok: false,
        issues: [{ level: 'error', code: 'compile-failed', message: String(error?.message ?? error) }, ...details.map(d => ({ level: 'error', code: 'compile', message: d.message ?? String(d), path: d.path }))],
        text: '',
      };
    }
  }
  if (!definition && card && !chao) {
    definition = card;
  }
  if (!definition && catalog) {
    const entry = catalog.cards.find(item => item.card_id === cardId || (!cardId && item.definition?.name === card?.name));
    if (entry) {
      definition = entry.definition;
      if (entry.definition && chao?.validation) {
        try {
          const compiled = chao.validation.compileCard(entry.definition, registry);
          expanded = compiled.compiled_program?.expanded_definition;
        } catch {}
      }
    }
  }
  if (!definition) {
    return { ok: false, issues: [{ level: 'error', code: 'not-found', message: '找不到卡牌定义：请传完整 card，或传已收录的 card_id。' }], text: '' };
  }

  const content = String(text ?? effectiveText(definition, registry, chao, expanded) ?? '');
  const keywordExpected = keywordLine(definition, registry);
  const firstLine = content.split('\n')[0]?.trim() ?? '';

  if (!content.trim()) {
    const hasEffects = (definition.abilities ?? []).length || (definition.keywords ?? []).length;
    push(issues, hasEffects ? 'error' : 'info', 'empty-text', '文案为空。');
  }

  if (keywordExpected) {
    if (firstLine !== keywordExpected) {
      push(issues, 'error', 'keyword-line', `词条行应单独一行写作“${keywordExpected}”。`, { suggestion: keywordExpected, actual: firstLine });
    }
    for (const binding of definition.keywords ?? []) {
      const name = keywordName(registry, binding.id, binding.version);
      if (!content.includes(name)) push(issues, 'error', 'keyword-missing', `词条“${name}”没有出现在文案里。`, { suggestion: name });
    }
  } else if (/^(闪击|守护|伏击|奋战|烟幕|冲击|动员|山地|缴获|免疫|不可指定|指令不可指定|重甲|充能|复生)\b/.test(firstLine)) {
    push(issues, 'warn', 'keyword-line-extra', '卡牌没有词条，但文案第一行看起来像词条行。');
  }

  const checkFilter = (filter, where) => {
    if (!filter) return;
    if (filter.sin && !content.includes(SIN_NAMES[filter.sin] ?? filter.sin)) {
      push(issues, 'warn', 'filter-missing', `目标限定“${SIN_NAMES[filter.sin] ?? filter.sin}”没有写进文案。`, { path: where });
    }
    if (filter.keyword_id) {
      const name = keywordName(registry, filter.keyword_id);
      const pattern = new RegExp(`${name}(单位|空军|步兵|坦克|炮兵|战斗机|轰炸机|的)|具有${name}`);
      if (!pattern.test(content)) push(issues, 'warn', 'filter-missing', `目标限定“具有${name}”没有写进文案。`, { path: where, suggestion: name });
    }
    const classes = filter.unit_classes ?? [];
    if (classes.length) {
      const air = classes.some(cls => cls === 'fighter' || cls === 'bomber');
      const ground = classes.some(cls => ['infantry', 'tank', 'artillery'].includes(cls));
      const covered = classes.every(cls => content.includes(UNIT_NAMES[cls] ?? cls)) || (air && content.includes('空军')) || (ground && content.includes('陆军'));
      if (!covered) push(issues, 'warn', 'filter-missing', `目标兵种“${classes.map(cls => UNIT_NAMES[cls] ?? cls).join('/')}”没有写进文案。`, { path: where });
    }
    if (filter.row === 'front' && !content.includes('前线')) push(issues, 'warn', 'filter-missing', '目标阵线“前线”没有写进文案。', { path: where });
    if (filter.row === 'support' && !content.includes('后援线')) push(issues, 'warn', 'filter-missing', '目标阵线“后援线”没有写进文案。', { path: where });
    if (filter.faction_id) {
      const name = factionName(catalog, filter.faction_id);
      if (name && !content.includes(name)) push(issues, 'warn', 'filter-missing', `目标阵营“${name}”没有写进文案。`, { path: where });
    }
  };

  checkFilter(definition.play_target, 'play_target');
  {
    const playTarget = definition.play_target;
    if (playTarget) {
      if (/敌方目标|友方目标|任意目标/.test(content)) push(issues, 'warn', 'target-precision', '“目标”要写清楚是单位、总部还是卡牌，不能和“单位”混用。', { suggestion: '敌方单位 / 敌方单位或敌方总部' });
      const unitOnly = (playTarget.unit_classes?.length || playTarget.keyword_id || playTarget.sin) && !playTarget.include_hq;
      if (unitOnly && /总部/.test(content)) push(issues, 'warn', 'target-precision', '这个目标只限单位，文案不要写“总部”。', { suggestion: '单位' });
      if (playTarget.include_hq && !/总部/.test(content)) push(issues, 'warn', 'target-precision', '这个目标包含总部，文案要写“或敌方总部”。', { suggestion: '敌方单位或敌方总部' });
    }
  }
  for (const [index, ability] of (definition.abilities ?? []).entries()) {
    if (ability.target) { checkFilter(ability.target, `abilities/${index}/target`); if (ability.target.include_hq && !/总部/.test(content)) push(issues, 'warn', 'target-precision', '这个能力的目标包含总部，文案要写“或敌方总部”。', { suggestion: '敌方单位或敌方总部' }); }
    for (const effect of ability.effects ?? []) {
      if (effect.unit_filter) checkFilter(effect.unit_filter, `abilities/${index}/effect`);
    }
    if (definition.kind === 'counter' && ability.trigger === 'on_reveal' && definition.counter_trigger) {
      const groups = counterTriggerGroups(definition.counter_trigger);
      const missing = groups.filter(group => !group.some(word => content.includes(word)));
      if (missing.length) push(issues, 'warn', 'trigger-missing', `反制触发条件“${JSON.stringify(definition.counter_trigger)}”没有写进文案。`, { path: `abilities/${index}`, suggestion: missing[0][0] });
    } else {
      const words = TRIGGER_WORDS[ability.trigger];
      if (words && !words.some(word => word instanceof RegExp ? word.test(content) : content.includes(word))) {
        push(issues, 'warn', 'trigger-missing', `触发时机“${ability.trigger}”没有写进文案。`, { path: `abilities/${index}`, suggestion: words[0] });
      }
    }
  }

  if ((definition.abilities ?? []).some(a => a.trigger === 'after_attack') && content.includes('攻击后') && !/主动攻击[^，。；\n]{0,10}后/.test(content)) {
    push(issues, 'warn', 'timing-precision', '主动攻击的触发要写“主动攻击后”，避免和“受到攻击后”混淆。', { suggestion: '主动攻击后' });
  }
  if (definition.kind === 'counter' && !content.includes('结算前')) {
    push(issues, 'info', 'timing-precision', '反制建议写“触发时（结算前）”。', { suggestion: '（结算前）' });
  }

  const shi = content.match(/阵亡时|召唤时|回合结束时|回合开始时|攻击时|触发时|结算时/);
  if (shi) push(issues, 'warn', 'timing-shi', `统一用“后”，不写“${shi[0]}”。`, { suggestion: shi[0].replace('时', '后') });

  const numbers = new Map();
  const add = (value, label) => {
    const n = Number(value);
    if (Number.isFinite(n) && n > 0) numbers.set(n, label);
  };
  const walk = effects => {
    for (const e of effects ?? []) {
      switch (e.op) {
        case 'damage': if (typeof e.amount === 'number') add(e.amount, '伤害'); break;
        case 'heal': if (typeof e.amount === 'number') add(e.amount, '恢复'); break;
        case 'gain_kredits': add(e.amount, '资源'); break;
        case 'gain_hq_defense': if (typeof e.amount === 'number') add(e.amount, '总部防御'); break;
        case 'draw': if (typeof e.amount === 'number') add(e.amount, '抽牌'); break;
        case 'modify_stats': add(Math.abs(e.attack_delta ?? 0), '攻击'); add(Math.abs(e.health_delta ?? 0), '防御'); break;
        case 'modify_operation_cost': add(Math.abs(e.cost_delta ?? 0), '行动费'); add(e.cost_set ?? 0, '行动费'); break;
        case 'modify_stacks': add(Math.abs(e.amount ?? 0), '层数'); break;
        case 'set_stacks': if (typeof e.amount === 'number') add(e.amount, '层数'); break;
        case 'pin': add(e.turns, '压制回合'); break;
        case 'set_attack_limit': add(e.attacks, '攻击次数'); break;
        case 'discard': add(e.amount, '弃牌'); break;
        case 'search_deck': case 'summon_from_deck': if (e.amount > 1) add(e.amount, '检索'); break;
        case 'summon': case 'create_card': if (e.amount > 1) add(e.amount, '生成'); break;
        case 'transfer_card': if (e.amount > 1) add(e.amount, '移动'); break;
        case 'tax_opponent_plays': add(e.amount, '加费'); break;
        case 'modify_kredit_slots': add(Math.abs(e.amount ?? 0), '资源槽'); break;
        case 'intel': add(e.amount, '情报'); break;
        case 'set_attack': if (typeof e.value === 'number') add(e.value, '攻击力'); break;
      }
      if (e.op === 'if_killed') walk(e.effects);
      if (e.op === 'if_destroyed') for (const tier of e.tiers ?? []) walk(tier.effects);
      if (e.op === 'if_drawn') walk(e.effects);
      if (e.op === 'schedule') walk(e.effects);
      if (e.op === 'choose_effect') for (const option of e.options ?? []) walk(option.effects);
    }
  };
  for (const ability of definition.abilities ?? []) walk(ability.effects);
  for (const [value, label] of numbers) {
    const pattern = new RegExp(`(^|\\D)${value}(\\D|$)`);
    if (!pattern.test(content)) push(issues, 'warn', 'number-missing', `实际效果里的${label}数值 ${value} 没有写进文案。`, { suggestion: String(value) });
  }

  const semantic = (code, message, suggestion) => push(issues, 'error', code, message, suggestion ? { suggestion } : {});
  const walkSemantic = effects => {
    for (const e of effects ?? []) {
      if (e.op === 'if_killed' && /溢出/.test(content)) semantic('if-killed-overflow', '“若伤害溢出”应改为“若这次伤害消灭了单位”。', '若这次伤害消灭了单位');
      if (e.op === 'transfer_card' && e.selection === 'random' && ['hand', 'deck', 'discard', 'starting_deck'].includes(e.source) && e.destination === 'hand' && !content.includes('随机')) semantic('random-hidden', '随机抽取没有写“随机”。', '随机');
      if (e.op === 'transfer_card' && e.source === 'discard' && !content.includes('弃牌区')) semantic('discard-source', '从弃牌区取牌没有写“弃牌区”。', '从己方弃牌区');
      if (e.op === 'choose_effect' && content.includes('开发') && !content.includes('抉择')) semantic('develop-vs-choose', '这是抉择，不是“开发”。', '抉择');
      if (e.op === 'shuffle_into_deck' && !content.includes('不触发阵亡')) push(issues, 'warn', 'no-death-note', '洗入牌库没有写“不触发阵亡”。', { suggestion: '（不触发阵亡）' });
      if (e.op === 'remove_keyword' && content.includes('移除')) semantic('remove-keyword', '失去词条应写“失去”，不要写“移除”。', '使…失去…');
      if (e.op === 'grant_ability' && e.ability?.trigger === 'own_turn_end' && content.includes('无法被压制')) push(issues, 'warn', 'grant-timing', '“无法被压制”是获得“部署：…”能力，不是立刻获得。');
      if (e.op === 'modify_cards' && (e.grant_abilities ?? []).length && content.includes('获得无法被压制') && !/部署：/.test(content)) push(issues, 'warn', 'grant-timing', '手牌同名卡获得的是“部署：自身获得无法被压制”，不是在手里就拥有。');
      if (e.op === 'if_killed') walkSemantic(e.effects);
      if (e.op === 'if_destroyed') for (const tier of e.tiers ?? []) walkSemantic(tier.effects);
      if (e.op === 'schedule') walkSemantic(e.effects);
      if (e.op === 'choose_effect') for (const option of e.options ?? []) walkSemantic(option.effects);
    }
  };
  for (const ability of definition.abilities ?? []) {
    walkSemantic(ability.effects);
    if (ability.trigger === 'on_stack_gained' && ability.premise?.left?.stack_count && /首次/.test(content)) {
      push(issues, 'warn', 'first-vs-exact', '“首次达到”应写“恰好为X层”：跳层时不会触发。', { suggestion: '恰好为X层' });
    }
  }

  issues.push(...findTermIssues(content).map(issue => ({ ...issue, level: issue.level ?? 'warn' })));
  issues.push(...lintLexicon(content));

  if (definition.kind === 'order' && /^使用时：/m.test(content)) {
    push(issues, 'warn', 'order-prefix', '指令不写“使用时：”，直接写效果。');
  }

  const errors = issues.filter(issue => issue.level === 'error').length;
  const warnings = issues.filter(issue => issue.level === 'warn').length;
  return { ok: errors === 0, definition, text: content, issues, summary: { errors, warnings, total: issues.length } };
}
