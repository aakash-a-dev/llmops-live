"use client";

import { AgentThinking, ApprovalCard, Button, Tab, Tabs, TabsList, Textarea, useToast } from "@heigin/ui";
import { CornerDownLeft, Download, Play } from "lucide-react";
import { Fragment, useMemo, useRef, useState } from "react";
import { DOCS, LAB_SUGGESTIONS, LAB_VERSIONS, type LabVersion, type LabVersionId } from "@/lib/content";
import { labStats, labVersionInsight } from "@/lib/insights";
import type { LabResult, LabRun } from "@/lib/store";
import AIBranches, { type BranchMessage } from "../kokonutui/ai-branches";
import AICodeRun from "../kokonutui/ai-code-run";
import { ms, usd } from "../use-session";
import { Dot, SectionTitle, WithSnapshot, type StageProps } from "../ui";

type Audience = "tech" | "business";
type LabProps = StageProps & { version: LabVersionId };

const docTitle = (id: string) => DOCS.find((d) => d.id === id)?.title ?? id;
const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();
const indexOf = (v: LabVersionId) => LAB_VERSIONS.findIndex((x) => x.id === v);

function Trust({ r }: { r: LabResult }) {
  if (r.error) return <Dot tone="bad">Failed</Dot>;
  return r.grounded ? <Dot tone="ok">Traceable to a source</Dot> : <Dot tone="bad">No source: can&apos;t be checked</Dot>;
}

function LabPage({ version, state, api, refresh, host }: LabProps & { host: boolean }) {
  const { toast } = useToast();
  const v = LAB_VERSIONS[indexOf(version)];
  const me = host ? "host" : (state.me?.id ?? "");
  const myRuns = useMemo(() => state.lab.filter((r) => r.playerId === me), [state.lab, me]);
  const myQuestions = useMemo(() => {
    const seen: string[] = [];
    for (const r of [...myRuns].reverse()) if (!seen.some((q) => same(q, r.question))) seen.push(r.question);
    return seen;
  }, [myRuns]);

  const [question, setQuestion] = useState(myQuestions[0] ?? "");
  const [shown, setShown] = useState<string | null>(myQuestions[0] ?? null);
  const [busy, setBusy] = useState<{ q: string; at: number } | null>(null);
  const [audience, setAudience] = useState<Audience>("tech");

  const results = useMemo(() => {
    if (!shown) return [];
    return LAB_VERSIONS.slice(0, indexOf(version) + 1).flatMap((lv) => {
      const hit = [...myRuns].reverse().flatMap((r) => (same(r.question, shown) ? r.results.filter((x) => x.version === lv.id) : []))[0];
      return hit ? [hit] : [];
    });
  }, [myRuns, shown, version]);
  const current = results.find((r) => r.version === version);

  async function go(q: string) {
    const text = q.trim();
    if (!text || busy) return;
    setQuestion(text);
    setBusy({ q: text, at: Date.now() });
    try {
      await api<LabRun>("/api/lab", { question: text, versions: [version] });
      await refresh();
      setShown(text);
    } catch (e) {
      toast({ title: "Couldn't run that", description: (e as Error).message, tone: "danger" });
    } finally {
      setBusy(null);
    }
  }

  const earlier = myQuestions.filter((q) => !myRuns.some((r) => same(r.question, q) && r.results.some((x) => x.version === version)));

  return (
    <div className="grid gap-8">
      <WhatChanges v={v} audience={audience} setAudience={setAudience} />

      <section>
        <SectionTitle>Ask {v.id}. Only this version runs on this page.</SectionTitle>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            go(question);
          }}
        >
          <Textarea
            aria-label="Your question"
            rows={2}
            value={question}
            placeholder="e.g. Can I get a refund on my annual plan?"
            onChange={(e) => setQuestion(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                go(question);
              }
            }}
          />
          <div className="mt-3 flex flex-wrap items-start justify-between gap-4">
            <div className="grid gap-1 text-[13px]">
              {earlier.length > 0 && (
                <p>
                  <span className="text-mute">Same question as before: </span>
                  {earlier.slice(0, 3).map((s, i) => (
                    <Fragment key={s}>
                      {i > 0 && <span className="text-faint"> · </span>}
                      <button type="button" className="font-medium text-link hover:underline" onClick={() => go(s)}>
                        {s}
                      </button>
                    </Fragment>
                  ))}
                </p>
              )}
              <p>
                <span className="text-mute">Try: </span>
                {LAB_SUGGESTIONS.map((s, i) => (
                  <Fragment key={s}>
                    {i > 0 && <span className="text-faint"> · </span>}
                    <button type="button" className="text-link hover:underline" onClick={() => go(s)}>
                      {s}
                    </button>
                  </Fragment>
                ))}
              </p>
            </div>
            <Button type="submit" variant="primary" size="sm" loading={Boolean(busy)} trailingIcon={<CornerDownLeft className="size-3.5" />}>
              Run on {v.id}
            </Button>
          </div>
        </form>
      </section>

      {busy && (
        <AgentThinking
          prompt={busy.q}
          status="thinking"
          startedAt={busy.at}
          steps={[
            ...(v.retrieval ? [{ id: "r", label: "Searching the help docs", shape: "lens" as const }] : []),
            { id: "m", label: `Asking ${v.tier === "fast" ? state.config.models.fast : state.config.models.smart}`, shape: "ring" as const },
            ...(v.verify ? [{ id: "c", label: `Fact-checking with ${state.config.models.fast}`, shape: "tree" as const }] : []),
          ]}
        />
      )}

      {!busy && shown && !current && (
        <div className="flex flex-wrap items-center justify-between gap-4 border-y border-hair py-4">
          <p className="text-[14px]">
            <span className="text-mute">You asked earlier:</span> &ldquo;{shown}&rdquo;
          </p>
          <Button variant="primary" size="sm" leadingIcon={<Play className="size-3.5" />} onClick={() => go(shown)}>
            Run the same question on {v.id}
          </Button>
        </div>
      )}

      {!busy && shown && current && (
        <RunView key={`${shown}-${results.map((r) => r.version).join("")}`} question={shown} results={results} version={version} audience={audience} api={api} refresh={refresh} />
      )}

      <KnowledgeBase version={version} result={current} />
    </div>
  );
}

