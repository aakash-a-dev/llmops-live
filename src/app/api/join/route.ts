import { NextResponse } from "next/server";
import { id, session } from "@/lib/store";
import { fail } from "@/lib/http";

export async function POST(req: Request) {
  const { name, code } = (await req.json().catch(() => ({}))) as { name?: string; code?: string };
  const s = session();
  const clean = (name ?? "").trim().slice(0, 24);
  if (!clean) return fail("Enter your name.");
  if ((code ?? "").trim() !== s.roomCode) return fail("That room code is not right. Ask the presenter.", 403);
  const existing = s.players.find((p) => p.name.toLowerCase() === clean.toLowerCase());
  if (existing) return NextResponse.json({ playerId: existing.id });
  if (s.players.length >= 30) return fail("The room is full.", 403);
  const player = { id: id(), name: clean, joinedAt: Date.now() };
  s.players.push(player);
  return NextResponse.json({ playerId: player.id });
}
