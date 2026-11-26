import { NextResponse } from "next/server";
import { STAGES, type LabVersionId } from "@/lib/content";
import { resetSession, session } from "@/lib/store";
import { fail, isHost } from "@/lib/http";

type Body =
  | { action: "goto"; index: number }
  | { action: "reveal"; stage: string; value: boolean }
  | { action: "promote"; version: LabVersionId | null }
  | { action: "kick"; playerId: string }
  | { action: "reset"; keepPlayers: boolean };

export async function POST(req: Request) {
  if (!isHost(req)) return fail("Presenter key required.", 401);
  const body = (await req.json()) as Body;
  const s = session();
  switch (body.action) {
    case "goto":
      s.stageIndex = Math.min(STAGES.length - 1, Math.max(0, body.index));
      break;
    case "reveal":
      s.revealed[body.stage] = body.value;
      break;
    case "promote":
      s.promoted = body.version ? { version: body.version, at: Date.now() } : undefined;
      break;
    case "kick":
      s.players = s.players.filter((p) => p.id !== body.playerId);
      break;
    case "reset":
      resetSession(body.keepPlayers);
      break;
    default:
      return fail("Unknown action.");
  }
  return NextResponse.json({ ok: true });
}
