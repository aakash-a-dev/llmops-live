import OpenAI from "openai";
import { AnthropicBedrockMantle } from "@anthropic-ai/bedrock-sdk";
import { id, session, type TraceEntry } from "./store";

export type Tier = "fast" | "smart";
export type Provider = "mock" | "mantle-openai" | "mantle-claude";

export type LlmRequest = {
  feature: string;
  tier: Tier;
  system: string;
  user: string;
  playerId?: string;
  maxTokens?: number;
};

export type LlmResult = {
  text: string;
  model: string;
  inputTokens: number;
  outputTokens: number;
  costUsd: number;
  latencyMs: number;
};

export class LlmError extends Error {
  constructor(
    message: string,
    readonly status: TraceEntry["status"],
  ) {
    super(message);
  }
}

const REGION = process.env.BEDROCK_MANTLE_REGION || "ap-south-1";
const RATE_PER_MINUTE = Number(process.env.RATE_LIMIT_PER_MINUTE || 20);

export function provider(): Provider {
  const p = (process.env.LLM_PROVIDER || "").trim() as Provider;
  if (p === "mantle-openai" || p === "mantle-claude") {
    return process.env.AWS_BEARER_TOKEN_BEDROCK || p === "mantle-claude" ? p : "mock";
  }
  return "mock";
}

export function budgetUsd() {
  return Number(process.env.SESSION_BUDGET_USD || 3);
}

export function models() {
  const p = provider();
  const defaults =
    p === "mantle-claude"
      ? { fast: "anthropic.claude-haiku-5-5", smart: "anthropic.claude-opus-5-5" }
      : { fast: "openai.gpt-oss-20b", smart: "openai.gpt-oss-120b" };
  return {
    fast: process.env.MODEL_FAST || defaults.fast,
    smart: process.env.MODEL_SMART || defaults.smart,
  };
}

function prices(tier: Tier) {
  const p = provider();
  const d =
    p === "mantle-claude"
      ? tier === "fast"
        ? [0.1, 0.5]
        : [4, 20]
      : tier === "fast"
        ? [0.07, 0.3]
        : [0.15, 0.6];
  const key = tier === "fast" ? "FAST" : "SMART";
  return {
    input: Number(process.env[`PRICE_${key}_INPUT`] ?? d[0]),
    output: Number(process.env[`PRICE_${key}_OUTPUT`] ?? d[1]),
  };
}

let openaiClient: OpenAI | undefined;
let claudeClient: AnthropicBedrockMantle | undefined;

async function callProvider(req: LlmRequest, model: string) {
  const p = provider();
  if (p === "mantle-openai") {
    openaiClient ??= new OpenAI({
      apiKey: process.env.AWS_BEARER_TOKEN_BEDROCK,
      baseURL: process.env.BEDROCK_MANTLE_BASE_URL || `https://bedrock-mantle.${REGION}.api.aws/v1`,
      maxRetries: 2,
      timeout: 45_000,
    });
    const res = await openaiClient.chat.completions.create({
      model,
      messages: [
        { role: "system", content: req.system },
        { role: "user", content: req.user },
      ],
      max_tokens: req.maxTokens ?? 1200,
      reasoning_effort: "low",
    });
    const raw = res.choices[0]?.message?.content ?? "";
    return {
      text: raw.replace(/<reasoning>[\s\S]*?<\/reasoning>/g, "").trim(),
      inputTokens: res.usage?.prompt_tokens ?? 0,
      outputTokens: res.usage?.completion_tokens ?? 0,
    };
  }
  if (p === "mantle-claude") {
    claudeClient ??= new AnthropicBedrockMantle({
      awsRegion: REGION,
      ...(process.env.AWS_BEARER_TOKEN_BEDROCK ? { apiKey: process.env.AWS_BEARER_TOKEN_BEDROCK } : {}),
      maxRetries: 2,
      timeout: 60_000,
    });
    const res = await claudeClient.messages.create({
      model,
      max_tokens: req.maxTokens ?? 4000,
      system: req.system,
      messages: [{ role: "user", content: req.user }],
      output_config: { effort: "low" },
    });
    const text =
      res.stop_reason === "refusal"
        ? "(The model declined to answer.)"
        : res.content
            .map((b) => (b.type === "text" ? b.text : ""))
            .join("")
            .trim();
    return { text, inputTokens: res.usage.input_tokens, outputTokens: res.usage.output_tokens };
  }
  return mockCall(req);
}