function WhatChanges({ v, audience, setAudience }: { v: LabVersion; audience: Audience; setAudience: (a: Audience) => void }) {
  const prev = LAB_VERSIONS[indexOf(v.id) - 1];
  return (
    <section>
      <SectionTitle
        right={
          <Tabs value={audience} onValueChange={(x) => setAudience(x as Audience)}>
            <TabsList aria-label="Explain it for" variant="underline">
              <Tab value="tech">For engineers</Tab>
              <Tab value="business">For business</Tab>
            </TabsList>
          </Tabs>
        }
      >
        {prev ? `What ${v.id} changes from ${prev.id}` : "Where we start"}
      </SectionTitle>
      <div className="border-l-2 border-ink pl-4">
        {audience === "tech" ? (
          <>
            <p className="text-[16px] font-medium">{v.tagline}</p>
            <ul className="mt-2 grid gap-1 text-[14px]">
              {v.changes.map((c) => (
                <li key={c} className="flex gap-2">
                  <span className="font-mono text-ok">{prev ? "+" : "·"}</span>
                  {c}
                </li>
              ))}
            </ul>
          </>
        ) : (
          <>
            <p className="text-[16px] font-medium">{v.business.headline}</p>
            <p className="mt-1 text-[14px] leading-relaxed">{v.business.story}</p>
            <p className="mt-3 text-[13px] text-mute">What we changed</p>
            <p className="text-[14px]">{v.business.changed}</p>
            <p className="mt-3 text-[13px] text-mute">The trade-off</p>
            <p className="text-[14px]">{v.business.tradeoff}</p>
          </>
        )}
      </div>
    </section>
  );
}

