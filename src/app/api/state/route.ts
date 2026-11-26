import { NextResponse } from "next/server";
import { buildState } from "@/lib/view";
import { fail, isHost, playerId } from "@/lib/http";

export async function GET(req: Request) {
  if (isHost(req)) return NextResponse.json(buildState({ host: true }));
  const pid = playerId(req);
  if (!pid) return fail("Join the session first.", 401);
  return NextResponse.json(buildState({ host: false, playerId: pid }));
}
