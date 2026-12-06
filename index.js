// DSH 插件入口：注册文案规范技能和审计/格式化/打包工具。
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { defineTool } from '@deepseek-ai/dsh-tools';
import { BUNDLED_SKILL_RANK } from '@deepseek-ai/dsh-skill';
import { loadChao } from './lib/catalog.mjs';
import { checkCard } from './lib/check.mjs';
import { formatText } from './lib/format.mjs';
import { auditCatalog } from './lib/audit.mjs';
import { saveStylePack } from './lib/pack.mjs';
import { auditForWeb } from './lib/web.mjs';
import { LEXICON, lexiconSection } from './lib/lexicon.mjs';

export const name = 'chao-card-style';
export const inject = ['tools', 'skills', 'webServer'];
export const PLUGIN_VERSION = '0.6.0';

const text = {
  schema: { type: 'string' },
  render: (_args, value) => [{ type: 'text', text: value }]
};
const json = value => JSON.stringify(value, null, 2);
const cardParameter = { type: 'object', additionalProperties: true, description: '完整 CardSpec 卡牌定义对象' };
const cardIdParameter = { type: 'string', description: '已收录卡牌的 card_id（与 card 二选一）' };
const textParameter = { type: 'string', description: '要检查的文案；省略时用卡牌的 display_text 或引擎生成文本' };

const SKILL_NAME = 'chao-card-style';
const SKILL_URL = new URL('./skills/SKILL.md', import.meta.url);
const RESOURCE_BASE = { kind: 'directory', path: fileURLToPath(new URL('./skills/', import.meta.url)) };
const INVOCATION = { modelInvocable: true, userInvocable: true };
const DESCRIPTION = '《巢战》卡牌文案规范（K语言简化版）：检查、格式化、批量审计和打包改卡，适配 dsh-plugin-chao-cards。';

const skillProvider = {
  name: 'chao-card-style',
  list: () => Promise.resolve([{ name: SKILL_NAME, description: DESCRIPTION, invocation: INVOCATION, provider: 'chao-card-style', source: 'bundled', resourceBase: RESOURCE_BASE, rank: BUNDLED_SKILL_RANK, locator: SKILL_URL.href }]),
  async get() {
    return { name: SKILL_NAME, description: DESCRIPTION, invocation: INVOCATION, provider: 'chao-card-style', source: 'bundled', resourceBase: RESOURCE_BASE, content: await readFile(SKILL_URL, 'utf8') };
  }
};

export function apply(ctx) {
  const PREFIX = '/chao-card-style/api';
  const sendJson = (response, status, body) => {
    response.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' });
    response.end(JSON.stringify(body));
  };
  ctx.effect(() => ctx.webServer.register({
    kind: 'exact',
    path: PREFIX + '/health',
    handler: (_request, response) => sendJson(response, 200, { ok: true, version: PLUGIN_VERSION })
  }));
  ctx.effect(() => ctx.webServer.register({
    kind: 'exact',
    path: PREFIX + '/audit',
    handler: async (request, response) => {
      try {
        const url = new URL(request.url ?? PREFIX, 'http://localhost');
        const author = (url.searchParams.get('author') ?? '').trim();
        const limit = Math.min(350, Math.max(1, Number(url.searchParams.get('limit')) || 300));
        const result = await auditForWeb({ author, limit });
        sendJson(response, result.ok ? 200 : 500, result);
      } catch (error) {
        sendJson(response, 500, { ok: false, error: String(error?.message ?? error) });
      }
    }
  }));

  ctx.skills.registerProvider(() => skillProvider);


  ctx.tools.register(defineTool({
    name: 'chao_style_types',
    description: '读取语言类型清单：triggers/targets/effects/conditions/durations/terms/kards_phrases/engine_ops/line_prefixes。',
    parameters: { section: { type: 'string', description: '分组名，省略返回全部' } },
    output: text,
    async execute(args) {
      const section = args.section ?? 'all';
      const data = lexiconSection(section);
      if (!data) return json({ ok: false, error: '未知分组', sections: Object.keys(LEXICON) });
      return json(data);
    }
  }));

  ctx.tools.register(defineTool({
    name: 'chao_style_guide',
    description: '读取《巢战》卡牌文案规范（K语言简化版）全文。',
    parameters: {},
    output: text,
    async execute() {
      return await readFile(new URL('./skills/K_STYLE.md', import.meta.url), 'utf8');
    }
  }));

  ctx.tools.register(defineTool({
    name: 'chao_style_check',
    description: '检查一张卡牌的文案是否符合规范、是否漏掉词条/筛选/数值/触发时机。传 card 或 card_id，可选 text。',
    parameters: { card: cardParameter, card_id: cardIdParameter, text: textParameter },
    output: text,
    async execute(args) {
      const chao = await loadChao();
      const result = checkCard({ card: args.card, cardId: args.card_id, text: args.text, chao, registry: chao?.registry, catalog: chao?.catalog });
      return json({ ...result, definition: undefined });
    }
  }));

  ctx.tools.register(defineTool({
    name: 'chao_style_format',
    description: '只做安全格式化：词条行、术语（牌组→牌库、指挥点→资源、加1加1→+1/+1、死亡→阵亡等），不改语义。',
    parameters: { card: cardParameter, card_id: cardIdParameter, text: textParameter },
    output: text,
    async execute(args) {
      const chao = await loadChao();
      let definition = args.card;
      if (!definition && args.card_id && chao?.catalog) definition = chao.catalog.cards.find(item => item.card_id === args.card_id)?.definition;
      const input = args.text ?? definition?.display_text ?? '';
      const result = formatText(input, definition, chao?.registry, {});
      return json({ ...result, definition_name: definition?.name ?? null });
    }
  }));

  ctx.tools.register(defineTool({
    name: 'chao_style_audit',
    description: '批量审计卡库文案：按作者过滤，列出词条行、筛选、数值、触发时机和术语问题。',
    parameters: {
      author: { type: 'string', description: '作者名，省略则审计全部卡牌' },
      only_issues: { type: 'boolean', description: '只返回有问题的卡，默认 true' },
      limit: { type: 'number', description: '最多返回多少张卡，默认 100' }
    },
    output: text,
    async execute(args) {
      const chao = await loadChao();
      if (!chao) return json({ ok: false, error: '找不到 dsh-plugin-chao-cards。请先安装制卡插件，或设置 CHAO_CARDS_DIR。' });
      const result = auditCatalog({ catalog: chao.catalog, registry: chao.registry, chao, author: args.author, onlyIssues: args.only_issues !== false, limit: args.limit ?? 100 });
      return json(result);
    }
  }));

  ctx.tools.register(defineTool({
    name: 'chao_style_pack',
    description: '把改好的 display_text 打包成 chao-cards 卡包（每包 1 至 20 张），返回 folder、pack_file 和可交给 chao_submit_pack 的 cards。',
    parameters: {
      name: { type: 'string', required: true, description: '卡包名称，1 至 32 个字符' },
      author: { type: 'string', required: true, description: '作者署名，1 至 64 个字符' },
      description: { type: 'string', description: '可选卡包简介，最多 300 个字符' },
      cards: { type: 'array', required: true, items: { type: 'object', additionalProperties: true }, description: '1 至 20 项 {card_id, display_text}' },
      allow_warnings: { type: 'boolean', description: '有警告是否仍允许打包，默认 true' }
    },
    output: text,
    async execute(args) {
      const result = await saveStylePack({ name: args.name, author: args.author, description: args.description, entries: args.cards, allowWarnings: args.allow_warnings !== false });
      return json(result);
    }
  }));
}
