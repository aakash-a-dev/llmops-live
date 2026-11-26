"use client";

import { ThinkingOrb, TypeMotion } from "@heigin/ui";
import { useSyncExternalStore } from "react";
import { STAGES } from "@/lib/content";
import { STAGE_ICON } from "../stage-icons";
import { Dot, SectionTitle, type StageProps } from "../ui";

const noop = () => () => {};

export function LobbyHost({ state }: StageProps) {
  const origin = useSyncExternalStore(noop, () => window.location.origin, () => "");
  const live = state.config.provider !== "mock";

  return (
    <div className="grid gap-12 lg:grid-cols-[1fr_340px]">
      <div>
        <p className="text-sm text-mute">Interactive session</p>
        <TypeMotion as="h1" text={"LLMOps,\nlive."} effect="lens" className="mt-3 text-[clamp(56px,8vw,112px)] font-semibold leading-[0.95] tracking-[-0.045em]" />
        <p className="mt-6 max-w-lg text-[15px] leading-relaxed text-mute">
          For the next 40 minutes you are the users, the attackers and the evaluators. Every model call you make is traced, and at the end we look at the bill together.
        </p>

        <div className="mt-10 max-w-lg">
          <SectionTitle>Agenda</SectionTitle>
          <ol className="border-t border-hair">
            {STAGES.slice(1).map((s) => {
              const Icon = STAGE_ICON[s.id];
              return (
                <li key={s.id} className="flex items-center gap-3 border-b border-hair py-2.5 text-[14px]">
                  <Icon className="size-4 text-mute" aria-hidden />
                  {s.title}
                  <span className="ml-auto text-[13px] text-mute">{s.blurb.split(".")[0]}</span>
                </li>
              );
            })}
          </ol>
        </div>
      </div>

      <div className="h-fit border-l border-hair pl-8">
        <p className="text-[13px] text-mute">Join from your browser</p>
        <p className="mt-1 break-all text-[15px] font-medium">{origin || "..."}</p>
        <p className="mt-6 text-[13px] text-mute">Room code</p>
        <p className="tnum text-6xl font-semibold tracking-[0.08em]">{state.roomCode}</p>

        <div className="mt-8">
          <SectionTitle right={<span className="tnum text-mute">{state.players.length}</span>}>In the room</SectionTitle>
          <ul className="border-t border-hair">
            {state.players.length === 0 && <li className="py-2.5 text-[13px] text-mute">Nobody yet.</li>}
            {state.players.map((p) => (
              <li key={p.id} className="rise flex items-center gap-2.5 border-b border-hair py-2 text-[14px]">
                <span className="grid size-6 place-items-center rounded-full bg-rail text-[11px] font-medium text-mute">{p.name.slice(0, 2).toUpperCase()}</span>
                {p.name}
              </li>
            ))}
          </ul>
        </div>

        <div className="mt-6 grid gap-1.5">
          <Dot tone={live ? "ok" : "warn"}>{live ? `Live on Bedrock · ${state.config.models.fast}` : "Mock mode, no Bedrock calls"}</Dot>
          <Dot tone="neutral">Session budget ${state.config.budgetUsd}</Dot>
        </div>
      </div>
    </div>
  );
}

export function LobbyPlayer({ state }: StageProps) {
  return (
    <div className="flex flex-col items-center py-20 text-center">
      <ThinkingOrb state="breathing" size={64} theme="light" label={null} />
      <h2 className="page-title mt-6">You&apos;re in, {state.me?.name}.</h2>
      <p className="mt-1 max-w-sm text-sm text-mute">Keep this tab open. It follows the presenter, and each activity opens here when it starts.</p>
      <p className="tnum mt-6 text-[13px] text-mute">{state.players.length} people in the room</p>
    </div>
  );
}
