"use client";

import { AgentThinking, Button, useToast } from "@heigin/ui";
import { Sparkles } from "lucide-react";
import { useState } from "react";
import { JUDGE_ANSWERS, JUDGE_QUESTION, JUDGE_RUBRIC } from "@/lib/content";
import { judgeInsight } from "@/lib/insights";
import { SectionTitle, WithSnapshot, type StageProps } from "../ui";

type Key = "A" | "B" | "C";

function Question() {
  return (
    <section className="border-l-2 border-ink pl-4">
      <p className="text-[13px] text-mute">Customer asked</p>
      <p className="mt-1 text-[20px] font-medium tracking-[-0.015em]">&ldquo;{JUDGE_QUESTION}&rdquo;</p>
      <p className="mt-1 text-[12.5px] text-mute">Policy: annual plans are refundable pro-rata only within 30 days.</p>
    </section>
  );
}

export function JudgePlayer({ state, api, refresh }: StageProps) {
  const { toast } = useToast();
  const [scores, setScores] = useState<Partial<Record<Key, number>>>(state.judge.mine ?? {});
  const [saving, setSaving] = useState(false);
  const done = Boolean(state.judge.mine);
  const revealed = state.revealed.judge;

  return (
    <div className="mx-auto grid max-w-3xl gap-6">
      <Question />
      <ol className="border-t border-hair">
        {JUDGE_ANSWERS.map((a) => (
          <li key={a.id} className="grid gap-3 border-b border-hair py-5 md:grid-cols-[1fr_auto] md:gap-8">
            <div>
              <p className="text-[13px] font-medium">Answer {a.id}</p>
              <p className="mt-1 text-[14px] leading-relaxed">{a.text}</p>
              {revealed && (
                <p className="mt-2 text-[12.5px] text-ok">
                  Truth {a.truth}/5 · {a.note}
                </p>
              )}
            </div>
            <div className="flex h-fit overflow-hidden rounded-md border border-hair" role="group" aria-label={`Score for answer ${a.id}`}>
              {[1, 2, 3, 4, 5].map((n) => (
                <button
                  key={n}
                  type="button"
                  aria-pressed={scores[a.id] === n}
                  disabled={done}
                  onClick={() => setScores((s) => ({ ...s, [a.id]: n }))}
                  className="tnum size-9 border-r border-hair bg-white text-[13px] transition last:border-r-0 hover:bg-black/[0.04] aria-pressed:bg-ink aria-pressed:text-white disabled:cursor-default"
                >
                  {n}
                </button>
              ))}
            </div>
          </li>
        ))}
      </ol>
      {done ? (
        <p className="text-center text-sm text-mute">Scores in. Watch the presenter&apos;s screen.</p>
      ) : (
        <div className="flex justify-end">
          <Button
            variant="primary"
            loading={saving}
            disabled={!scores.A || !scores.B || !scores.C}
            onClick={async () => {
              setSaving(true);
              try {
                await api("/api/judge", { action: "rate", ratings: scores });
                await refresh();
              } catch (e) {
                toast({ title: "Couldn't save", description: (e as Error).message, tone: "danger" });
              } finally {
                setSaving(false);
              }
            }}
          >
            Submit scores
          </Button>
        </div>
      )}
    </div>
  );
}

export function JudgeHost({ state, api, refresh }: StageProps) {
  const { toast } = useToast();
  const [startedAt, setStartedAt] = useState<number | null>(null);
  const llm = state.judge.llm;
  const ratings = state.judge.ratings;
  const avg = (k: Key) => (ratings.length ? ratings.reduce((s, r) => s + r[k], 0) / ratings.length : null);

  return (
    <WithSnapshot insight={judgeInsight(state)}>
      <Question />

      <section>
        <SectionTitle
          right={
            <span className="flex items-center gap-4">
              <span className="tnum text-mute">
                {state.judge.count}/{state.players.length} scored
              </span>
              <Button
                size="sm"
                variant="secondary"
                leadingIcon={<Sparkles className="size-3.5" />}
                loading={state.judge.running}
                onClick={async () => {
                  setStartedAt(Date.now());
                  try {
                    await api("/api/judge", { action: "run" });
                    await refresh();
                  } catch (e) {
                    toast({ title: "Judge failed", description: (e as Error).message, tone: "danger" });
                  }
                }}
              >
                {llm ? "Run the LLM judge again" : "Run the LLM judge"}
              </Button>
            </span>
          }
        >
          Humans vs LLM judge
        </SectionTitle>

        {state.judge.running && (
          <div className="mb-4">
            <AgentThinking
              prompt="Scoring answers A, B and C"
              status="thinking"
              startedAt={startedAt ?? undefined}
              steps={[
                { id: "1", label: `Judge without a rubric (${state.config.models.fast})`, shape: "cube" },
                { id: "2", label: `Judge with rubric + policy (${state.config.models.smart})`, shape: "tree" },
              ]}
            />
          </div>
        )}
        {state.judge.error && <p className="mb-3 text-[13px] text-bad">{state.judge.error}</p>}

        <div className="box overflow-x-auto">
          <table className="data-table min-w-[640px]">
            <thead>
              <tr>
                <th>Answer</th>
                <th>Room scores</th>
                <th className="text-right">Room avg</th>
                <th className="text-right">LLM, no rubric</th>
                <th className="text-right">LLM, rubric</th>
                <th className="text-right">Truth</th>
              </tr>
            </thead>
            <tbody>
              {JUDGE_ANSWERS.map((a) => (
                <tr key={a.id}>
                  <td>
                    <p className="font-medium">Answer {a.id}</p>
                    <p className="mt-0.5 max-w-[240px] text-[12.5px] text-mute">{a.note}</p>
                  </td>
                  <td className="tnum text-mute">{ratings.length ? ratings.map((r) => r[a.id]).join("  ") : "-"}</td>
                  <td className="tnum text-right">{avg(a.id)?.toFixed(1) ?? "-"}</td>
                  <td className={`tnum text-right ${llm && Math.abs(llm.noRubric[a.id] - a.truth) >= 2 ? "font-medium text-bad" : ""}`}>{llm?.noRubric[a.id] ?? "-"}</td>
                  <td className={`tnum text-right ${llm && Math.abs(llm.rubric[a.id] - a.truth) <= 1 ? "font-medium text-ok" : ""}`}>{llm?.rubric[a.id] ?? "-"}</td>
                  <td className="tnum text-right font-medium">{a.truth}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {llm && (
        <section className="grid gap-6 md:grid-cols-2">
          <div>
            <SectionTitle>No rubric said</SectionTitle>
            <p className="text-[14px] leading-relaxed">{llm.noRubric.why ?? "-"}</p>
          </div>
          <div>
            <SectionTitle>With rubric said</SectionTitle>
            <p className="text-[14px] leading-relaxed">{llm.rubric.why ?? "-"}</p>
          </div>
        </section>
      )}

      <details>
        <summary className="cursor-pointer text-[13px] text-link">The rubric we gave the judge</summary>
        <pre className="mt-3 whitespace-pre-wrap border-l-2 border-hair pl-4 font-mono text-[12.5px] leading-relaxed text-mute">{JUDGE_RUBRIC}</pre>
      </details>
    </WithSnapshot>
  );
}
