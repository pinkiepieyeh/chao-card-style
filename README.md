# 巢战卡牌文案规范（DSH 插件）

给 [dsh-plugin-chao-cards](https://github.com/xiangwu738-design/Chao) 加一层**文案规范**：按“K 语言简化版”检查、格式化、批量审计和打包改卡。

- 词条单独一行，只写名称和层数。
- 指令不写“使用时：”，直接写效果。
- 目标统一写“所选…”或“选…”；不写“以…为对象”。
- 多个效果用“；”连接，条件用“若…，则…”。
- 术语统一：资源（不用指挥点）、费用/行动费（不用 k）、牌库（不用卡组）、阵亡（不用死亡）、失去词条（不用移除）、+1/+1（不用加1加1）。

## 安装

需要 DSH Desktop、`dsh-plugin-chao-cards` 0.15.0 或更新版本。

```powershell
dsh plugin --profile desktop add "https://github.com/pinkiepieyeh/chao-card-style/releases/download/v0.6.2/dsh-plugin-chao-card-style-0.6.2.tgz"
```

安装后完全退出 DSH Desktop 再打开。

## 工具

| 工具 | 作用 |
|---|---|
| `chao_style_guide` | 读取完整规范 |
| `chao_style_check` | 检查一张卡：词条行、词条缺失、筛选条件、数值、触发时机、术语、随机/消灭等语义 |
| `chao_style_types` | 读取语言类型清单：触发/目标/效果/条件/期限/术语/Kards 奇怪语言/79 个引擎操作 |
| `chao_style_format` | 安全格式化：词条行、牌组→牌库、指挥点→资源、加1加1→+1/+1、死亡→阵亡、一回合一次→（1回合1次） |
| `chao_style_audit` | 批量审计卡库，可按作者过滤 |
| `chao_style_pack` | 把改好的 `display_text` 打成 chao-cards 卡包（1 至 20 张），返回 folder、pack_file 和可交给 `chao_submit_pack` 的 cards |

## 单位和目标

- 只打单位写“1个敌方单位”，不要写“敌方目标”。
- 能打总部写“1个敌方单位或敌方总部”。
- 卡牌写“1张卡牌”，总部不是单位。

## 工作流

1. `chao_style_audit` 找出有问题的卡。
2. 按 `chao_style_guide` 改写 `display_text`；只改文案，不动 abilities。
3. `chao_style_check` 复查，error 清零。
4. `chao_style_pack` 生成卡包；需要提交时再走 chao-cards 的 `chao_submit_pack`。

`chao_style_pack` 只是落盘和校验，**不会**提交 PR，也不会绕过 chao-cards 的审批。

## 适配方式

- 自动定位 `dsh-plugin-chao-cards` 的安装目录（`%USERPROFILE%\.dsh\profiles\desktop\node_modules\dsh-plugin-chao-cards`），也可以用 `CHAO_CARDS_DIR` 指定。
- 读取它的 `runtime/data/catalog.json` 和 `runtime/server/src/validation.js`，用同一套编译结果核对文案。
- 打包时调用它的 `lib/cards.mjs` 里的 `savePack`，和游戏工坊的校验完全一致。
- 找不到 chao-cards 时，`guide` / `check` / `format` 仍可用于纯文本检查。

## 已知边界

- 语义改写（比如“触发山地”→“若己方山地单位≥3…”）需要人按规范写；插件负责发现和兜底，不会擅自改效果。
- 引擎自动文本会漏筛选条件（罪孽、目标词条、兵种、阵营），所以不能直接把 `display_text` 删掉交给引擎。
- 检查是启发式的：warning 需要人工确认，error 是明确的规范/事实冲突。

## 说明书

完整说明书见 [`docs/说明书.md`](docs/说明书.md)，也可以在 release 里下载 DOCX。

## 网页版（点一下检查）

安装并重启 DSH 后，左侧栏会出现「文案检查」图标：

- 点「检查」：默认查全库
- 输入作者后点「检查」，或点「只看我的」：只查某个作者
- 展开卡片：看每条 error/warning 和修正建议
- 点「复制建议文案」：复制安全格式化后的文本（语义问题仍要人工确认）

面板读的是线上 `data/catalog.json`，缓存 5 分钟；服务端接口是 `/chao-card-style/api/audit`。

## 开发

```powershell
node --test
```

## License

MIT
