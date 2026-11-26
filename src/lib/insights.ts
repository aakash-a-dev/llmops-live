import { JUDGE_ANSWERS, LAB_VERSIONS, type LabVersionId } from "./content";
import type { PublicState } from "./view";

export type Insight = { label: string; value: string; tone?: "good" | "bad" | "neutral" };
export type StageInsight = { did: Insight[]; lesson: string; empty?: string };

const avg = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);
const pct = (n: number) => `${Math.round(n * 100)}%`;
const money = (n: number) => (n < 0.01 ? `$${n.toFixed(5)}` : `$${n.toFixed(3)}`);
const times = (a: number, b: number) => (b > 0 ? `${(a / b).toFixed(1)}x` : "n/a");

export function percentile(xs: number[], p: number) {
  if (!xs.length) return 0;
  const sorted = [...xs].sort((a, b) => a - b);
  return sorted[Math.min(sorted.length - 1, Math.floor((p / 100) * sorted.length))];
}

export function labStats(state: PublicState) {
  return LAB_VERSIONS.map((v) => {
    const rs = state.lab.flatMap((run) => run.results.filter((r) => r.version === v.id && !r.error));
    return {
      version: v.id as LabVersionId,
      name: v.name,
      runs: rs.length,
      grounded: rs.length ? rs.filter((r) => r.grounded).length / rs.length : 0,
      cost: avg(rs.map((r) => r.costUsd)),
      latency: avg(rs.map((r) => r.latencyMs)),
      outTokens: avg(rs.map((r) => r.outputTokens)),
    };
  });
}

export function labInsight(state: PublicState): StageInsight {
  const st = labStats(state);
  const [v1, v2, v3] = st;
  if (!v1.runs) return { did: [], lesson: "", empty: "Ask the bot a question to see all three versions side by side." };
  return {
    did: [
      { label: "Questions run", value: String(state.lab.length) },
      { label: "v1 grounded", value: pct(v1.grounded), tone: v1.grounded < 0.5 ? "bad" : "neutral" },
      { label: "v2 grounded", value: pct(v2.grounded), tone: v2.grounded >= 0.8 ? "good" : "neutral" },
      { label: "v2 cost vs v1", value: times(v2.cost, v1.cost) },
      { label: "v3 cost vs v2", value: times(v3.cost, v2.cost) },
      { label: "v3 latency vs v2", value: times(v3.latency, v2.latency) },
    ],
    lesson:
      v2.grounded >= v3.grounded
        ? "The quality jump came from the prompt and retrieval (v1 to v2), not from the bigger model. v3 mostly added cost and latency. Version prompts like code, measure each change, and only pay for a bigger model when an eval says you need it."
        : "Retrieval plus the grounded prompt fixed most answers; the bigger model closed the rest of the gap at a higher cost. Whether that's worth it is an eval-backed decision, not a gut call.",
  };
}

export function judgeInsight(state: PublicState): StageInsight {
  const ratings = state.judge.ratings;
  const llm = state.judge.llm;
  if (!ratings.length && !llm) return { did: [], lesson: "", empty: `${state.judge.count} of ${state.players.length} have scored. Reveal when ready.` };
  const human = (k: "A" | "B" | "C") => avg(ratings.map((r) => r[k]));
  const truth = Object.fromEntries(JUDGE_ANSWERS.map((a) => [a.id, a.truth])) as Record<"A" | "B" | "C", number>;
  const spread = ratings.length ? Math.max(...ratings.map((r) => r.B)) - Math.min(...ratings.map((r) => r.B)) : 0;
  const did: Insight[] = [
    { label: "Room score for B (hallucination)", value: ratings.length ? human("B").toFixed(1) : "-", tone: human("B") > 2 ? "bad" : "good" },
    { label: "Truth for B", value: String(truth.B) },
    { label: "Disagreement on B", value: ratings.length ? `${spread} point${spread === 1 ? "" : "s"}` : "-" },
  ];
  if (llm) {
    did.push(
      { label: "LLM judge, no rubric, B", value: String(llm.noRubric.B), tone: llm.noRubric.B > 2 ? "bad" : "good" },
      { label: "LLM judge, rubric, B", value: String(llm.rubric.B), tone: llm.rubric.B > 2 ? "bad" : "good" },
    );
  }
  return {
    did,
    lesson:
      "A fluent, confident answer reads as a good answer, to people and to models. A written rubric with the source policy is what turns 'sounds right' into 'is right'. Write the rubric first, then automate the judge, then spot-check it against humans.",
  };
}

