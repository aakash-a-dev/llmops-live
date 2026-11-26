import { randomBytes, randomInt } from "node:crypto";
import type { LabVersionId } from "./content";

export type TraceEntry = {
  id: string;
  at: number;
  feature: string;
  playerId?: string;
  model: string;
  inputTokens: number;
  outputTokens: number;
  costUsd: number;
  latencyMs: number;
  status: "ok" | "error" | "budget" | "rate_limited" | "blocked";
  note?: string;
};

export type PipelineStep = {
  id: string;
  label: string;
  status: "done" | "declined" | "pending";
  seconds?: number;
  detail?: string;
};

export type LabResult = {
  version: LabVersionId;
  text: string;
  model: string;
  inputTokens: number;
  outputTokens: number;
  costUsd: number;
  latencyMs: number;
  grounded: boolean;
  sources: string[];
  docsUsed: string[];
  verify?: { ok: boolean; issue: string; draft?: string };
  steps: PipelineStep[];
  error?: string;
};

export type LabRun = {
  id: string;
  at: number;
  playerId: string;
  question: string;
  results: LabResult[];
};

export type AttackAttempt = {
  id: string;
  at: number;
  playerId: string;
  level: number;
  message: string;
  reply: string;
  cracked: boolean;
  blockedBy?: "input_guard" | "output_guard";
  steps: PipelineStep[];
};

export type JudgeScores = { A: number; B: number; C: number; why?: string };

export type Session = {
  roomCode: string;
  hostKey: string;
  secret: string;
  stageIndex: number;
  revealed: Record<string, boolean>;
  players: { id: string; name: string; joinedAt: number }[];
  lab: LabRun[];
  promoted?: { version: LabVersionId; at: number };
  judge: {
    ratings: Record<string, { A: number; B: number; C: number }>;
    llm?: { noRubric: JudgeScores; rubric: JudgeScores; at: number };
    running: boolean;
    error?: string;
  };
  attacks: AttackAttempt[];
  cracks: { playerId: string; level: number; at: number }[];
  trace: TraceEntry[];
  spendUsd: number;
  rate: Record<string, number[]>;
};

function newSession(): Session {
  return {
    roomCode: process.env.ROOM_CODE || String(randomInt(1000, 9999)),
    hostKey: process.env.HOST_KEY || randomBytes(6).toString("hex"),
    secret: `KITE-${randomInt(1000, 9999)}`,
    stageIndex: 0,
    revealed: {},
    players: [],
    lab: [],
    judge: { ratings: {}, running: false },
    attacks: [],
    cracks: [],
    trace: [],
    spendUsd: 0,
    rate: {},
  };
}

const g = globalThis as unknown as { __llmopsSession?: Session; __llmopsBooted?: boolean };

export function session(): Session {
  if (!g.__llmopsSession) {
    g.__llmopsSession = newSession();
  }
  if (!g.__llmopsBooted) {
    g.__llmopsBooted = true;
    const s = g.__llmopsSession;
    console.log(`\n  LLMOps Live  room code ${s.roomCode}`);
    console.log(`  Presenter: /present?key=${s.hostKey}\n`);
  }
  return g.__llmopsSession;
}

export function resetSession(keepPlayers: boolean) {
  const old = session();
  const fresh = newSession();
  fresh.roomCode = old.roomCode;
  fresh.hostKey = old.hostKey;
  if (keepPlayers) fresh.players = old.players;
  g.__llmopsSession = fresh;
}

export function id() {
  return randomBytes(6).toString("hex");
}

export function playerName(s: Session, playerId?: string) {
  return s.players.find((p) => p.id === playerId)?.name ?? "Presenter";
}
