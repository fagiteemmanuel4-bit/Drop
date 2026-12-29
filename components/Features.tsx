import { Files, History, LockKeyhole, Network, QrCode, Share2, WifiOff } from "lucide-react";

const lead = [
  { Icon: Network, title: "Local PC transfers", text: "The Android 1.3 app sends files to a paired Windows PC on a reachable local network." },
  { Icon: WifiOff, title: "No internet required", text: "Android 1.3 and Windows can transfer over the same local network without internet access." },
  { Icon: LockKeyhole, title: "Encrypted PC transfers", text: "The Android 1.3 to Windows path uses a pinned TLS connection and paired device credentials." },
];
const more = [
  { Icon: QrCode, title: "QR pairing", text: "Pair the Android 1.3 app with a Windows PC by scanning its QR code." },
  { Icon: Files, title: "Multiple files", text: "Select several files and send them together." },
  { Icon: Share2, title: "Native Android sharing", text: "Drop appears in the Android Share menu." },
  { Icon: History, title: "Remembered devices", text: "Paired PCs are remembered for next time." },
];

export default function Features() {
  return (
    <section id="features" aria-labelledby="features-title" className="section">
      <div className="shell">
        <h2 id="features-title" className="h2 max-w-2xl">Made to stay out of your way.</h2>
        <p className="mt-4 max-w-2xl leading-relaxed text-mist">
          These secure-transfer details apply to Android 1.3 sending to Windows. The separate Android phone preview uses the same Wi-Fi and is experimental.
        </p>
        <ul className="mt-14 grid gap-4 md:grid-cols-3">
          {lead.map(({ Icon, title, text }) => (
            <li key={title} className="glass rounded-3xl p-8">
              <Icon size={34} strokeWidth={1.4} aria-hidden />
              <h3 className="mt-14 text-2xl font-semibold tracking-tight">{title}</h3>
              <p className="mt-3 leading-relaxed text-mist">{text}</p>
            </li>
          ))}
        </ul>
        <ul className="mt-12 grid gap-x-8 gap-y-10 sm:grid-cols-2 lg:grid-cols-4">
          {more.map(({ Icon, title, text }) => (
            <li key={title}>
              <Icon size={24} strokeWidth={1.5} aria-hidden />
              <h3 className="mt-4 font-semibold">{title}</h3>
              <p className="mt-2 text-[.95rem] leading-relaxed text-mist">{text}</p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
