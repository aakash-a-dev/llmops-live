import { NextResponse } from "next/server";
import { runLab } from "@/lib/activities";
import type { LabVersionId } from "@/lib/content";
import { actor, fail, handleError } from "@/lib/http";

const VERSIONS = new Set(["v1", "v2", "v3"]);

export async function POST(req: Request) {
  const who = actor(req);
  if (!who) return fail("Join the session first.", 401);
  const { question, versions } = (await req.json()) as { question?: string; versions?: string[] };
  const q = (question ?? "").trim().slice(0, 400);
  if (!q) return fail("Type a question.");
  const only = (versions ?? []).filter((v) => VERSIONS.has(v)) as LabVersionId[];
  try {
    return NextResponse.json(await runLab(who, q, only));
  } catch (err) {
    return handleError(err);
  }
}
