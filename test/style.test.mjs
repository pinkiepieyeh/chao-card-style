import test from 'node:test';
import assert from 'node:assert/strict';
import { keywordLine, findTermIssues } from '../lib/spec.mjs';
import { formatText } from '../lib/format.mjs';
import { checkCard } from '../lib/check.mjs';

const registry = {
  'core.blitz@2': { definition: { id: 'core.blitz', version: 2, name: '闪击' } },
  'core.alpine@1': { definition: { id: 'core.alpine', version: 1, name: '山地' } },
  'standard.heavy_armor@2': { definition: { id: 'standard.heavy_armor', version: 2, name: '重甲', parameters: { x: {} } } },
  'standard.charge@1': { definition: { id: 'standard.charge', version: 1, name: '充能', parameters: { n: {} } } }
};

test('词条行按名称和层数输出', () => {
  const def = { keywords: [{ id: 'core.blitz', version: 2, params: {} }, { id: 'standard.heavy_armor', version: 2, params: { x: 1 } }] };
  assert.equal(keywordLine(def, registry), '闪击、重甲 1');
});

test('安全格式化统一术语和词条行', () => {
  const def = { kind: 'unit', keywords: [{ id: 'core.alpine', version: 1, params: {} }] };
  const result = formatText('山地\n加2加2，牌组，死亡，指挥点', def, registry);
  assert.equal(result.text, '山地\n+2/+2，牌库，阵亡，资源');
  assert.ok(result.changes.length >= 3);
});

test('检查词条行和词条缺失', () => {
  const def = { kind: 'unit', keywords: [{ id: 'core.alpine', version: 1, params: {} }], abilities: [] };
  const result = checkCard({ definition: def, text: '触发一个友方单位的山地', registry });
  assert.equal(result.ok, false);
  assert.ok(result.issues.some(issue => issue.code === 'keyword-line'));
});

test('检查溢出与消灭的差别', () => {
  const def = {
    kind: 'order',
    keywords: [],
    play_target: { side: 'enemy', row: 'any' },
    abilities: [{ trigger: 'on_play', effects: [{ op: 'damage', target: 'chosen', amount: 5 }, { op: 'if_killed', effects: [{ op: 'damage', target: 'all_enemy_units', amount: 1 }] }] }]
  };
  const result = checkCard({ definition: def, text: '对一个敌方单位造成5伤害，若伤害溢出，对所有敌方目标造成1伤害', registry });
  assert.ok(result.issues.some(issue => issue.code === 'if-killed-overflow'));
});

test('检查随机抽取漏写随机', () => {
  const def = {
    kind: 'order',
    keywords: [],
    abilities: [{ trigger: 'on_play', effects: [{ op: 'choose_effect', options: [{ label: 'a', effects: [{ op: 'transfer_card', from: 'opponent', source: 'hand', destination: 'hand', mode: 'copy', selection: 'random', amount: 1 }] }] }] }]
  };
  const result = checkCard({ definition: def, text: '抉择：复制1张敌方手牌', registry });
  assert.ok(result.issues.some(issue => issue.code === 'random-hidden'));
});

test('术语黑名单命中 k 写法和卡组', () => {
  const issues = findTermIssues('主动：0k，洗入卡组');
  assert.ok(issues.some(issue => issue.code === 'k-notation'));
  assert.ok(issues.some(issue => issue.code === 'term-deck'));
});
