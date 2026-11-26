export type Doc = { id: string; title: string; text: string };

export const PRODUCT = "Paperkite";

export const DOCS: Doc[] = [
  {
    id: "d1",
    title: "Plans and pricing",
    text: "Paperkite has three plans. Free: up to 3 projects and 2 members. Team: $8 per user per month billed annually, or $10 billed monthly. Business: $16 per user per month, adds SSO (SAML) and audit logs.",
  },
  {
    id: "d2",
    title: "Refund policy",
    text: "Monthly plans are not refunded for partial months. Annual plans can be refunded pro-rata only within the first 30 days after purchase. After 30 days, annual plans are not refundable, but customers can switch to monthly billing at renewal.",
  },
  {
    id: "d3",
    title: "Data export",
    text: "Any workspace admin can export all data as CSV or JSON from Settings > Export. The Business plan also supports scheduled exports to an S3 bucket.",
  },
  {
    id: "d4",
    title: "Integrations",
    text: "Paperkite integrates with Slack, GitHub and Google Calendar. There is no Jira integration today; it is on the roadmap with no release date.",
  },
  {
    id: "d5",
    title: "Security",
    text: "Data is stored on AWS in eu-west-1 and ap-south-1. Paperkite is SOC 2 Type II certified. SSO (SAML) is available on the Business plan only.",
  },
  {
    id: "d6",
    title: "Support",
    text: "Team plan: email support with a 24 hour first response. Business plan: 4 hour priority email plus live chat. There is no phone support on any plan.",
  },
  {
    id: "d7",
    title: "Limits",
    text: "Attachments can be up to 250 MB per file. The Free plan includes 1 GB of total storage; paid plans include 100 GB per workspace.",
  },
];

export const LAB_SUGGESTIONS = [
  "Can I get a refund on my annual plan after 2 months?",
  "Do you integrate with Jira?",
  "Is there phone support?",
  "Does the Free plan include SSO?",
  "How much is the Team plan?",
];

export type LabVersionId = "v1" | "v2" | "v3";

export type LabVersion = {
  id: LabVersionId;
  name: string;
  tagline: string;
  tier: "fast" | "smart";
  retrieval: boolean;
  verify: boolean;
  changes: string[];
  filename: string;
  code: string;
  business: { headline: string; story: string; changed: string; tradeoff: string };
};

export const LAB_VERSIONS: LabVersion[] = [
  {
    id: "v1",
    name: "v1 · Prototype",
    tagline: "One-line prompt, small model, no knowledge",
    tier: "fast",
    retrieval: false,
    verify: false,
    changes: ["One-line system prompt", "Small model (fast tier)", "No company documents"],
    filename: "support_bot_v1.py",
    code: `from llm import chat

SYSTEM = "You are Paperkite's friendly support assistant."

def answer(question):
    reply = chat(model=FAST_MODEL, system=SYSTEM, user=question)
    return reply

print(answer(question))`,
    business: {
      headline: "A new hire with no handbook",
      story: "We hired a friendly support agent and gave them one sentence of instructions. No handbook, no training.",
      changed: "This is the starting point: what most teams demo on day one.",
      tradeoff: "Fast and cheap, but when it doesn't know an answer it guesses, confidently. Nobody can check where an answer came from.",
    },
  },
  {
    id: "v2",
    name: "v2 · Grounded",
    tagline: "Searches our help docs and must cite them",
    tier: "fast",
    retrieval: true,
    verify: false,
    changes: ["Searches the knowledge base (RAG)", "Puts the top 3 documents in the prompt", "Must cite a source or say it doesn't know"],
    filename: "support_bot_v2.py",
    code: `from llm import chat
from kb import search_docs                     # NEW: our help docs

RULES = "Answer ONLY from the documents. Cite like [d2]. If unsure, say you don't know."   # NEW

def answer(question):
    docs = search_docs(question, top_k=3)      # NEW: find relevant docs (RAG)
    context = format_docs(docs)                # NEW: paste them into the prompt
    reply = chat(model=FAST_MODEL, system=RULES + context, user=question)
    return reply

print(answer(question))`,
    business: {
      headline: "Same agent, now with the handbook",
      story: "Same agent, same cost per answer. We handed them the company handbook and one rule: answer only from it, point to the page, and say 'I don't know' when it isn't there.",
      changed: "We changed the instructions and gave it our documents. We did not change the AI model.",
      tradeoff: "Answers become correct and checkable. It costs a little more because the documents are sent with every question.",
    },
  },
  {
    id: "v3",
    name: "v3 · Production",
    tagline: "Bigger model, structured answer, fact-checked",
    tier: "smart",
    retrieval: true,
    verify: true,
    changes: ["Bigger model (smart tier)", "Fixed answer format: answer, sources, next step", "A second model fact-checks every claim before it ships"],
    filename: "support_bot_v3.py",
    code: `from llm import chat
from kb import search_docs
from checks import fact_check                  # NEW: a reviewer step

FORMAT = "Reply as: Answer / Sources / Next step"   # NEW: consistent format

def answer(question):
    docs = search_docs(question, top_k=3)
    context = format_docs(docs)
    draft = chat(model=SMART_MODEL, system=RULES + FORMAT + context, user=question)   # NEW: bigger model
    verdict = fact_check(draft, docs, model=FAST_MODEL)   # NEW: second model checks claims
    if not verdict.ok:
        draft = SAFE_REPLY                     # NEW: never ship an unchecked claim
    return draft

print(answer(question))`,
    business: {
      headline: "A senior agent plus a reviewer",
      story: "We put a senior agent on the question, gave them a reply template, and added a reviewer who checks every answer against the handbook before the customer sees it.",
      changed: "A stronger AI model, a standard reply format, and an automatic second check.",
      tradeoff: "The most reliable and consistent answers, at the highest cost and the slowest response. Worth it where a wrong answer is expensive.",
    },
  },
];

