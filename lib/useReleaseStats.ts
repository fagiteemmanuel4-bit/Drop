"use client";

import { useEffect, useState } from "react";

type Release = { url: string; version: string };
export type ReleaseStats = { total: number; windows: Release | null; android: Release | null };
let cached: Promise<ReleaseStats> | undefined;

export function useReleaseStats() {
  const [stats, setStats] = useState<ReleaseStats | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let active = true;
    cached ??= fetch("/api/releases").then(r => {
      if (!r.ok) throw new Error("Unavailable");
      return r.json() as Promise<ReleaseStats>;
    }).catch(e => { cached = undefined; throw e; });
    cached.then(s => { if (active) setStats(s); }).catch(() => { if (active) setFailed(true); });
    return () => { active = false; };
  }, []);
  return { stats, failed };
}
