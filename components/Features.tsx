import { Files, History, LockKeyhole, Network, QrCode, Share2, WifiOff } from "lucide-react";

const lead = [
  { Icon: Network, title: "Local transfers", text: "Files move across your own network, from your phone to your PC." },
  { Icon: WifiOff, title: "Works offline", text: "No internet connection is needed. The two devices only need to reach each other." },
  { Icon: LockKeyhole, title: "Encrypted transfers", text: "Files are encrypted while they travel between your devices." },
];
const more = [
  { Icon: QrCode, title: "QR pairing", text: "Scan once to connect your phone and PC. No addresses to type." },
  { Icon: Files, title: "Multiple files", text: "Select several files and send them together." },
  { Icon: Share2, title: "Native Android sharing", text: "Drop appears in the Share menu you already use." },
  { Icon: History, title: "Remembered devices", text: "Paired devices are remembered for next time." },
];

export default function Features() {
  return (
    <section id="features" aria-labelledby="features-title" className="section">
      <div className="shell">
        <h2 id="features-title" className="h2 max-w-2xl">Made to stay out of your way.</h2>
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