function RunView({
  question,
  results,
  version,
  audience,
  api,
  refresh,
}: { question: string; results: LabResult[]; version: LabVersionId; audience: Audience } & Pick<StageProps, "api" | "refresh">) {
  const [active, setActive] = useState<LabVersionId>(version);
  const activeRef = useRef(active);
  const edits = useRef<Record<string, LabVersionId>>({});
  const editCount = useRef(0);
  const pick = (x: LabVersionId) => {
    activeRef.current = x;
    setActive(x);
  };

  const messages = useMemo<BranchMessage[]>(
    () =>
      results.flatMap((r) => [
        { id: `q-${r.version}`, role: "user" as const, text: `${r.version} · ${question}` },
        { id: `a-${r.version}`, role: "assistant" as const, parent: `q-${r.version}`, text: r.error ?? r.text },
      ]),
    [results, question],
  );

  const result = results.find((r) => r.version === active) ?? results[results.length - 1];
  const lv = LAB_VERSIONS[indexOf(result.version)];
  const prev = LAB_VERSIONS[indexOf(result.version) - 1];
  const upTo = results.filter((r) => indexOf(r.version) <= indexOf(result.version));
  const v1 = results.find((r) => r.version === "v1");

  const stdout = [
    result.docsUsed.length ? `docs: ${result.docsUsed.join(", ")}` : lv.retrieval ? "docs: none matched" : "docs: not used",
    `${result.inputTokens} in / ${result.outputTokens} out tokens`,
    ms(result.latencyMs),
    usd(result.costUsd),
    result.verify ? `fact-check: ${result.verify.ok ? "passed" : "blocked"}` : null,
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <section className="rise">
      <SectionTitle right={results.length > 1 ? <span className="text-mute">Click a branch to compare with earlier versions</span> : undefined}>
        &ldquo;{question}&rdquo;
      </SectionTitle>
      <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,460px)_1fr]">
        <AIBranches
          title={results.length > 1 ? `Same question, ${results.length} versions so far` : "The answer"}
          messages={messages}
          initialBranch={`a-${version}`}
          className="max-w-none"
          onPathChange={(path) => {
            const head = path[0] ?? "";
            const x = head.startsWith("q-") ? (head.slice(2) as LabVersionId) : edits.current[head];
            if (x) pick(x);
          }}
          reply={async (prompt) => {
            const x = activeRef.current;
            editCount.current += 1;
            edits.current[`edit-${editCount.current}`] = x;
            const r = await api<LabRun>("/api/lab", { question: prompt, versions: [x] });
            await refresh();
            const res = r.results[0];
            if (res.error) throw new Error(res.error);
            return `(${x}) ${res.text}`;
          }}
        />

        <div className="grid min-w-0 gap-5">
          <div className="flex flex-wrap items-baseline justify-between gap-3">
            <div>
              <p className="text-[16px] font-medium">{lv.name}</p>
              <p className="text-[13px] text-mute">{lv.tagline}</p>
            </div>
            <div className="flex items-center gap-4">
              <Trust r={result} />
              {result.verify && <Dot tone={result.verify.ok ? "ok" : "warn"}>{result.verify.ok ? "Fact-check passed" : "Fact-check blocked a claim"}</Dot>}
            </div>
          </div>

          {audience === "tech" ? (
            <AICodeRun
              key={`${question}-${result.version}`}
              className="max-w-none"
              message={prev ? `Lines marked # NEW are what changed from ${prev.id}.` : "The starting point: one prompt, one model call."}
              filename={lv.filename}
              code={lv.code}
              stdout={stdout}
              bars={upTo.map((r) => ({ label: `${r.version} cost`, value: Math.max(1, Math.round(r.costUsd * 1_000_000)) }))}
              answer={
                <p className="text-[13px] text-mute">
                  Bars: cost per answer in millionths of a dollar.
                  {result.verify && !result.verify.ok && result.verify.draft ? ` The draft that was blocked: "${result.verify.draft.slice(0, 160)}"` : ""}
                </p>
              }
              lineMs={260}
            />
          ) : (
            <BusinessResult result={result} v1={v1} />
          )}
        </div>
      </div>
    </section>
  );
}

