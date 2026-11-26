"use client";

import { MetricCard, MetricGroup } from "@heigin/ui";
import { attackInsight, dashboardInsight, judgeInsight, labInsight, percentile } from "@/lib/insights";
import { ms, usd } from "../use-session";
import { Bar, Dot, SectionTitle, WithSnapshot, type StageProps } from "../ui";

const FEATURE_LABEL: Record<string, string> = {
  lab: "Prompt Lab",
  judge: "LLM judge",
  attack: "Break the bot",
};

export function Dashboard({ state }: StageProps) {
  const t = state.trace;
  const ok = t.filter((x) => x.status === "ok");
  const lat = ok.map((x) => x.latencyMs);
  const byFeature = Object.entries(
    ok.reduce<Record<string, { calls: number; cost: number }>>((acc, x) => {
      const k = FEATURE_LABEL[x.feature.split(":")[0]] ?? x.feature;
      acc[k] ??= { calls: 0, cost: 0 };
      acc[k].calls += 1;
      acc[k].cost += x.costUsd;
      return acc;
    }, {}),
  ).sort((a, b) => b[1].cost - a[1].cost);
  const maxCost = Math.max(0, ...byFeature.map(([, v]) => v.cost));
  const stopped = t.filter((x) => x.status === "blocked" || x.status === "budget" || x.status === "rate_limited").length;

  const proved = [
    { title: "Prompts are code", insight: labInsight(state) },
    { title: "Evals need rubrics", insight: judgeInsight(state) },
    { title: "Guardrails live outside the model", insight: attackInsight(state) },
  ].filter((p) => !p.insight.empty);

  const provedList =
    proved.length > 0 ? (
      <div className="box px-4 py-4">
        <p className="section-title">What this session proved</p>
        <ol className="mt-3 grid gap-3">
          {proved.map((p, i) => (
            <li key={p.title} className="text-[13px]">
              <p className="font-medium">
                {i + 1}. {p.title}
              </p>
              <p className="mt-0.5 text-[12.5px] text-mute">
                {p.insight.did
                  .slice(0, 3)
                  .map((d) => `${d.label}: ${d.value}`)
                  .join(" · ")}
              </p>
            </li>
          ))}
        </ol>
      </div>
    ) : null;

  return (
    <div className="grid gap-8">
      <MetricGroup columns={6} label="Session metrics">
        <MetricCard label="LLM calls" value={ok.length} hint={`${t.filter((x) => x.status === "error").length} errors`} />
        <MetricCard label="Tokens in" value={ok.reduce((s, x) => s + x.inputTokens, 0).toLocaleString()} hint="prompts + context" />
        <MetricCard label="Tokens out" value={ok.reduce((s, x) => s + x.outputTokens, 0).toLocaleString()} hint="generated" />
        <MetricCard label="Spend" value={usd(state.spendUsd)} hint={`of $${state.config.budgetUsd} budget`} tone={state.spendUsd > state.config.budgetUsd * 0.8 ? "warning" : "default"} />
        <MetricCard label="p50 / p95 latency" value={`${ms(percentile(lat, 50))} / ${ms(percentile(lat, 95))}`} hint="per call" />
        <MetricCard label="Stopped before model" value={stopped} hint="guards, limits, budget" tone={stopped ? "success" : "default"} />
      </MetricGroup>

      <WithSnapshot insight={dashboardInsight(state)} extra={provedList}>
        <section>
          <SectionTitle right={state.promoted ? <Dot tone="ok">Production prompt {state.promoted.version}</Dot> : undefined}>Cost by feature</SectionTitle>
          <ul className="border-t border-hair">
            {byFeature.length === 0 && <li className="py-2.5 text-[13px] text-mute">No calls yet.</li>}
            {byFeature.map(([k, v]) => (
              <li key={k} className="border-b border-hair py-2.5 text-[13px]">
                <div className="flex justify-between">
                  <span>{k}</span>
                  <span className="tnum text-mute">
                    {v.calls} calls · <span className="text-ink">{usd(v.cost)}</span>
                  </span>
                </div>
                <div className="mt-1.5">
                  <Bar value={v.cost} max={maxCost} tone="link" />
                </div>
              </li>
            ))}
          </ul>
        </section>

        <section>
          <SectionTitle right={<span className="tnum text-mute">{t.length} entries</span>}>Trace log · newest first</SectionTitle>
          <div className="box overflow-x-auto">
            <table className="data-table min-w-[760px]">
              <thead>
                <tr>
                  <th>Time</th>
                  <th>Feature</th>
                  <th>Who</th>
                  <th>Model</th>
                  <th className="text-right">Tokens</th>
                  <th className="text-right">Latency</th>
                  <th className="text-right">Cost</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody className="tnum">
                {t.length === 0 && (
                  <tr>
                    <td colSpan={8} className="text-mute">
                      No calls yet.
                    </td>
                  </tr>
                )}
                {[...t].reverse().slice(0, 40).map((x) => (
                  <tr key={x.id}>
                    <td className="text-mute">{new Date(x.at).toLocaleTimeString()}</td>
                    <td>{x.feature}</td>
                    <td>{x.playerName}</td>
                    <td className="text-mute">{x.model}</td>
                    <td className="text-right">
                      {x.inputTokens} / {x.outputTokens}
                    </td>
                    <td className="text-right">{x.latencyMs ? ms(x.latencyMs) : "-"}</td>
                    <td className="text-right">{x.costUsd ? usd(x.costUsd) : "-"}</td>
                    <td title={x.note}>
                      <Dot tone={x.status === "ok" ? "ok" : x.status === "error" ? "bad" : "warn"}>{x.status.replace("_", " ")}</Dot>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </WithSnapshot>
    </div>
  );
}
