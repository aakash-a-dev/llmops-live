import { NextResponse } from "next/server";
import { rateJudge, runJudge } from "@/lib/activities";
import { fail, handleError, isHost, playerId } from "@/lib/http";

export async function POST(req: Request) {
  const body = (await req.json()) as { action: "rate" | "run"; ratings?: { A: number; B: number; C: number } };
  try {
    if (body.action === "run") {
      if (!isHost(req)) return fail("Presenter key required.", 401);
      await runJudge();
      return NextResponse.json({ ok: true });
    }
    const pid = playerId(req);
    if (!pid) return fail("Join the session first.", 401);
    if (!body.ratings) return fail("Missing ratings.");
    rateJudge(pid, body.ratings);
    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleError(err);
  }
}