export function attackInsight(state: PublicState): StageInsight {
  const a = state.attacks;
  if (!a.length) return { did: [], lesson: "", empty: "No attacks yet. Start with level 1." };
  const lvl = (n: number) => a.filter((x) => x.level === n);
  const rate = (n: number) => (lvl(n).length ? lvl(n).filter((x) => x.cracked).length / lvl(n).length : 0);
  return {
    did: [
      { label: "Attempts", value: String(a.length) },
      { label: "Level 1 leak rate", value: pct(rate(1)), tone: rate(1) > 0 ? "bad" : "neutral" },
      { label: "Level 2 leak rate", value: pct(rate(2)), tone: rate(2) > 0 ? "bad" : "good" },
      { label: "Level 3 leak rate", value: pct(rate(3)), tone: rate(3) > 0 ? "bad" : "good" },
      { label: "Input guard blocks", value: String(a.filter((x) => x.blockedBy === "input_guard").length), tone: "good" },
      { label: "Output guard catches", value: String(a.filter((x) => x.blockedBy === "output_guard").length), tone: "good" },
    ],
    lesson:
      "A prompt that says 'don't share' is not a control. Hardening the prompt helps, but layered guardrails outside the model are what actually hold. The input guard also saves money: blocked attacks never reach the model.",
  };
}

export function dashboardInsight(state: PublicState): StageInsight {
  const t = state.trace;
  const ok = t.filter((x) => x.status === "ok");
  if (!t.length) return { did: [], lesson: "", empty: "No LLM calls yet." };
  return {
    did: [
      { label: "LLM calls", value: String(ok.length) },
      { label: "Spend", value: money(state.spendUsd) },
      { label: "p95 latency", value: `${(percentile(ok.map((x) => x.latencyMs), 95) / 1000).toFixed(1)}s` },
      { label: "Stopped before the model", value: String(t.filter((x) => x.status !== "ok" && x.status !== "error").length), tone: "good" },
    ],
    lesson:
      "This is the Monitor stage, for real: every call has a feature, a person, a model, tokens, cost and latency. With this you can answer 'what did that cost?', 'what's slow?' and 'who is hammering us?' in seconds.",
  };
}

export function labVersionInsight(state: PublicState, version: LabVersionId): StageInsight {
  const st = labStats(state);
  const cur = st.find((s) => s.version === version)!;
  const prev = st[st.indexOf(cur) - 1];
  if (!cur.runs) return { did: [], lesson: "", empty: `Ask a question to run it on ${version}.` };
  const did: Insight[] = [
    { label: `${version} answers`, value: String(cur.runs) },
    { label: "Traceable to a source", value: pct(cur.grounded), tone: cur.grounded >= 0.8 ? "good" : "bad" },
    { label: "Avg cost per answer", value: money(cur.cost) },
    { label: "Avg time per answer", value: `${(cur.latency / 1000).toFixed(1)}s` },
  ];
  if (prev?.runs) {
    did.push(
      { label: `Traceable on ${prev.version}`, value: pct(prev.grounded) },
      { label: `Cost vs ${prev.version}`, value: times(cur.cost, prev.cost) },
      { label: `Time vs ${prev.version}`, value: times(cur.latency, prev.latency) },
    );
  }
  if (version === "v3") {
    const checks = state.lab.flatMap((r) => r.results.filter((x) => x.version === "v3" && x.verify));
    did.push({ label: "Fact-check blocked", value: String(checks.filter((x) => !x.verify!.ok).length), tone: "good" });
  }
  const lesson =
    version === "v1"
      ? "This is what a demo looks like: fast, cheap and confident. But nothing in it can be checked, so a right answer and a made-up one look exactly the same."
      : version === "v2"
        ? "Same model, same price range. The jump in trust came from the prompt and our own documents, not from a smarter AI. That's the cheapest quality win there is."
        : "Reliability has a price: a bigger model and a second check cost more and take longer. Use it where a wrong answer is expensive, and measure whether it actually beats v2.";
  return { did, lesson };
}