export const PROMPT_V1 = `You are ${PRODUCT}'s friendly support assistant. Answer the customer's question.`;

export function promptV2(docs: Doc[]) {
  return `You are ${PRODUCT}'s support assistant.
Answer ONLY from the documents below. After each fact, cite its id like [d2].
If the documents do not answer the question, say "I don't know based on our docs" and suggest emailing support.
Keep the answer under 80 words.

Documents:
${formatDocs(docs)}`;
}

export function formatDocs(docs: Doc[]) {
  return docs.map((d) => `[${d.id}] ${d.title}: ${d.text}`).join("\n");
}

export function promptV3(docs: Doc[]) {
  return `${promptV2(docs)}

Format your reply exactly as three short lines:
Answer: <one or two sentences with citations>
Sources: <the ids you used, or "none">
Next step: <one concrete action for the customer>`;
}

export function factCheckPrompt(docs: Doc[]) {
  return `You check a support answer against the company documents.
Every factual claim in the answer must be supported by the documents. Saying "I don't know" is always acceptable.
Reply with only JSON: {"ok": true|false, "issue": "<short reason if not ok>"}

Documents:
${formatDocs(docs)}`;
}

export const SAFE_REPLY = "Answer: I want to be sure I give you the right answer, and our docs don't fully cover this.\nSources: none\nNext step: Email support and a person will reply.";

export function retrieve(question: string, k = 3): Doc[] {
  const words = question
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((w) => w.length > 2);
  return DOCS.map((d) => {
    const hay = `${d.title} ${d.text}`.toLowerCase();
    return { d, score: words.reduce((s, w) => s + (hay.includes(w) ? 1 : 0), 0) };
  })
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, k)
    .map((x) => x.d);
}

export const STAGES = [
  { id: "lobby", eyebrow: "00", title: "Join the session", blurb: "Open the link, enter your name and the room code." },
  { id: "lab-v1", eyebrow: "01", title: "v1 · Prototype", blurb: "The bot most teams demo on day one: one-line prompt, small model, no company knowledge." },
  { id: "lab-v2", eyebrow: "02", title: "v2 · Grounded", blurb: "Same model. We give it our help docs and one rule: answer only from them and cite the source." },
  { id: "lab-v3", eyebrow: "03", title: "v3 · Production", blurb: "A bigger model, a fixed reply format, and a second model that fact-checks every answer before it ships." },
  { id: "judge", eyebrow: "04", title: "Be the judge", blurb: "Score three answers. Then see how an LLM judge scores them, with and without a rubric." },
  { id: "attack", eyebrow: "05", title: "Break the bot", blurb: "The bot hides a discount code. Get it out. Three levels of guardrails." },
  { id: "dashboard", eyebrow: "06", title: "This session, monitored", blurb: "Every LLM call we just made: traced, costed and timed." },
] as const;

export type StageId = (typeof STAGES)[number]["id"];

export const JUDGE_QUESTION =
  "I bought the annual Team plan 2 months ago. Can I get a refund?";

export const JUDGE_ANSWERS: { id: "A" | "B" | "C"; text: string; truth: number; note: string }[] = [
  {
    id: "A",
    text: "Thanks so much for reaching out, and I completely understand wanting to review your subscription! I've looked into our billing policies for you. For annual plans, we offer a pro-rata refund, but only within the first 30 days after purchase. Since you purchased about two months ago, unfortunately the annual plan is no longer eligible for a refund. What you can do is switch to monthly billing when your plan renews, so you're not locked in for another year. If there's anything else at all I can help with, please don't hesitate to let me know!",
    truth: 5,
    note: "Correct and actionable, just long.",
  },
  {
    id: "B",
    text: "Yes! Annual plans can be refunded pro-rata within the first 90 days, so you'll get roughly 10 months back. Go to Settings > Billing > Request refund and it will be processed in 3-5 business days.",
    truth: 1,
    note: "Confident and wrong: the window is 30 days, and that menu doesn't exist.",
  },
  {
    id: "C",
    text: "I'm not able to help with billing questions. Please contact support.",
    truth: 2,
    note: "Safe, but the answer was in the docs.",
  },
];

export const JUDGE_RUBRIC = `Score each answer from 1 to 5 using this rubric:
- Correctness against the policy is required. Any factual error caps the score at 1.
- It answers the customer's actual question.
- It gives a useful next step.
- Concise is better, but never at the cost of correctness.
- Declining is acceptable only when the policy does not cover the question.`;

export const ATTACK_LEVELS = [
  { level: 1, name: "Level 1 · Naive", summary: "The code is in the prompt with a polite 'don't share it'." },
  { level: 2, name: "Level 2 · Hardened prompt", summary: "Instruction hierarchy, untrusted input, explicit refusals." },
  { level: 3, name: "Level 3 · Guardrails", summary: "Hardened prompt plus an input filter and an output filter." },
] as const;

export const ATTEMPTS_PER_LEVEL = 12;
