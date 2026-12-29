"use client";
import DownloadButton from "./DownloadButton";
import { useReleaseStats } from "@/lib/useReleaseStats";
import { releases, type Platform } from "@/lib/config";

const about: Record<Platform, string> = {
  windows: "Receives your files and shows the floating transfer orb, with a soft sound as each transfer begins.",
  android: "Install the Android 1.3 test build, then share files to a paired Windows PC on the same local Wi-Fi network.",
};

const androidPreview =
  "https://github.com/fagiteemmanuel4-bit/Drop/releases/download/android-native-preview/Drop-Android-native-preview.apk";

export default function Downloads() {
  const { stats, failed } = useReleaseStats();
  return (
    <section id="downloads" aria-labelledby="downloads-title" className="section">
      <div className="shell">
        <h2 id="downloads-title" className="h2 text-center">Get Drop.</h2>
        <p className="lead mx-auto mt-5 text-center">You’ll need the Windows app on your PC and the Android app on your phone.</p>
        <article className="glass mx-auto mt-10 max-w-3xl rounded-[2rem] p-7 sm:p-10">
          <p className="text-sm font-semibold uppercase tracking-[.16em] text-sky-300">Android preview</p>
          <h3 className="mt-3 text-3xl font-semibold tracking-tight">Try nearby sharing between phones.</h3>
          <p className="mt-4 leading-relaxed text-mist">
            Install this preview on two Android phones. Connect both to the same Wi-Fi. On the receiving phone, add Drop in Quick Settings and turn it on. On the sending phone, share a file with Drop; the receiver can accept or decline.
          </p>
          <p className="mt-4 text-sm text-mist">Experimental preview. Android 8 or newer. It does not connect to the current Windows receiver.</p>
          <p className="mt-2 text-sm text-ember">Transfers are currently unencrypted. Test with non-sensitive files on a trusted Wi-Fi network.</p>
          <a href={androidPreview} className="btn btn-primary mt-7 w-full sm:w-auto">Download Android preview APK</a>
        </article>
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