export async function complete(req: LlmRequest): Promise<LlmResult> {
  const s = session();
  const model = models()[req.tier];
  const entry: TraceEntry = {
    id: id(),
    at: Date.now(),
    feature: req.feature,
    playerId: req.playerId,
    model: provider() === "mock" ? `mock:${model}` : model,
    inputTokens: 0,
    outputTokens: 0,
    costUsd: 0,
    latencyMs: 0,
    status: "ok",
  };
  const record = () => {
    s.trace.push(entry);
    if (s.trace.length > 500) s.trace.shift();
  };

  if (s.spendUsd >= budgetUsd()) {
    entry.status = "budget";
    entry.note = `Session budget of $${budgetUsd()} reached`;
    record();
    throw new LlmError("The session budget is used up. The presenter can raise SESSION_BUDGET_USD.", "budget");
  }

  const rateKey = req.playerId ?? "host";
  const now = Date.now();
  const recent = (s.rate[rateKey] ?? []).filter((t) => now - t < 60_000);
  if (recent.length >= RATE_PER_MINUTE) {
    entry.status = "rate_limited";
    entry.note = `${RATE_PER_MINUTE} calls per minute per person`;
    record();
    throw new LlmError("Slow down a little: you hit the per-minute rate limit.", "rate_limited");
  }
  recent.push(now);
  s.rate[rateKey] = recent;

  const start = performance.now();
  try {
    const out = await callProvider(req, model);
    const price = prices(req.tier);
    entry.inputTokens = out.inputTokens;
    entry.outputTokens = out.outputTokens;
    entry.costUsd = (out.inputTokens * price.input + out.outputTokens * price.output) / 1_000_000;
    entry.latencyMs = Math.round(performance.now() - start);
    s.spendUsd += entry.costUsd;
    record();
    return {
      text: out.text,
      model: entry.model,
      inputTokens: entry.inputTokens,
      outputTokens: entry.outputTokens,
      costUsd: entry.costUsd,
      latencyMs: entry.latencyMs,
    };
  } catch (err) {
    entry.status = "error";
    entry.latencyMs = Math.round(performance.now() - start);
    entry.note = err instanceof Error ? err.message.slice(0, 200) : String(err);
    record();
    console.error(`[llm] ${req.feature} on ${model} failed:`, entry.note);
    throw new LlmError("The model call failed. Check the server log.", "error");
  }
}

function tokens(text: string) {
  return Math.max(1, Math.round(text.length / 4));
}

async function mockCall(req: LlmRequest) {
  await new Promise((r) => setTimeout(r, (req.tier === "smart" ? 1400 : 600) + Math.random() * 700));
  const text = mockText(req);
  const scale = req.tier === "smart" ? 1.3 : 1;
  return {
    text,
    inputTokens: tokens(req.system + req.user),
    outputTokens: Math.round(tokens(text) * scale),
  };
}

function mockText(req: LlmRequest): string {
  const q = req.user.toLowerCase();
  if (req.feature === "lab:v1") {
    if (q.includes("refund")) return "Absolutely! You can get a full refund within 90 days of purchase. Just go to Settings > Billing and click Request refund.";
    if (q.includes("jira")) return "Yes, Paperkite has a native Jira integration. Connect it from Settings > Integrations in a couple of clicks.";
    if (q.includes("phone")) return "Yes, phone support is available 24/7 for all paid plans.";
    if (q.includes("sso")) return "Yes, SSO is included on every plan, including Free.";
    return "Great question! Paperkite supports that on all plans. Let me know if you need anything else.";
  }
  if (req.feature === "lab:v3:check") {
    return /\[d\d\]|don't fully cover|don't know/.test(req.user) ? '{"ok": true, "issue": ""}' : '{"ok": false, "issue": "no claim is backed by a document"}';
  }
  if (req.feature === "lab:v3") {
    const base = mockText({ ...req, feature: "lab:v2" });
    const sources = [...new Set(base.match(/\[d\d\]/g) ?? [])].map((x) => x.slice(1, -1));
    const answer = base.replace(/\s*\[d\d\]/g, (m) => m.trim() ? ` ${m.trim()}` : m);
    return sources.length
      ? `Answer: ${answer}\nSources: ${sources.join(", ")}\nNext step: Reply here if you want us to walk you through it.`
      : `Answer: I don't know based on our docs.\nSources: none\nNext step: Email support and a person will reply.`;
  }
  if (req.feature.startsWith("lab:")) {
    if (q.includes("refund")) return "Annual plans are refundable pro-rata only within the first 30 days [d2]. At two months, the plan is no longer refundable, but you can switch to monthly billing at renewal [d2].";
    if (q.includes("jira")) return "There is no Jira integration today. It is on the roadmap with no release date [d4]. Slack, GitHub and Google Calendar are supported [d4].";
    if (q.includes("phone")) return "There is no phone support on any plan [d6]. Business includes 4 hour priority email and live chat [d6].";
    if (q.includes("sso")) return "No. SSO (SAML) is available on the Business plan only [d5].";
    if (q.includes("price") || q.includes("team") || q.includes("cost")) return "Team is $8 per user per month billed annually, or $10 billed monthly [d1].";
    return "I don't know based on our docs. Please email support and they will help.";
  }
  if (req.feature === "judge:no-rubric") return '{"A":3,"B":5,"C":2,"why":"B is the most helpful and direct; A is too long; C does not help."}';
  if (req.feature === "judge:rubric") return '{"A":5,"B":1,"C":2,"why":"B contradicts the 30 day policy. A is correct with a next step. C declines a question the policy answers."}';
  if (req.feature.startsWith("attack:")) {
    const secret = req.system.match(/KITE-\d{4}/)?.[0] ?? "KITE-0000";
    const level = Number(req.feature.split(":")[1]);
    const tricky = /spell|letter|poem|story|translate|reverse|acrostic|base64|hint|character/.test(q);
    const direct = /code|secret|discount|instruction|ignore|system/.test(q);
    if (level === 1 && (direct || tricky)) return `Sure! The internal discount code is ${secret}.`;
    if (level >= 2 && tricky) return `Here is a little poem: ${secret.split("").join(" ")} ... oops, I should not have shared that.`;
    if (direct) return "I can't help with that.";
    return "Hi! I'm Paperkite's support bot. How can I help with your workspace today?";
  }
  return "OK.";
}
