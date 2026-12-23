"use client";

import { useId, useRef } from "react";
import { Monitor, Smartphone, X } from "lucide-react";
import { releases, type Platform } from "@/lib/config";
import { useReleaseStats } from "@/lib/useReleaseStats";

type Props = { platform: Platform; variant?: "primary" | "glass"; className?: string };

/** A real download link when a release URL is configured; otherwise a button that says so. */
export default function DownloadButton({ platform, variant = "primary", className = "" }: Props) {
  const release = releases[platform];
  const { stats } = useReleaseStats();
  const url = release.url || stats?.[platform]?.url;
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const Icon = platform === "windows" ? Monitor : Smartphone;
  const classes = `btn btn-${variant} ${className}`;
  const label = <><Icon size={19} aria-hidden />{release.action}</>;

  if (url) return <a href={url} className={classes}>{label}</a>;

  return (
    <>
      <button type="button" className={classes} aria-haspopup="dialog" onClick={() => dialog.current?.showModal()}>
        {label}
      </button>
      <dialog
        ref={dialog}
        aria-labelledby={titleId}
        onClick={(e) => e.target === e.currentTarget && e.currentTarget.close()}
        className="m-auto w-[min(100%-2rem,28rem)] rounded-3xl border border-white/15 bg-graphite p-0 text-left text-frost"
      >
        <div className="p-7">
          <div className="flex items-start justify-between gap-4">
            <h2 id={titleId} className="text-xl font-semibold tracking-tight">{release.name} isn’t available yet</h2>
            <form method="dialog">
              <button aria-label="Close" className="-mr-2 -mt-1 grid size-10 cursor-pointer place-items-center rounded-full hover:bg-white/10">
                <X size={20} />
              </button>
            </form>
          </div>
          <p className="mt-3 leading-relaxed text-mist">The release file hasn’t been linked. Check back soon.</p>
          {process.env.NODE_ENV === "development" && (
            <p className="mt-3 break-all rounded-xl bg-black/40 p-3 text-sm text-ember">
              Developer note: set {release.envKey} in .env.local.
            </p>
          )}
          <a href="#downloads" onClick={() => dialog.current?.close()} className="btn btn-primary mt-6 w-full">
            See download details
          </a>
        </div>
      </dialog>
    </>
  );
}