function BusinessResult({ result, v1 }: { result: LabResult; v1?: LabResult }) {
  const costVsV1 = v1 && v1.costUsd > 0 && result.version !== "v1" ? `, ${(result.costUsd / v1.costUsd).toFixed(1)}x what v1 cost` : "";
  const rows = [
    {
      label: "Can we trust the answer?",
      value: result.grounded
        ? result.sources.length
          ? `Yes. It points to our document: ${result.sources.map(docTitle).join(", ")}.`
          : "Yes. It said it doesn't know instead of guessing."
        : "No. It gave no source, so nobody can check it. It may be made up.",
      tone: result.grounded ? "ok" : "bad",
    },
    ...(result.verify
      ? [{ label: "Did the reviewer approve it?", value: result.verify.ok ? "Yes, every claim matched our documents." : "No. It stopped a claim our documents don't support and sent a safe reply instead.", tone: result.verify.ok ? "ok" : "neutral" }]
      : []),
    { label: "What it cost", value: `${usd(result.costUsd)} for this answer${costVsV1}.`, tone: "neutral" },
    { label: "How fast", value: `${(result.latencyMs / 1000).toFixed(1)} seconds.`, tone: "neutral" },
  ];
  return (
    <div className="box">
      <p className="section-title px-4 pt-3">For this question, in plain words</p>
      <dl className="divide-y divide-hair">
        {rows.map((r) => (
          <div key={r.label} className="grid gap-1 px-4 py-3 text-[14px] md:grid-cols-[200px_1fr]">
            <dt className="text-mute">{r.label}</dt>
            <dd className={r.tone === "ok" ? "text-ok" : r.tone === "bad" ? "text-bad" : ""}>{r.value}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

function KnowledgeBase({ version, result }: { version: LabVersionId; result?: LabResult }) {
  const used = new Set(result?.docsUsed ?? []);
  const cited = new Set(result?.sources ?? []);
  return (
    <section>
      <SectionTitle
        right={
          <a href="/api/docs" className="inline-flex items-center gap-1.5 text-link hover:underline">
            <Download className="size-3.5" aria-hidden /> Download the documents
          </a>
        }
      >
        {version === "v1"
          ? `Knowledge base · our ${DOCS.length} help documents. v1 never sees them, so it has to guess.`
          : `Knowledge base · the ${DOCS.length} help documents ${version} searches and cites`}
      </SectionTitle>
      <div className="box overflow-x-auto">
        <table className="data-table min-w-[640px]">
          <thead>
            <tr>
              <th className="w-[56px]">Id</th>
              <th className="w-[160px]">Document</th>
              <th>What it says</th>
              {result && version !== "v1" && <th className="w-[140px]">This question</th>}
            </tr>
          </thead>
          <tbody>
            {DOCS.map((d) => (
              <tr key={d.id}>
                <td className="font-mono text-mute">{d.id}</td>
                <td className="font-medium">{d.title}</td>
                <td className="leading-relaxed">{d.text}</td>
                {result && version !== "v1" && <td>{cited.has(d.id) ? <Dot tone="ok">Cited</Dot> : used.has(d.id) ? <Dot tone="info">Searched</Dot> : <span className="text-faint">-</span>}</td>}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

export function LabPlayer(props: LabProps) {
  return <LabPage {...props} host={false} />;
}

export function LabHost(props: LabProps) {
  const { state, api, refresh, version } = props;
  const stats = labStats(state).slice(0, indexOf(version) + 1);
  const maxCost = Math.max(...stats.map((s) => s.cost), 0);
  const best = [...stats].filter((s) => s.runs).sort((a, b) => b.grounded - a.grounded || a.cost - b.cost)[0];
  const feed = [...state.lab].reverse().filter((r) => r.results.some((x) => x.version === version));

  const release =
    version !== "v3" ? null : state.promoted ? (
      <div className="box px-4 py-4 text-[13px]">
        <p className="section-title">In production</p>
        <p className="mt-2">
          Bot <span className="font-medium">{state.promoted.version}</span>, promoted at {new Date(state.promoted.at).toLocaleTimeString()}.
        </p>
        <button
          type="button"
          className="mt-2 text-link hover:underline"
          onClick={async () => {
            await api("/api/host", { action: "promote", version: null });
            await refresh();
          }}
        >
          Roll back
        </button>
      </div>
    ) : best ? (
      <ApprovalCard
        title={`Promote ${best.version} to production`}
        reason={`${best.version} was traceable in ${Math.round(best.grounded * 100)}% of ${best.runs} answers at ${usd(best.cost)} per answer. A person signs off on the results before it ships.`}
        requestedBy="Prompt Lab · results so far"
        changes={[{ field: "Bot version", from: "v1", to: best.version }]}
        undoable
        approveLabel="Promote"
        onApprove={async () => {
          await api("/api/host", { action: "promote", version: best.version });
          await refresh();
        }}
        onReject={() => {}}
        onUndo={async () => {
          await api("/api/host", { action: "promote", version: null });
          await refresh();
        }}
      />
    ) : null;

  return (
    <div className="grid gap-10">
      <LabPage {...props} host />
      <WithSnapshot insight={labVersionInsight(state, version)} extra={release}>
        <section>
          <SectionTitle right={<span className="tnum text-mute">{feed.length} questions on {version}</span>}>Versions so far · every question from the room</SectionTitle>
          <div className="box overflow-x-auto">
            <table className="data-table min-w-[620px]">
              <thead>
                <tr>
                  <th>Version</th>
                  <th>Traceable</th>
                  <th>Avg cost</th>
                  <th className="text-right">Avg time</th>
                  <th className="text-right">Avg tokens out</th>
                </tr>
              </thead>
              <tbody>
                {stats.map((s) => (
                  <tr key={s.version} className={s.version === version ? "font-medium" : ""}>
                    <td>{s.name}</td>
                    <td className="tnum">{s.runs ? <Dot tone={s.grounded >= 0.8 ? "ok" : "bad"}>{Math.round(s.grounded * 100)}%</Dot> : <span className="text-faint">-</span>}</td>
                    <td>
                      <div className="flex items-center gap-3">
                        <span className="tnum w-20">{s.runs ? usd(s.cost) : "-"}</span>
                        <div className="h-1 w-24 rounded-full bg-hair">{s.runs > 0 && <div className="h-1 rounded-full bg-link" style={{ width: `${maxCost ? (s.cost / maxCost) * 100 : 0}%` }} />}</div>
                      </div>
                    </td>
                    <td className="tnum text-right">{s.runs ? ms(Math.round(s.latency)) : "-"}</td>
                    <td className="tnum text-right">{s.runs ? Math.round(s.outTokens) : "-"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section>
          <SectionTitle>Live feed · {version}</SectionTitle>
          <ul className="border-t border-hair text-[13px]">
            {feed.length === 0 && <li className="py-2.5 text-mute">Questions from the room on {version} show up here.</li>}
            {feed.slice(0, 8).map((r) => {
              const x = r.results.find((y) => y.version === version)!;
              return (
                <li key={r.id} className="rise flex items-center justify-between gap-4 border-b border-hair py-2.5">
                  <span>
                    <span className="font-medium">{r.playerName}</span> <span className="text-mute">asked</span> {r.question}
                  </span>
                  <Dot tone={x.grounded ? "ok" : "bad"}>{x.grounded ? "traceable" : "no source"}</Dot>
                </li>
              );
            })}
          </ul>
        </section>
      </WithSnapshot>
    </div>
  );
}
