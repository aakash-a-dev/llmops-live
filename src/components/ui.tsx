"use client";

import { AgentTaskTrail, type AgentStep } from "@heigin/ui";
import type { ReactNode } from "react";
import { STAGES } from "@/lib/content";
import type { StageInsight } from "@/lib/insights";
import type { PipelineStep } from "@/lib/store";
import type { PublicState } from "@/lib/view";
import type { useApi } from "./use-session";

export type StageProps = {
  state: PublicState;
  api: ReturnType<typeof useApi>;
  refresh: () => Promise<void>;
};

export function PageHeader({ index, actions }: { index: number; actions?: ReactNode }) {
  const st = STAGES[index];
  return (
    <header className="flex flex-wrap items-end justify-between gap-4 pb-6">
      <div>
        <h1 className="page-title">{st.title}</h1>
        <p className="mt-1 text-sm text-mute">{st.blurb}</p>
      </div>
      {actions}
    </header>
  );
}

type Tone = "ok" | "bad" | "warn" | "info" | "neutral";
const DOT: Record<Tone, string> = { ok: "bg-ok", bad: "bg-bad", warn: "bg-warn", info: "bg-link", neutral: "bg-faint" };
const TEXT: Record<Tone, string> = { ok: "text-ok", bad: "text-bad", warn: "text-warn", info: "text-link", neutral: "text-mute" };

export function Dot({ tone, children }: { tone: Tone; children: ReactNode }) {
  return (
    <span className={`inline-flex items-center gap-1.5 whitespace-nowrap text-[12.5px] ${TEXT[tone]}`}>
      <span className={`size-1.5 rounded-full ${DOT[tone]}`} aria-hidden />
      {children}
    </span>
  );
}

export function SectionTitle({ children, right }: { children: ReactNode; right?: ReactNode }) {
  return (
    <div className="mb-2.5 flex items-center justify-between gap-3">
      <h2 className="section-title">{children}</h2>
      {right && <div className="text-[13px]">{right}</div>}
    </div>
  );
}

export function Snapshot({ insight }: { insight: StageInsight }) {
  return (
    <aside className="box" aria-live="polite">
      <div className="px-4 pb-3 pt-4">
        <p className="section-title">What it did</p>
        {insight.empty ? (
          <p className="mt-3 text-[13px] text-mute">{insight.empty}</p>
        ) : (
          <dl className="mt-3 grid gap-3">
            {insight.did.map((d) => (
              <div key={d.label} className="flex items-baseline justify-between gap-4 text-[13px]">
                <dt className="text-mute">{d.label}</dt>
                <dd className={`tnum text-right font-medium ${d.tone === "good" ? "text-ok" : d.tone === "bad" ? "text-bad" : ""}`}>{d.value}</dd>
              </div>
            ))}
          </dl>
        )}
      </div>
      {!insight.empty && (
        <div className="border-t border-hair px-4 py-4">
          <p className="section-title">Why it helped</p>
          <p className="mt-2 text-[13px] leading-relaxed">{insight.lesson}</p>
        </div>
      )}
    </aside>
  );
}

export function WithSnapshot({ insight, children, extra }: { insight: StageInsight; children: ReactNode; extra?: ReactNode }) {
  return (
    <div className="grid gap-8 xl:grid-cols-[1fr_300px]">
      <div className="grid min-w-0 content-start gap-8">{children}</div>
      <div className="grid h-fit gap-4 xl:sticky xl:top-20">
        <Snapshot insight={insight} />
        {extra}
      </div>
    </div>
  );
}

export function PipelineTrail({ title, steps }: { title: string; steps: PipelineStep[] }) {
  const mapped: AgentStep[] = steps.map((s) => ({
    id: s.id,
    label: s.label,
    status: s.status,
    seconds: s.seconds,
    substeps: s.detail ? [{ label: s.detail }] : undefined,
  }));
  return <AgentTaskTrail title={title} agent={{ name: "Pipeline" }} steps={mapped} defaultOpen={mapped.map((m) => m.id)} />;
}

export function Bar({ value, max, tone = "ink" }: { value: number; max: number; tone?: "ink" | "ok" | "link" }) {
  const w = max > 0 && value > 0 ? Math.max(3, (value / max) * 100) : 0;
  const bg = tone === "ok" ? "bg-ok" : tone === "link" ? "bg-link" : "bg-ink";
  return (
    <div className="h-1 w-full rounded-full bg-hair">
      <div className={`h-1 rounded-full ${bg} transition-[width] duration-500`} style={{ width: `${w}%` }} />
    </div>
  );
}
