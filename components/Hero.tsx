import DownloadButton from "./DownloadButton";
import LiquidOrb from "./LiquidOrb";
import DownloadCount from "./DownloadCount";

const androidPreview =
  "https://github.com/fagiteemmanuel4-bit/Drop/releases/download/android-native-preview/Drop-Android-native-preview.apk";

export default function Hero() {
  return (
    <section id="top" className="flex min-h-svh flex-col justify-between overflow-hidden">
      <div className="shell flex flex-col items-center pt-20 text-center">
        <div className="w-[min(68vw,21rem,32svh)]"><LiquidOrb /></div>
        <h1 className="mt-4 text-balance text-[clamp(3.25rem,min(11vw,15svh),8.5rem)] font-semibold leading-[.95] tracking-[-.055em]">
          Share with Drop.
        </h1>
        <p className="lead mt-5">
          Try nearby sharing between Android phones. Install the preview on both phones and connect them to the same Wi-Fi.
        </p>
        <div className="mt-7 flex w-full flex-col justify-center gap-3 sm:w-auto sm:flex-row">
          <a href={androidPreview} className="btn btn-primary">Download Android preview APK</a>
          <DownloadButton platform="android" variant="glass" />
        </div>
        <p className="mt-3 max-w-xl text-sm text-mist">
          Preview is Android-to-Android only. For sending to a Windows PC, use the Android 1.3 APK.
        </p>
      </div>
      <div className="text-center"><DownloadCount /></div>
      {/* Nested arcs echo the catch line under the drop in the logo */}
      <svg aria-hidden viewBox="0 180 1200 340" preserveAspectRatio="none" className="mt-6 h-20 w-full shrink-0 sm:h-24">
        <defs>
          <linearGradient id="arc" x1="0" x2="1">
            <stop offset=".12" stopColor="#f4f4f5" stopOpacity="0" />
            <stop offset=".38" stopColor="#f0b37a" stopOpacity=".5" />
            <stop offset=".5" stopColor="#f4f4f5" stopOpacity=".55" />
            <stop offset=".62" stopColor="#9ccbff" stopOpacity=".5" />
            <stop offset=".88" stopColor="#f4f4f5" stopOpacity="0" />
          </linearGradient>
        </defs>
        {[0, 1, 2, 3, 4].map((i) => (
          <path key={i} d={`M ${120 - i * 45} ${190 + i * 34} C ${330 - i * 20} ${470 + i * 22}, ${870 + i * 20} ${470 + i * 22}, ${1080 + i * 45} ${190 + i * 34}`}
            fill="none" stroke="url(#arc)" strokeWidth="1.2" opacity={0.75 - i * 0.14} />
        ))}
      </svg>
    </section>
  );
}
