"use client";

import { Button, Kbd, ThinkingOrb } from "@heigin/ui";
import { ArrowLeft, ArrowRight, ChevronRight, ExternalLink, Eye, EyeOff, RotateCcw } from "lucide-react";
import { useCallback, useEffect } from "react";
import { STAGES, type StageId } from "@/lib/content";
import { STAGE_ICON } from "./stage-icons";
import { StageView } from "./stage-switch";
import { PageHeader } from "./ui";
import { usd, useSessionState } from "./use-session";

const REVEALABLE = new Set(["judge", "attack"]);

const GROUPS: { label: string; ids: StageId[] }[] = [
  { label: "Session", ids: ["lobby"] },
  { label: "Prompt Lab", ids: ["lab-v1", "lab-v2", "lab-v3"] },
  { label: "Activities", ids: ["judge", "attack"] },
  { label: "Wrap-up", ids: ["dashboard"] },
];

export function PresenterApp({ hostKey }: { hostKey: string }) {
  const { state, error, refresh, api } = useSessionState({ hostKey });

  const host = useCallback(
    async (body: unknown) => {
      await api("/api/host", body);
      await refresh();
    },
    [api, refresh],
  );

  useEffect(() => {
    if (!state) return;
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement;
      if (el.closest("input, textarea, select, [contenteditable=true]")) return;
      if (e.key === "ArrowRight" || e.key === "PageDown") host({ action: "goto", index: state.stageIndex + 1 });
      if (e.key === "ArrowLeft" || e.key === "PageUp") host({ action: "goto", index: state.stageIndex - 1 });
      if ((e.key === "r" || e.key === "R") && state.stage && REVEALABLE.has(state.stage)) {
        host({ action: "reveal", stage: state.stage, value: !state.revealed[state.stage] });
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [state, host]);

  if (!hostKey || error?.status === 401) {
    return (
      <main className="grid min-h-screen place-items-center p-8 text-center">
        <div>
          <h1 className="page-title">Presenter key needed</h1>
          <p className="mt-1 text-sm text-mute">Open the presenter link printed in the terminal when the server started.</p>
        </div>
      </main>
    );
  }
  if (!state) {
    return (
      <main className="grid min-h-screen place-items-center">
        <ThinkingOrb state="working" size={32} theme="light" />
      </main>
    );
  }

  const stage = state.stage!;
  const meta = STAGES[state.stageIndex];
  const canReveal = REVEALABLE.has(stage);
  const revealed = Boolean(state.revealed[stage]);
  const budgetPct = Math.min(100, (state.spendUsd / state.config.budgetUsd) * 100);
  const live = state.config.provider !== "mock";
  const Icon = STAGE_ICON[stage];

  return (
    <div className="grid min-h-screen lg:grid-cols-[240px_1fr]">
      <aside className="hidden flex-col border-r border-hair bg-rail lg:flex">
        <div className="flex items-center gap-2.5 px-4 pb-4 pt-3.5">
          <span className="grid size-7 place-items-center rounded-md bg-ink">
            <ThinkingOrb state="breathing" size={20} theme="dark" label={null} />
          </span>
          <div className="leading-tight">
            <p className="text-[14px] font-semibold">LLMOps Live</p>
            <p className="text-xs text-mute">Room {state.roomCode}</p>
          </div>
        </div>

        <nav aria-label="Activities" className="grid gap-5 px-2.5">
          {GROUPS.map((g) => (
            <div key={g.label}>
              <p className="px-2 pb-1.5 text-xs text-mute">{g.label}</p>
              <ul className="grid gap-0.5">
                {g.ids.map((id) => {
                  const i = STAGES.findIndex((s) => s.id === id);
                  const NavIcon = STAGE_ICON[id];
                  return (
                    <li key={id}>
                      <button
                        type="button"
                        aria-current={i === state.stageIndex ? "page" : undefined}
                        onClick={() => host({ action: "goto", index: i })}
                        className="flex w-full items-center gap-2.5 rounded-md px-2 py-1.5 text-left text-[14px] transition hover:bg-black/[0.04] aria-[current=page]:bg-black/[0.06] aria-[current=page]:font-medium"
                      >
                        <NavIcon className="size-4 text-mute" aria-hidden />
                        {STAGES[i].title}
                        {state.revealed[id] && <Eye className="ml-auto size-3.5 text-faint" aria-label="answers revealed" />}
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </nav>

        <div className="mt-auto grid gap-1 border-t border-hair px-2.5 py-3 text-[13px] text-mute">
          <a className="flex items-center gap-2.5 rounded-md px-2 py-1.5 hover:bg-black/[0.04]" href={`/?code=${state.roomCode}`} target="_blank" rel="noreferrer">
            <ExternalLink className="size-4" aria-hidden /> Open a participant tab
          </a>
          <button
            type="button"
            className="flex items-center gap-2.5 rounded-md px-2 py-1.5 text-left hover:bg-black/[0.04]"
            onClick={() => {
              if (window.confirm("Clear all results and start over? Players stay joined.")) host({ action: "reset", keepPlayers: true });
            }}
          >
            <RotateCcw className="size-4" aria-hidden /> Reset results
          </button>
          <p className="px-2 pt-2 text-xs">
            <Kbd>←</Kbd> <Kbd>→</Kbd> move · <Kbd>R</Kbd> reveal
          </p>
        </div>
      </aside>

      <div className="min-w-0">
        <header className="sticky top-0 z-20 flex h-12 items-center gap-3 border-b border-hair bg-paper/90 px-5 backdrop-blur">
          <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-[14px] text-mute">
            <Icon className="size-4" aria-hidden />
            <span>{GROUPS.find((g) => g.ids.includes(stage))?.label}</span>
            <ChevronRight className="size-3.5" aria-hidden />
            <span className="font-medium text-ink">{meta.title}</span>
          </nav>
          <div className="ml-auto flex items-center gap-4 text-[13px]">
            <span className={`flex items-center gap-1.5 ${live ? "text-ok" : "text-warn"}`}>
              <span className={`size-1.5 rounded-full ${live ? "bg-ok" : "bg-warn"}`} />
              {live ? `${state.config.models.fast} · ${state.config.region}` : "Mock mode"}
            </span>
            <span className="hidden items-center gap-2 text-mute md:flex" title={`${usd(state.spendUsd)} of $${state.config.budgetUsd}`}>
              <span className="tnum">{usd(state.spendUsd)}</span>
              <span className="h-1 w-16 rounded-full bg-hair">
                <span className={`block h-1 rounded-full ${budgetPct > 80 ? "bg-bad" : "bg-ink"}`} style={{ width: `${budgetPct}%` }} />
              </span>
            </span>
            <span className="text-mute">
              <span className="tnum text-ink">{state.players.length}</span> joined
            </span>
            {canReveal && (
              <Button
                size="sm"
                variant={revealed ? "secondary" : "primary"}
                leadingIcon={revealed ? <EyeOff className="size-3.5" /> : <Eye className="size-3.5" />}
                onClick={() => host({ action: "reveal", stage, value: !revealed })}
              >
                {revealed ? "Hide answers" : "Reveal"}
              </Button>
            )}
            <Button size="sm" variant="secondary" aria-label="Previous activity" disabled={state.stageIndex === 0} onClick={() => host({ action: "goto", index: state.stageIndex - 1 })}>
              <ArrowLeft className="size-3.5" />
            </Button>
            <Button
              size="sm"
              variant="secondary"
              trailingIcon={<ArrowRight className="size-3.5" />}
              disabled={state.stageIndex === STAGES.length - 1}
              onClick={() => host({ action: "goto", index: state.stageIndex + 1 })}
            >
              Next
            </Button>
          </div>
        </header>

        <main className="mx-auto max-w-[1180px] px-6 py-8 md:px-10">
          <div key={stage} className="rise">
            {stage !== "lobby" && <PageHeader index={state.stageIndex} />}
            <StageView as="host" state={state} api={api} refresh={refresh} />
          </div>
        </main>
      </div>
    </div>
  );
}
