"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { PublicState } from "@/lib/view";

export type Auth = { hostKey?: string; playerId?: string };

export function useApi(auth: Auth) {
  return useCallback(
    async <T = unknown>(path: string, body?: unknown): Promise<T> => {
      const headers: Record<string, string> = { "content-type": "application/json" };
      if (auth.hostKey) headers["x-host-key"] = auth.hostKey;
      if (auth.playerId) headers["x-player-id"] = auth.playerId;
      const res = await fetch(path, {
        method: body === undefined ? "GET" : "POST",
        headers,
        body: body === undefined ? undefined : JSON.stringify(body),
        cache: "no-store",
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw Object.assign(new Error(data.error ?? `Request failed (${res.status})`), { status: res.status });
      return data as T;
    },
    [auth.hostKey, auth.playerId],
  );
}

export function useSessionState(auth: Auth, intervalMs = 1200) {
  const api = useApi(auth);
  const [state, setState] = useState<PublicState | null>(null);
  const [error, setError] = useState<{ message: string; status?: number } | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const refresh = useCallback(async () => {
    try {
      setState(await api<PublicState>("/api/state"));
      setError(null);
    } catch (e) {
      const err = e as Error & { status?: number };
      setError({ message: err.message, status: err.status });
    }
  }, [api]);

  useEffect(() => {
    if (!auth.hostKey && !auth.playerId) return;
    let alive = true;
    const loop = async () => {
      await refresh();
      if (alive) timer.current = setTimeout(loop, intervalMs);
    };
    loop();
    return () => {
      alive = false;
      if (timer.current) clearTimeout(timer.current);
    };
  }, [auth.hostKey, auth.playerId, intervalMs, refresh]);

  return { state, error, refresh, api };
}

export const usd = (n: number) => (n < 0.01 ? `$${n.toFixed(5)}` : `$${n.toFixed(3)}`);
export const ms = (n: number) => (n >= 1000 ? `${(n / 1000).toFixed(1)}s` : `${n}ms`);
