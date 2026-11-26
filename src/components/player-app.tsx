"use client";

import { ThinkingOrb } from "@heigin/ui";
import { ChevronRight } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useSyncExternalStore } from "react";
import { STAGES } from "@/lib/content";
import { STAGE_ICON } from "./stage-icons";
import { StageView } from "./stage-switch";
import { useSessionState } from "./use-session";

const noop = () => () => {};

export const PLAYER_KEY = "llmops-player";

export function PlayerApp() {
  const router = useRouter();
  const playerId = useSyncExternalStore(
    noop,
    () => localStorage.getItem(PLAYER_KEY) ?? "",
    () => null,
  );
  useEffect(() => {
    if (playerId === "") router.replace("/");
  }, [playerId, router]);

  const { state, error, refresh, api } = useSessionState({ playerId: playerId || undefined });

  useEffect(() => {
    if (error?.status === 401) {
      localStorage.removeItem(PLAYER_KEY);
      router.replace("/");
    }
  }, [error, router]);

  if (!state) {
    return (
      <main className="grid min-h-screen place-items-center">
        <ThinkingOrb state="connecting" size={32} theme="light" />
      </main>
    );
  }
  const st = STAGES[state.stageIndex];
  const Icon = STAGE_ICON[st.id];

  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-20 border-b border-hair bg-paper/90 backdrop-blur">
        <div className="mx-auto flex h-12 max-w-[1100px] items-center gap-2 px-4 text-[14px]">
          <span className="font-semibold">LLMOps Live</span>
          <ChevronRight className="size-3.5 text-mute" aria-hidden />
          <Icon className="size-4 text-mute" aria-hidden />
          <span className="truncate">{st.title}</span>
          <span className="ml-auto text-[13px] text-mute">{state.me?.name}</span>
        </div>
      </header>
      <main className="mx-auto max-w-[1100px] px-4 py-8">
        <div key={st.id} className="rise">
          {st.id !== "lobby" && (
            <div className="mb-6">
              <h1 className="page-title">{st.title}</h1>
              <p className="mt-1 text-sm text-mute">{st.blurb}</p>
            </div>
          )}
          <StageView as="player" state={state} api={api} refresh={refresh} />
        </div>
      </main>
    </div>
  );
}
