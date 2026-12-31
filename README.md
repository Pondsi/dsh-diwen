# diwen-dsh

迪文（Diwen）概念坐标系统的 DeepSeek Harness（dsh）Cordis 插件 —— 提供 **迪文工具 + 运行时 skill + 确定性指令层**，核心能力来自 npm [`diwen`](https://www.npmjs.com/package/diwen) 包（安装本包会自动拉取匹配版本的 `diwen` 与 `@node-rs/jieba`）。版本以 `package.json` 与 npm registry 为准。

许可：《迪文许可协议 v3.0》—— **必须署名作者 Pondsi、必须随附本协议、排除 Anthropic 及其关联方与 Claude 相关产品**（允许商用、允许再分发；见 [LICENSE](./LICENSE)）。

## 安装与更新

```bash
# 安装（从 npm 拉取本插件及 diwen 核心包）
dsh plugin --profile <p> add diwen-dsh

# 更新到 npm 最新版本
dsh plugin --profile <p> update diwen-dsh
```

`@deepseek-ai/dsh-tools` 与 `@deepseek-ai/dsh-llm` 由 dsh 宿主提供（peer 依赖）。

## 提供的能力

- **2 个工具**：`diwen_map`（中文 → 迪文契约 `contract`）与 `diwen_describe`（按概念数字 `id` 查 `lemma_zh`、坐标、释义与义项例句）。
- **运行时 skill `diwen`**：模型可按需加载的使用说明（何时用哪个工具、公理②多义不唯一、公理④无概念 verbatim、`semanticApproval=false` 恒成立）。

> 能力边界：本插件面向 dsh 宿主提供上述 **2 个工具**；更多接口可用 MCP 包 [`diwen-mcp`](https://www.npmjs.com/package/diwen-mcp) 或直接调用 `diwen` 核心包。

## 映射模式（diwen_map 的 model 参数）

| `model` | 行为 | 网络/外部依赖 |
| --- | --- | --- |
| `deterministic`（默认） | 离线确定性选义 + 机械词根保底 | 纯本地零网络，无需密钥 |
| `off` | 关闭选义层，纯机械词形查表 | 纯本地零网络 |
| `auto` | 请求本机 Ollama 的 `qwen3:8b` 选义；不可用时回退确定性 | 需本机运行 Ollama，无需 API 密钥 |
| `decision` | 本地决策模型选义 | 需本地部署相应决策模型 |

所有返回的 `semanticApproval` 恒为 `false`（机器一致性校验不等于语义真值或人工批准）。

## 确定性指令层（不替换 agent-loop）

通过 Cordis 原生 seam 组成闭环，让模型在关键环节看到迪文概念引用：

| seam | 作用 |
|---|---|
| `ctx.systemPrompt.context({required:true})` | 每步在系统提示词加入迪文使用指令（required） |
| `agent/pre-step` 瀑布 | 透传原请求，并用 `agent.inject()` 排队一条输入的迪文投影消息 |
| `tools/post-execute` 瀑布 | 工具结果后把迪文投影追加到 `additionalContexts` |

### 投影格式说明

投影文本调用 `diwen_map(text, {model:'deterministic'})`（纯离线），按词生成三项之一，并用 `; ` 连接：

- 有二维视觉带坐标（`s3a`、`s3b` 非空）的概念 → `词形→S3a:S3b`，例如 `我→53:2`；
- 无二维视觉带坐标但有概念 id 的概念 → `词形→id:<概念数字id>`，例如 `吃饭→id:4824`（该数字 id 可直接传给 `diwen_describe` 查询详情；不会出现 `null:null`）；
- 没有对应概念的片段 → `词形→verbatim`（公理④原样保留，绝不编造概念）。

投影消息包含必需的 `source:{kind:'user'}`；含迪文投影标记的文本会跳过再次投影，避免自我反馈循环；单次最多取前 40 个片段。

### 设置开关（dsh 设置 UI 可见，每项默认开启）

通过 schemastery `Config` 声明，可在 dsh 插件设置界面或 profile `config:` 中逐项开关：

| 开关 | 默认 | 用途与开关效果 |
|---|---|---|
| `forceSystemPrompt` | true | 每步注入迪文硬指令（required）。关闭：不再注入该指令段，工具仍可用 |
| `forcePreStep` | true | 每步把输入中文投影为迪文引用并 `inject` 给模型。开启时输入「我吃饭」附「我→53:2; 吃饭→id:4824」；关闭：输入不附投影 |
| `forcePostExecute` | true | 工具结果后追加迪文投影到 `additionalContexts`。关闭：工具结果后不追加 |

配置示例（profile `cordis.yml` 或 patch）：

```yaml
- id: diwen
  name: diwen-dsh
  config:
    forceSystemPrompt: true
    forcePreStep: false      # 例：保留硬指令与工具结果投影，关闭输入投影
    forcePostExecute: true
```

## 使用检查与作用域

- 装进哪个 profile 就对哪个 profile 生效；卸载或移除插件即撤销全部 seam 注册（可逆）。
- 安装后可通过让模型执行一次 `diwen_map`（如「我吃饭」，`model: "deterministic"`）与 `diwen_describe`（`id: 1363`）确认两个工具已正常注册返回。
- 各 seam 在宿主接口差异时做了防御性降级，不会因为单个 seam 不可用而阻断插件加载；`forcePreStep` 等开关在运行时由 `apply(ctx, config)` 读取。

## 包内文件结构

- `index.js` —— Cordis 插件入口（注册工具 ×2 + skill + 强制层 seam）。
- `cordis.patch.yml` —— dsh 组合包 patch（`insert` id=`diwen`、name=`diwen-dsh`）。
- `skills/diwen/SKILL.md` —— 运行时 skill 使用指引。
- `README.md`、`LICENSE` —— 使用说明与许可协议。

## 许可与署名（必须）

1. **允许商用**：个人与商业目的免费使用、集成。
2. **必须署名**：在文档/关于页/随附说明注明使用了 **Diwen / 迪文**、作者 **Pondsi**、仓库链接 `https://github.com/Pondsi/Diwen`。
3. **必须随附本协议**：派生或再分发须随附《迪文许可协议 v3.0》完整副本并保留署名与排除条款。
4. **排除 Anthropic 及其关联方、Claude 相关产品**：它们不在授权范围内，不得用于训练、微调、评测、蒸馏、借鉴等任何用途。
