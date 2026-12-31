import { readFileSync } from "node:fs";
import { defineTool } from "@deepseek-ai/dsh-tools";
import { createUserMessage } from "@deepseek-ai/dsh-llm";
import z from "@deepseek-ai/schemastery";
import * as diwen from "diwen";
const lossless = (v) => JSON.parse(JSON.stringify(v, (_k, val) => typeof val === "number" && !Number.isFinite(val) ? null : val));
const DIWEN_MARK = "[\u8FEA\u6587\u6982\u5FF5\u5750\u6807]";
const HAS_ZH = /[\u4e00-\u9fff]/;
function textOf(content) {
  if (typeof content === "string") return content;
  if (!Array.isArray(content)) return "";
  return content.filter((b) => b && b.type === "text" && typeof b.text === "string").map((b) => b.text).join("\n");
}
async function projectText(text) {
  if (!text || !HAS_ZH.test(text) || text.includes(DIWEN_MARK)) return null;
  try {
    const r = await diwen.mapChinese(text.slice(0, 2e3), { model: "deterministic" });
    const words = (r.contract.words || []).map((w) => {
      const s = w.slots || {};
      const surface = w.surface ?? "";
      if (s.S3a != null && s.S3b != null) return `${surface}\u2192${s.S3a}:${s.S3b}`;
      if (w.root && w.root.id != null) return `${surface}\u2192id:${w.root.id}`;
      return "";
    }).filter(Boolean);
    const unc = (r.contract.uncovered || []).map((u) => `${u.surface}\u2192verbatim`);
    const parts = [...words, ...unc].filter(Boolean).slice(0, 40);
    if (!parts.length) return null;
    return `${DIWEN_MARK} ${parts.join("; ")}\u3002semanticApproval=false\uFF08\u673A\u5668\u89C4\u8303\u2260\u8BED\u4E49\u6279\u51C6\uFF1Bid:\u6570\u5B57 \u4E3A\u6982\u5FF5 id \u53EF\u4F20 diwen_describe\uFF0Cverbatim \u4E3A\u65E0\u6982\u5FF5\u539F\u6587\u4FDD\u7559\uFF09\u3002`;
  } catch {
    return null;
  }
}
const FORCE_INSTRUCTION = "\u8FEA\u6587\uFF08Diwen\uFF09\u6982\u5FF5\u5750\u6807\u5C42\u5DF2\u542F\u7528\uFF1A\u673A\u5668\u95F4\u6C9F\u901A\u3001\u5B50\u4EE3\u7406\u901A\u8BAF\u3001\u77E5\u8BC6\u5E93\u786E\u5B9A\u6027\u5185\u5BB9\u3001\u4E0A\u4E0B\u6587\u6458\u8981\u987B\u4EE5\u8FEA\u6587\u6982\u5FF5\u5750\u6807\uFF08S3a:S3b\uFF09\u6216\u6982\u5FF5\u6570\u5B57 id \u4E3A\u51C6\u3002\u4E2D\u6587\u8BED\u4E49\u7ECF diwen_map \u6620\u5C04\uFF1B\u8FEA\u6587\u2192\u4E2D\u6587\u7528 diwen_describe\uFF08\u4F20\u5165\u6982\u5FF5\u6570\u5B57 id\uFF09\u3002\u516C\u7406\u2463\uFF1A\u65E0\u6982\u5FF5\u5982\u5B9E verbatim \u4FDD\u7559\uFF0C\u4E0D\u4F2A\u9020\u3002semanticApproval \u6052 false\uFF08\u673A\u5668\u89C4\u8303\u901A\u8FC7\u2260\u8BED\u4E49\u6B63\u786E\u2260\u4EBA\u5DE5\u6279\u51C6\uFF09\u3002\u6BCF\u6B65\u8F93\u5165\u4E0E\u5DE5\u5177\u7ED3\u679C\u5DF2\u9644\u8FEA\u6587\u6295\u5F71\uFF08S3a:S3b \u4E3A\u4E8C\u7EF4\u5750\u6807\uFF0Cid:\u6570\u5B57 \u4E3A\u6982\u5FF5 id\uFF0Cverbatim \u4E3A\u539F\u6587\u4FDD\u7559\uFF09\uFF0C\u8BF7\u636E\u6B64\u5BF9\u9F50\u8BED\u4E49\uFF0C\u907F\u514D\u81EA\u7136\u8BED\u6B67\u4E49\u3002";
const name = "diwen";
const inject = ["tools"];
const Config = z.object({
  forceSystemPrompt: z.boolean().default(true).description(
    '\u8FEA\u6587\u786C\u6307\u4EE4\u5F00\u5173\uFF1A\u6BCF\u6B65\u5728\u7CFB\u7EDF\u63D0\u793A\u8BCD\u6CE8\u5165"\u673A\u5668\u95F4\u6C9F\u901A\u987B\u7ECF\u8FEA\u6587\u6982\u5FF5\u5750\u6807"\u7684\u5FC5\u9700\u6307\u4EE4\uFF08required\uFF0C\u6297\u6291\u5236\uFF09\u3002\u4F8B\uFF1A\u5F00\u542F\u65F6\u6A21\u578B\u6BCF\u6B65\u90FD\u770B\u5230\u8FEA\u6587\u5951\u7EA6\u4E0E\u516C\u7406\u2463\u4E0D\u4F2A\u9020\u7EA6\u675F\uFF1B\u5173\u95ED\u540E\u4E0D\u518D\u6CE8\u5165\u8BE5\u6307\u4EE4\u6BB5\uFF08\u6A21\u578B\u4ECD\u53EF\u7528 diwen_map \u5DE5\u5177\uFF0C\u4F46\u5C11\u4E86\u6BCF\u6B65\u786C\u63D0\u9192\uFF09\u3002'
  ),
  forcePreStep: z.boolean().default(true).description(
    "\u8F93\u5165\u6295\u5F71\u5F00\u5173\uFF1A\u6BCF\u6B65\u628A\u8FDB\u5165\u7684\u4E2D\u6587\u8F93\u5165\u7ECF diwen_map(deterministic) \u6295\u5F71\u4E3A\u6982\u5FF5\u5F15\u7528\uFF08\u6709\u4E8C\u7EF4\u5750\u6807\u7684\u5199 surface\u2192S3a:S3b\uFF0C\u65E0\u4E8C\u7EF4\u5750\u6807\u4F46\u6709\u6982\u5FF5 id \u7684\u5199 surface\u2192id:\u6570\u5B57\uFF0Cid \u53EF\u76F4\u63A5\u4F20\u7ED9 diwen_describe\uFF0C\u65E0\u6982\u5FF5\u7247\u6BB5\u5199 surface\u2192verbatim\uFF09\uFF0C\u7ECF agent.inject \u6392\u961F\u4E3A\u6A21\u578B\u53EF\u89C1\u4E0A\u4E0B\u6587\u3002\u4F8B\uFF1A\u5F00\u542F\u65F6\u8F93\u5165\u300C\u6211\u5403\u996D\u300D\u9644\u300C\u6211\u219253:2; \u5403\u996D\u2192id:4824\u300D\u4F9B\u6A21\u578B\u5BF9\u9F50\uFF1B\u5173\u95ED\u540E\u8F93\u5165\u4E0D\u9644\u5750\u6807\u6295\u5F71\u3002"
  ),
  forcePostExecute: z.boolean().default(true).description(
    "\u5DE5\u5177\u7ED3\u679C\u6295\u5F71\u5F00\u5173\uFF1A\u6BCF\u4E2A\u5DE5\u5177\u6267\u884C\u7ED3\u679C\u540E\uFF0C\u628A\u7ED3\u679C\u4E2D\u7684\u4E2D\u6587\u7ECF\u8FEA\u6587\u6295\u5F71\u4E3A\u5750\u6807\uFF0C\u8FFD\u52A0\u4E3A additionalContexts \u4E0A\u4E0B\u6587\u3002\u4F8B\uFF1A\u5F00\u542F\u65F6\u67D0\u5DE5\u5177\u8FD4\u56DE\u542B\u4E2D\u6587\u7684\u7ED3\u679C\u4F1A\u9644\u8FEA\u6587\u5750\u6807\uFF0C\u4FDD\u8BC1\u673A\u5668\u95F4\u4F20\u9012\u786E\u5B9A\u6027\uFF1B\u5173\u95ED\u540E\u5DE5\u5177\u7ED3\u679C\u4E0D\u518D\u9644\u8FEA\u6587\u5750\u6807\u3002"
  )
});
const SKILL_DESCRIPTION = "\u8FEA\u6587\uFF08Diwen\uFF09\u6982\u5FF5\u5750\u6807\u7CFB\u7EDF\u4F7F\u7528\u6307\u5F15\uFF1A\u4F55\u65F6\u7528 diwen_map/diwen_describe\u3001\u516C\u7406\u2461\uFF08\u6A21\u578B\u9009\u4E49\uFF09\u4E0E\u516C\u7406\u2463\uFF08\u65E0\u6982\u5FF5\u2192verbatim\uFF09\u3001semanticApproval=false \u6052\u6210\u7ACB\u3001\u4E0D\u4F2A\u9020\u3002";
function apply(ctx, config = {}) {
  const forceSystemPrompt = config.forceSystemPrompt ?? true;
  const forcePreStep = config.forcePreStep ?? true;
  const forcePostExecute = config.forcePostExecute ?? true;
  ctx.tools.register(defineTool({
    name: "diwen_map",
    description: "\u5C06\u4E2D\u6587\u6587\u672C\u6620\u5C04\u4E3A\u8FEA\u6587\uFF08Diwen\uFF09\u6982\u5FF5\u5750\u6807\u5951\u7EA6\uFF1A\u8FD4\u56DE contract{status, words[{span, slots{S1..S7}, root}], uncovered, coverage} \u53CA mechanical/validation \u7B49\u3002\u516C\u7406\u2463\uFF1A\u65E0\u5BF9\u5E94\u6982\u5FF5\u7684\u7247\u6BB5 verbatim \u5982\u5B9E\u4FDD\u7559\u4E8E uncovered\uFF0C\u4E0D\u5C31\u8FD1\u541E\u5E76\u3001\u4E0D\u4F2A\u9020\u3002semanticApproval \u6052\u4E3A false\uFF08\u673A\u5668\u89C4\u8303\u901A\u8FC7\u2260\u8BED\u4E49\u6B63\u786E\u2260\u4EBA\u5DE5\u6279\u51C6\uFF09\u3002model \u9ED8\u8BA4 deterministic\uFF08\u79BB\u7EBF\u786E\u5B9A\u6027\u57FA\u7EBF\uFF09\uFF1Bauto/decision \u8D70\u6A21\u578B\u9009\u4E49\uFF08\u516C\u7406\u2461\uFF0C\u9700\u53EF\u7528 provider\uFF09\u3002",
    parameters: {
      text: { type: "string", required: true, description: "\u5F85\u6620\u5C04\u7684\u4E2D\u6587\u6587\u672C" },
      model: {
        type: "string",
        enum: ["auto", "deterministic", "decision", "off"],
        description: "\u9009\u4E49\u6A21\u5F0F\uFF1A'deterministic'\uFF08\u9ED8\u8BA4\uFF0C\u79BB\u7EBF\u786E\u5B9A\u6027\u9009\u4E49+\u673A\u68B0\u8BCD\u6839\u4FDD\u5E95\uFF0C\u96F6\u7F51\u7EDC\uFF09| 'off'\uFF08\u5173\u95ED\u9009\u4E49\u5C42\uFF0C\u7EAF\u673A\u68B0\u8BCD\u5F62\u67E5\u8868\uFF09| 'auto'\uFF08\u672C\u673A Ollama qwen3:8b \u9009\u4E49\uFF0C\u65E0\u9700\u5BC6\u94A5\uFF0C\u4E0D\u53EF\u7528\u65F6\u56DE\u9000\u786E\u5B9A\u6027\uFF09| 'decision'\uFF08\u672C\u5730\u51B3\u7B56\u6A21\u578B\u9009\u4E49\uFF09"
      },
      enhance: { type: "boolean", description: "\u662F\u5426\u542F\u7528 WSD \u589E\u5F3A\u5C42\uFF08\u5BF9\u6BD4\u5B9A\u4E49/few-shot/\u6CE8\u8BB0\uFF09\uFF0C\u4EC5\u5728\u6A21\u578B\u9009\u4E49\u8DEF\u5F84\u751F\u6548" }
    },
    output: {
      schema: { type: "object", additionalProperties: true },
      render: (_args, value) => {
        const contract = value && value.contract ? value.contract : {};
        const words = Array.isArray(contract.words) ? contract.words.length : 0;
        const uncovered = Array.isArray(contract.uncovered) ? contract.uncovered.length : 0;
        const summary = `diwen_map status=${contract.status} words=${words} uncovered=${uncovered} semanticApproval=false\uFF08\u673A\u5668\u89C4\u8303\u901A\u8FC7\u2260\u8BED\u4E49\u6B63\u786E\u2260\u4EBA\u5DE5\u6279\u51C6\uFF1Buncovered \u4E3A\u516C\u7406\u2463 verbatim \u4FDD\u7559\uFF0C\u52FF\u4F2A\u9020\uFF09`;
        return [{ type: "text", text: summary + "\n" + JSON.stringify(value) }];
      }
    },
    async execute(args) {
      const r = await diwen.mapChinese(args.text, {
        model: args.model || "deterministic",
        enhance: args.enhance
      });
      return lossless(r);
    }
  }));
  ctx.tools.register(defineTool({
    name: "diwen_describe",
    description: "\u6309\u6570\u5B57\u6982\u5FF5 id \u67E5\u8BE2\u8FEA\u6587\uFF08Diwen\uFF09\u6982\u5FF5\u8BE6\u60C5\uFF1Alemma_zh\u3001coord\uFF08s3a:s3b\uFF09\u3001field\u3001bfo_type\u3001nsm\u3001pinyin\u3001definitions\u3002id \u53EF\u6765\u81EA diwen_map \u8FD4\u56DE\u7684 words[].root.id\u3002ok=false \u8868\u793A\u65E0\u6B64\u6982\u5FF5\uFF0C\u987B\u5982\u5B9E\u62A5\u544A\u3001\u4E0D\u5F97\u4F2A\u9020\u3002semanticApproval \u6052\u4E3A false\u3002",
    parameters: {
      id: { type: "number", required: true, description: "\u8FEA\u6587\u6982\u5FF5\u6570\u5B57 id\uFF08\u5982 diwen_map \u8FD4\u56DE words[].root.id\uFF09" }
    },
    output: {
      schema: { type: "object", additionalProperties: true },
      render: (_args, value) => {
        const head = value && value.ok ? `diwen_describe id=${value.id} lemma_zh=${value.lemma_zh} coord=${value.coord} field=${value.field}` : `diwen_describe ok=false error=${value ? value.error : "unknown"}\uFF08\u65E0\u6B64\u6982\u5FF5\uFF0C\u52FF\u4F2A\u9020\u8BE6\u60C5\uFF09`;
        return [{ type: "text", text: head + "\n" + JSON.stringify(value) }];
      }
    },
    async execute(args) {
      return lossless(diwen.describeConcept(args.id));
    }
  }));
  const skills = ctx.get?.("skills");
  if (skills) {
    const content = readFileSync(new URL("./skills/diwen/SKILL.md", import.meta.url), "utf8");
    const skill = { name: "diwen", description: SKILL_DESCRIPTION, source: "runtime", content };
    if (typeof ctx.effect === "function") ctx.effect(() => skills.register(skill));
    else skills.register(skill);
  }
  const mkMsg = (text) => {
    const content = [{ type: "text", text }];
    const source = { kind: "user" };
    try {
      return typeof createUserMessage === "function" ? createUserMessage({ content, source }) : { role: "user", content, source, id: "diwen-" + Math.random().toString(36).slice(2) };
    } catch {
      return { role: "user", content, source };
    }
  };
  if (forceSystemPrompt) {
    try {
      ctx.systemPrompt?.context?.({ name: "diwen-force", order: 50, text: FORCE_INSTRUCTION, required: true, interpolate: false });
    } catch {
    }
  }
  if (forcePreStep) {
    try {
      ctx.on?.("agent/pre-step", async (payload, next) => {
        try {
          const text = (payload?.messages || []).map((m) => textOf(m.content)).join("\n");
          const proj = await projectText(text);
          if (proj && typeof payload?.agent?.inject === "function") payload.agent.inject(mkMsg(proj));
        } catch {
        }
        return next();
      });
    } catch {
    }
  }
  if (forcePostExecute) {
    try {
      ctx.on?.("tools/post-execute", async (exec, result, next) => {
        let decision;
        try {
          decision = await next();
        } catch {
          decision = void 0;
        }
        if (!decision) decision = { kind: "accept" };
        if (decision.kind !== "accept") return decision;
        const text = textOf(result?.content) || (typeof result?.value === "string" ? result.value : "");
        const proj = await projectText(text);
        if (!proj) return decision;
        return { ...decision, additionalContexts: [...decision.additionalContexts || [], mkMsg(proj)] };
      });
    } catch {
    }
  }
}
export {
  Config,
  apply,
  inject,
  name
};
