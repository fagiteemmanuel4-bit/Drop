"use client";

import { Download } from "lucide-react";
import { useReleaseStats } from "@/lib/useReleaseStats";

export default function DownloadCount() {
  const { stats, failed } = useReleaseStats();
  return (
    <div className="mt-6 inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[.04] px-4 py-2 text-sm text-mist" aria-live="polite">
      <Download size={16} aria-hidden />
      {stats ? <><strong className="font-semibold text-frost">{stats.total.toLocaleString("en-US")}</strong> release downloads</> :
        failed ? "Download count unavailable" : "Loading download count…"}
    </div>
  );
}
