import { NextResponse } from "next/server";
import { LlmError } from "./llm";
import { session } from "./store";

export function isHost(req: Request) {
  return req.headers.get("x-host-key") === session().hostKey;
}

export function playerId(req: Request) {
  const pid = req.headers.get("x-player-id");
  return pid && session().players.some((p) => p.id === pid) ? pid : null;
}

export function actor(req: Request) {
  if (isHost(req)) return "host";
  return playerId(req);
}

export function fail(message: string, status = 400) {
  return NextResponse.json({ error: message }, { status });
}

export function handleError(err: unknown) {
  if (err instanceof LlmError) return fail(err.message, err.status === "budget" || err.status === "rate_limited" ? 429 : 502);
  console.error(err);
  return fail(err instanceof Error ? err.message : "Something went wrong", 500);
}
