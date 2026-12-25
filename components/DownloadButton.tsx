"use client";

import { useId, useRef, useState } from "react";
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
  const [preparing, setPreparing] = useState(false);
  const [downloadError, setDownloadError] = useState(false);
  const titleId = useId();
  const Icon = platform === "windows" ? Monitor : Smartphone;
  const classes = `btn btn-${variant} ${className}`;
  const label = <><Icon size={19} aria-hidden />{release.action}</>;


  if (url) return <a href={url} className={classes}>{label}</a>;

  if (platform === "windows") {
    async function downloadWindows() {
      if (preparing) return;
      setPreparing(true);
      setDownloadError(false);
      try {
        const parts: Blob[] = [];
        const count = 66;
        const base = "https://raw.githubusercontent.com/fagiteemmanuel4-bit/Drop/main/downloads/windows/DropSetup-1.3.exe.part";
        for (let start = 1; start <= count; start += 6) {
          const indices = Array.from({ length: Math.min(6, count - start + 1) }, (_, offset) => start + offset);
          const fetched = await Promise.all(indices.map(async (index) => {
            const suffix = String(index).padStart(3, "0");
            const response = await fetch(base + suffix, { cache: "force-cache" });
            if (!response.ok) throw new Error("An installer part could not be downloaded.");
            return new Blob([await response.arrayBuffer()]);
          }));
          parts.push(...fetched);
        }
        const installer = new Blob(parts, { type: "application/vnd.microsoft.portable-executable" });
        if (installer.size !== 45774336) throw new Error("The installer size did not match.");
        const digest = await crypto.subtle.digest("SHA-256", await installer.arrayBuffer());
        const hash = Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, "0")).join("").toUpperCase();
        if (hash !== "E99B92B8E43F792045F1F0A2A01A7B9DF521712D79345CF92C57FEC757255EDA") {
          throw new Error("The installer checksum did not match.");
        }
        const objectUrl = URL.createObjectURL(installer);
        const link = document.createElement("a");
        link.href = objectUrl;
        link.download = "DropSetup-1.3.exe";
        document.body.appendChild(link);
        link.click();
        link.remove();
        window.setTimeout(() => URL.revokeObjectURL(objectUrl), 60000);
      } catch {
        setDownloadError(true);
      } finally {
        setPreparing(false);
      }
    }
    return (
      <div>
        <button type="button" className={classes} onClick={downloadWindows} disabled={preparing}>
          <Icon size={19} aria-hidden />{preparing ? "Preparing secure download…" : release.action}
        </button>
        <p className="mt-3 text-center text-sm text-mist" role="status">
          {downloadError ? "Download or checksum verification failed. Please try again." : "Installer checksum is verified before saving. Unsigned evaluation build."}
        </p>
      </div>
    );
  }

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
