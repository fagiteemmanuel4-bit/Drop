"use client";
import DownloadButton from "./DownloadButton";
import { useReleaseStats } from "@/lib/useReleaseStats";
import { releases, type Platform } from "@/lib/config";

const about: Record<Platform, string> = {
  windows: "Receives your files and shows the floating transfer orb, with a soft sound as each transfer begins.",
  android: "Pairs with your PC and adds Drop to your Share menu. You can also get it from your PC over the local network.",
};

export default function Downloads() {
  const { stats, failed } = useReleaseStats();
  return (
    <section id="downloads" aria-labelledby="downloads-title" className="section">
      <div className="shell">
        <h2 id="downloads-title" className="h2 text-center">Get Drop.</h2>
        <p className="lead mx-auto mt-5 text-center">You’ll need the Windows app on your PC and the Android app on your phone.</p>
        <div className="mt-14 grid gap-4 md:grid-cols-2">
          {(Object.keys(releases) as Platform[]).map((platform) => {
            const r = releases[platform];
            return (
              <article key={platform} className="glass flex flex-col rounded-[2rem] p-7 sm:p-10">
                <h3 className="text-3xl font-semibold tracking-tight">{r.name}</h3>
                <p className="mt-4 leading-relaxed text-mist">{about[platform]}</p>
                <dl className="mb-8 mt-8 divide-y divide-white/10 border-y border-white/10 text-sm">
                  {[["Version", stats?.[platform]?.version || r.version], ["Requires", r.requires], ["Format", r.fileType]].map(([k, v]) => (
                    <div key={k} className="flex justify-between gap-6 py-3"><dt className="text-mist">{k}</dt><dd className="text-right">{v}</dd></div>
                  ))}
                </dl>
                <div className="mt-auto">
                  <DownloadButton platform={platform} className="w-full" />
                  {platform === "android" && !r.url && !stats?.[platform]?.url && <p className="mt-3 text-center text-sm text-ember">{failed ? "Release information unavailable" : stats ? "Release file not linked yet" : "Checking releases…"}</p>}
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
