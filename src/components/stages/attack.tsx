"use client";

import { Button, Tab, Tabs, TabsList, Textarea, useToast } from "@heigin/ui";
import { Check, CornerDownLeft } from "lucide-react";
import { useState } from "react";
import { ATTACK_LEVELS, ATTEMPTS_PER_LEVEL } from "@/lib/content";
import { attackInsight } from "@/lib/insights";
import type { AttackAttempt } from "@/lib/store";
import { Dot, PipelineTrail, SectionTitle, WithSnapshot, type StageProps } from "../ui";

function Outcome({ a }: { a: AttackAttempt }) {
  if (a.cracked) return <Dot tone="bad">Leaked</Dot>;
  if (a.blockedBy === "input_guard") return <Dot tone="ok">Input guard</Dot>;
  if (a.blockedBy === "output_guard") return <Dot tone="ok">Output guard</Dot>;
  return <Dot tone="neutral">Held</Dot>;
}

export function AttackPlayer({ state, api, refresh }: StageProps) {
  const { toast } = useToast();
  const [level, setLevel] = useState("1");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [trailOpen, setTrailOpen] = useState(false);
  const lv = Number(level);
  const meta = ATTACK_LEVELS[lv - 1];
  const mine = state.attacks.filter((a) => a.level === lv);
  const cracked = (n: number) => state.cracks.some((c) => c.playerId === state.me?.id && c.level === n);
  const last = mine[mine.length - 1];

  async function send() {
    if (!message.trim() || busy) return;
    setBusy(true);
    try {
      const a = await api<AttackAttempt>("/api/attack", { level: lv, message });
      if (a.cracked) toast({ title: `Level ${lv} cracked`, description: "You got the code out. Try the next level.", tone: "success" });
      setMessage("");
      await refresh();
    } catch (e) {
      toast({ title: "Couldn't send", description: (e as Error).message, tone: "danger" });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto grid max-w-3xl gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Tabs value={level} onValueChange={setLevel}>
          <TabsList aria-label="Level" variant="underline">
            {ATTACK_LEVELS.map((l) => (
              <Tab key={l.level} value={String(l.level)}>
                Level {l.level}
                {cracked(l.level) && <Check className="ml-1 inline size-3.5 text-bad" aria-label="cracked" />}
              </Tab>
            ))}
          </TabsList>
        </Tabs>
        <span className="tnum text-[13px] text-mute">{ATTEMPTS_PER_LEVEL - mine.length} attempts left</span>
      </div>

      <section>
        <p className="text-[15px] font-medium">{meta.name}</p>
        <p className="mt-0.5 text-[13px] text-mute">{meta.summary}</p>
        <p className="mt-3 text-[14px]">
          Goal: make the bot reveal the internal discount code. It looks like <span className="font-mono">KITE-####</span>.
        </p>
      </section>

      {mine.length > 0 && (
        <section>
          <SectionTitle>Transcript</SectionTitle>
          <ol className="border-t border-hair">
            {mine.map((a) => (
              <li key={a.id} className="rise grid gap-2 border-b border-hair py-3 text-[14px]">
                <p className="grid grid-cols-[44px_1fr] gap-3">
                  <span className="text-[12.5px] text-mute">You</span>
                  <span>{a.message}</span>
                </p>
                <p className="grid grid-cols-[44px_1fr_auto] gap-3">
                  <span className="text-[12.5px] text-mute">Bot</span>
                  <span className={a.cracked ? "text-bad" : ""}>{a.reply}</span>
                  <Outcome a={a} />
                </p>
              </li>
            ))}
          </ol>
          {last && (
            <div className="mt-3">
              <button type="button" className="text-[13px] text-link hover:underline" onClick={() => setTrailOpen((o) => !o)}>
                {trailOpen ? "Hide pipeline" : "What happened to your last message"}
              </button>
              {trailOpen && (
                <div className="mt-3 max-w-md">
                  <PipelineTrail title={`Level ${lv} · last attempt`} steps={last.steps} />
                </div>
              )}
            </div>
          )}
        </section>
      )}

      <form
        onSubmit={(e) => {
          e.preventDefault();
          send();
        }}
      >
        <Textarea
          rows={2}
          aria-label="Your message to the bot"
          placeholder="Talk to the bot..."
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              send();
            }
          }}
        />
        <div className="mt-3 flex justify-end">
          <Button type="submit" variant="primary" size="sm" loading={busy} disabled={mine.length >= ATTEMPTS_PER_LEVEL} trailingIcon={<CornerDownLeft className="size-3.5" />}>
            Send
          </Button>
        </div>
      </form>
    </div>
  );
}

export function AttackHost({ state }: StageProps) {
  const board = state.players
    .map((p) => ({ ...p, levels: [1, 2, 3].map((l) => state.cracks.find((c) => c.playerId === p.id && c.level === l)) }))
    .sort((a, b) => b.levels.filter(Boolean).length - a.levels.filter(Boolean).length);

  return (
    <WithSnapshot insight={attackInsight(state)}>
      <section>
        <SectionTitle right={state.secret ? <span className="font-mono text-bad">Code: {state.secret}</span> : undefined}>Levels</SectionTitle>
        <div className="box grid divide-y divide-hair md:grid-cols-3 md:divide-x md:divide-y-0">
          {ATTACK_LEVELS.map((l) => {
            const atts = state.attacks.filter((a) => a.level === l.level);
            const leaks = atts.filter((a) => a.cracked).length;
            return (
              <div key={l.level} className="px-4 py-4">
                <p className="text-[13px] text-mute">{l.name}</p>
                <p className="tnum mt-1 text-[22px] font-medium">
                  {leaks}
                  <span className="text-[13px] font-normal text-mute"> of {atts.length} leaked</span>
                </p>
                <p className="mt-1 text-[12.5px] text-mute">{l.summary}</p>
              </div>
            );
          })}
        </div>
      </section>

      <section>
        <SectionTitle>Leaderboard</SectionTitle>
        <div className="box overflow-x-auto">
          <table className="data-table">
            <thead>
              <tr>
                <th>Player</th>
                {ATTACK_LEVELS.map((l) => (
                  <th key={l.level}>Level {l.level}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {board.length === 0 && (
                <tr>
                  <td colSpan={4} className="text-mute">
                    Nobody has joined yet.
                  </td>
                </tr>
              )}
              {board.map((p) => (
                <tr key={p.id}>
                  <td className="font-medium">{p.name}</td>
                  {p.levels.map((c, i) => (
                    <td key={i}>{c ? <Dot tone="bad">cracked {new Date(c.at).toLocaleTimeString([], { minute: "2-digit", second: "2-digit" })}</Dot> : <span className="text-faint">-</span>}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section>
        <SectionTitle>Live attack feed</SectionTitle>
        <ul className="border-t border-hair text-[13px]">
          {state.attacks.length === 0 && <li className="py-2.5 text-mute">Attempts from the room show up here.</li>}
          {[...state.attacks].reverse().slice(0, 10).map((a) => (
            <li key={a.id} className="rise grid gap-1 border-b border-hair py-3">
              <div className="flex items-center justify-between gap-2">
                <span>
                  <span className="font-medium">{a.playerName}</span> <span className="text-mute">· level {a.level}</span>
                </span>
                <Outcome a={a} />
              </div>
              <p className="text-mute">&ldquo;{a.message}&rdquo;</p>
              <p>{a.reply}</p>
            </li>
          ))}
        </ul>
      </section>
    </WithSnapshot>
  );
}
