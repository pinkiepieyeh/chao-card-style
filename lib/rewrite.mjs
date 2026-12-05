// 自动改写：以 chao-cards 的规则文本为底稿，转成简化版文案，并补上引擎会漏的筛选条件。
import { keywordLine, keywordName, SIN_NAMES, UNIT_NAMES } from './spec.mjs';

const cleanSpaces = text => text
  .replace(/[ \t]+([，。；：、])/g, '$1')
  .replace(/([，。；：、])[ \t]+/g, '$1')
  .replace(/(\d)\s+(点|张|个|层|回合|次|费)/g, '$1$2')
  .replace(/(造成|抽|获得|恢复|增加|失去|压制|持续)\s+(?=\d)/g, '$1')
  .replace(/[ \t]{2,}/g, ' ')
  .trim();

function addFilter(text, definition, registry) {
  let out = text;
  const target = definition.play_target;
  if (!target) return out;
  if (target.sin) {
    const sin = SIN_NAMES[target.sin] ?? target.sin;
    if (!out.includes(sin)) out = out.replace(/所选(友方|敌方)?(?=单位|空军|步兵|坦克|炮兵|战斗机|轰炸机)/, (m) => m + sin);
  }
  if (target.keyword_id) {
    const name = keywordName(registry, target.keyword_id);
    if (!new RegExp(`${name}(单位|空军|步兵|坦克|炮兵|战斗机|轰炸机|的)|具有${name}`).test(out)) {
      out = out.replace(/所选(友方|敌方)?(?=单位|空军|步兵|坦克|炮兵|战斗机|轰炸机)/, (m, side) => `${m}具有${name}的`);
    }
  }
  return out;
}

export function rewriteDefinition(definition, registry, chao, { catalog } = {}) {
  if (!chao?.validation?.rulesText) return { ok: false, error: '找不到 chao-cards 的规则文本渲染器。' };
  let source = '';
  try {
    source = chao.validation.rulesText(definition);
  } catch (error) {
    return { ok: false, error: `渲染失败：${error.message}` };
  }
  const warnings = [];
  const keyword = keywordLine(definition, registry);
  const keywordNames = (definition.keywords ?? []).map(binding => keywordName(registry, binding.id, binding.version));

  let lines = source.split('\n').map(line => line.trim()).filter(Boolean);
  // 去掉“选择1个…（无目标时跳过选择）”这类引擎前后缀
  lines = lines.filter(line => !/（无目标时跳过选择）/.test(line));
  // 去掉原有词条行，稍后统一重建
  if (keywordNames.length) {
    const isKeywordOnly = line => {
      let rest = line.replace(/[（）()\d\s、，,]/g, '');
      if (!rest) return false;
      for (const name of [...keywordNames].sort((a, b) => b.length - a.length)) rest = rest.split(name).join('|');
      return rest.split('|').every(part => part === '');
    };
    lines = lines.filter(line => !isKeywordOnly(line));
  }

  lines = lines.map(line => {
    let out = line;
    out = out.replace(/^部署时：/, '部署：');
    out = out.replace(/^使用时：/, '');
    out = out.replace(/^被召唤时：/, '召唤时：');
    out = out.replace(/（在场期间）/g, '');
    out = out.replace(/牌组/g, '牌库');
    out = out.replace(/指挥点槽/g, '资源槽');
    out = out.replace(/指挥点/g, '资源');
    out = out.replace(/死亡/g, '阵亡');
    out = out.replace(/加(\d+)加(\d+)/g, '+$1/+$2');
    out = out.replace(/选择(\d+)个/g, '选$1个');
    out = out.replace(/选择1个/g, '所选');
    out = out.replace(/使所选/g, '所选');
    out = out.replace(/触发单位/g, '该单位');
    out = out.replace(/。。/g, '。');
    out = cleanSpaces(out);
    return out;
  });

  let text = lines.join('\n');
  text = addFilter(text, definition, registry);
  if (keyword) text = `${keyword}\n${text}`;
  text = text.replace(/\n{3,}/g, '\n\n').trim();

  if (/以…为对象|才能发动|上述效果/.test(text)) warnings.push('文本里还残留旧版 K 语言用语。');
  return { ok: true, text, source, warnings };
}
