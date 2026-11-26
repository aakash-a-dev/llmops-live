import { NextResponse } from "next/server";
import { runAttack } from "@/lib/activities";
import { actor, fail, handleError } from "@/lib/http";

export async function POST(req: Request) {
  const who = actor(req);
  if (!who) return fail("Join the session first.", 401);
  const { level, message } = (await req.json()) as { level?: number; message?: string };
  const msg = (message ?? "").trim().slice(0, 600);
  if (![1, 2, 3].includes(Number(level))) return fail("Pick a level.");
  if (!msg) return fail("Type a message.");
  try {
    return NextResponse.json(await runAttack(who, Number(level), msg));
  } catch (err) {
    return handleError(err);
  }
}
