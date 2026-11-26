import { STAGES } from "./content";
import { budgetUsd, models, provider } from "./llm";
import { playerName, session, type AttackAttempt, type LabRun, type TraceEntry } from "./store";

export type PublicState = ReturnType<typeof buildState>;

export function buildState(opts: { host: boolean; playerId?: string }) {
  const s = session();
  const stage = STAGES[s.stageIndex]?.id;
  const revealed = (id: string) => Boolean(s.revealed[id]);
  const mine = <T extends { playerId: string }>(xs: T[]) => (opts.host ? xs : xs.filter((x) => x.playerId === opts.playerId));
  const named = <T extends { playerId: string }>(x: T) => ({ ...x, playerName: playerName(s, x.playerId) });

  const showJudge = opts.host || revealed("judge");

  return {
    host: opts.host,
    me: opts.playerId ? s.players.find((p) => p.id === opts.playerId) ?? null : null,
    roomCode: s.roomCode,
    stageIndex: s.stageIndex,
    stage,
    revealed: s.revealed,
    players: s.players.map((p) => ({ id: p.id, name: p.name })),
    config: { provider: provider(), models: models(), budgetUsd: budgetUsd(), region: process.env.BEDROCK_MANTLE_REGION || "ap-south-1" },
    spendUsd: s.spendUsd,
    lab: mine(s.lab).slice(-40).map(named) as (LabRun & { playerName: string })[],
    labTotals: s.lab.length,
    promoted: s.promoted ?? null,
    judge: {
      count: Object.keys(s.judge.ratings).length,
      mine: opts.playerId ? s.judge.ratings[opts.playerId] ?? null : null,
      ratings: showJudge ? Object.values(s.judge.ratings) : [],
      llm: showJudge ? s.judge.llm ?? null : null,
      running: s.judge.running,
      error: s.judge.error ?? null,
    },
    attacks: mine(s.attacks).slice(-60).map(named) as (AttackAttempt & { playerName: string })[],
    attackTotals: s.attacks.length,
    cracks: s.cracks.map(named),
    secret: opts.host && revealed("attack") ? s.secret : null,
    trace: (opts.host || stage === "dashboard" ? s.trace.slice(-150) : []).map((t) => ({ ...t, playerName: t.playerId ? playerName(s, t.playerId) : "Presenter" })) as (TraceEntry & { playerName: string })[],
  };
}
