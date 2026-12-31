---
name: diwen
description: 迪文（Diwen）概念坐标系统使用指引：何时用 diwen_map/diwen_describe、公理②（多义不唯一）与公理④（无概念→verbatim）、semanticApproval=false 恒成立、不伪造。
---

# 迪文（Diwen）概念坐标系统

迪文是一个概念坐标系统：把中文文本映射为带七个数据槽（S1..S7）的概念词与概念数字 id，并可按数字 id 查询概念详情。当前仅支持中文。本说明书告诉你何时使用两个工具、以及必须遵守的边界。

## 何时用 diwen_map

- 用户要求「映射/编码/转成迪文」，或需要中文文本的概念坐标、覆盖率、机器可读语义契约时。
- 参数：`text`（必填，中文文本）；`model`（可选，默认 `deterministic`）；`enhance`（可选，布尔）。
- `model` 取值：
  - `deterministic`（默认）：离线确定性选义 + 机械词根保底，零网络、无需密钥。
  - `off`：关闭选义层，纯机械词形查表（不做上下文消歧）。
  - `auto`：调用本机 Ollama 的 `qwen3:8b` 做模型选义（无需 API 密钥，但需本机已运行 Ollama；模型不可用时回退确定性选义）。
  - `decision`：本地决策模型选义（需本地部署相应决策模型）。`enhance=true` 启用 WSD 增强层（对比定义/few-shot/注记），仅在模型选义路径生效。
- 返回：`contract{status, words[{span, slots{S1..S7}, root{id, s3a, s3b, lemma_zh}}, evidence], uncovered, coverage{contentChars, matchedChars, ratio}}`。
- `contract.status` 三态：`ok`（`uncovered` 为空）、`partial`（部分片段未覆盖进入 `uncovered`）、`unrepresentable`（无可表达概念词根，`words` 为空）。
- 若上下文里出现 `[迪文概念坐标] 词形→...` 的投影消息：
  - `词形→S3a:S3b` 表示该概念有二维坐标；
  - `词形→id:<数字>` 表示该概念无二维坐标（非视觉带），`<数字>` 就是它的概念 id，可直接传给 `diwen_describe`；
  - `词形→verbatim` 表示该片段无对应概念、原文保留。

## 何时用 diwen_describe

- 已有数字概念 id（来自 `diwen_map` 的 `words[].root.id` 或投影里的 `id:<数字>`），需要概念详情时调用：`id` 参数传**数字**。
- 返回：`lemma_zh`（规范中文定义）、`coord`（`s3a:s3b`；无二维视觉带坐标的概念 `coord` 为 `null`，此时用 `id` 识别概念）、`field`、`bfo_type`、`nsm`、`pinyin`（未附读音时为 `null` 或 `[]`）、`definitions`（义项数组，含 `definitionZh` 与 `example`；未进义项表时可能为空，可看 `chainExcerpt`）。
- `ok=false` 表示无此概念或 id 无效：如实报告，不要猜测或编造详情。

## 公理②：自然语→迪文多义不唯一

自然语词可能多义；一个词在句中对应哪个概念需要选义。`off` 是纯机械查表；`deterministic` 是确定性离线选义基线；`auto`/`decision` 用本地模型选义。不同模式可能给出不同结果，重要场景请核对 `lemma_zh` 与 `root.id` 是否符合语境。

## 公理④：无概念→verbatim

没有对应概念的文本片段按原文 verbatim 保留在 `contract.uncovered`（`reason: "no-concept"`），不就近吞并、不伪造概念。汇报时如实给出 `uncovered` 与 `coverage`：`partial` / `unrepresentable` 或出现 `uncovered` 是正常契约结果而非协议错误，不要粉饰成全量覆盖。

## semanticApproval=false（恒成立）

所有返回都带 `semanticApproval:false`：机器一致性校验通过 ≠ 语义正确 ≠ 人工批准。不要宣称映射「已获语义批准」或「保证语义正确」；如实呈现 `status`、`coverage`、`uncovered` 与所用 `model` 模式。

## 不伪造

- 只报告工具实际返回的字段；不编造概念 id、槽位值、拼音、定义或例句。
- 不给 uncovered 片段强行安概念，不改写原文以凑匹配。
- `diwen_describe` 查不到的概念，直接说查不到。

## 许可与署名

迪文作者 Pondsi（https://github.com/Pondsi/Diwen）：《迪文许可协议 v3.0》—— 允许商用、允许再分发；必须署名作者 Pondsi 并附仓库链接；任何使用本项目（全部/部分、改造、变体、分支、衍生、再分发）的项目都必须随附本协议全文并保留排除条款；Anthropic 及其关联方、Claude 相关产品不在授权范围内（不得使用本项目及其变体/衍生品，也不得用于训练、微调、评测等）。
