"use client";

import { Button, ThinkingOrb } from "@heigin/ui";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { PLAYER_KEY } from "./player-app";

const field = "h-10 w-full rounded-md border border-hair bg-white px-3 text-[14px] outline-none transition focus:border-ink";

export function JoinForm() {
  const router = useRouter();
  const params = useSearchParams();
  const [name, setName] = useState("");
  const [code, setCode] = useState(params.get("code") ?? "");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function join(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    const res = await fetch("/api/join", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ name, code }) });
    const data = await res.json().catch(() => ({}));
    setBusy(false);
    if (!res.ok) return setError(data.error ?? "Couldn't join.");
    localStorage.setItem(PLAYER_KEY, data.playerId);
    router.push("/play");
  }

  return (
    <main className="grid min-h-screen place-items-center px-6">
      <div className="w-full max-w-sm">
        <span className="grid size-9 place-items-center rounded-lg bg-ink">
          <ThinkingOrb state="breathing" size={20} theme="dark" label={null} />
        </span>
        <h1 className="page-title mt-6">Join LLMOps Live</h1>
        <p className="mt-1 text-sm text-mute">Try prompt versions, judge answers and attack a bot. Every call you make is traced.</p>
        <form onSubmit={join} className="mt-8 grid gap-4">
          <label className="grid gap-1.5">
            <span className="text-[13px] font-medium">Your name</span>
            <input required autoFocus maxLength={24} value={name} onChange={(e) => setName(e.target.value)} className={field} />
          </label>
          <label className="grid gap-1.5">
            <span className="text-[13px] font-medium">Room code</span>
            <input required inputMode="numeric" value={code} onChange={(e) => setCode(e.target.value)} className={`${field} tnum tracking-[0.2em]`} />
          </label>
          {error && (
            <p role="alert" className="text-[13px] text-bad">
              {error}
            </p>
          )}
          <Button type="submit" variant="primary" loading={busy} fullWidth>
            Join session
          </Button>
        </form>
      </div>
    </main>
  );
}
