import { Plus } from "lucide-react";

const faqs: { q: string; a: React.ReactNode }[] = [
  { q: "Does Drop work without internet?", a: <p>Yes. Your phone and PC need to be on the same local network, but that network doesn’t need an internet connection.</p> },
  { q: "Why does Android ask for permission to install the app?", a: (
    <>
      <p>Android asks before installing an APK that doesn’t come from an app store. When prompted, open Settings, allow installs from the browser or file manager you used, then go back and tap Install.</p>
      <p>You can turn that permission off again afterwards. Only install the Drop APK from your own PC or an official Drop download link.</p>
    </>
  ) },
  { q: "How do I pair my phone and PC?", a: <p>Connect both to the same network, open Drop on your PC and scan the QR code with your phone. Drop remembers paired devices for next time.</p> },
  { q: "What if Drop isn’t on my phone yet?", a: <p>You can download the Android APK from your Windows PC over the local network, so you don’t need internet on your phone.</p> },
  { q: "Windows Firewall is blocking Drop. What should I do?", a: (
    <ol className="list-decimal space-y-1 pl-5">
      <li>Open Windows Security, then Firewall &amp; network protection.</li>
      <li>Choose Allow an app through firewall, then Change settings.</li>
      <li>Find Drop and tick Private. If it isn’t listed, choose Allow another app and add it.</li>
      <li>Check that your current network is set to Private in Windows network settings. Only do this on a network you trust.</li>
    </ol>
  ) },
  { q: "My phone can’t find or reach my PC. How do I fix it?", a: (
    <ul className="list-disc space-y-1 pl-5">
      <li>Check that both devices are on the same network, and that Drop is open on the PC.</li>
      <li>Turn off any VPN on either device while you test.</li>
      <li>Avoid guest Wi-Fi, which often stops devices from seeing each other. Some public networks do the same.</li>
      <li>Check the Windows Firewall steps above.</li>
      <li>Restart both apps and scan the QR code again.</li>
    </ul>
  ) },
  { q: "Which platforms are supported?", a: <p>Drop sends files from Android phones to Windows PCs. It doesn’t currently support iPhone, iPad, macOS or Linux, or sending from Windows to Android. See the download cards for version requirements.</p> },
];

export default function Faq() {
  return (
    <section id="faq" aria-labelledby="faq-title" className="section">
      <div className="shell grid gap-12 lg:grid-cols-[1fr_1.6fr]">
        <h2 id="faq-title" className="h2">Questions, answered.</h2>
        <div className="border-t border-white/15">
          {faqs.map(({ q, a }) => (
            <details key={q} className="group border-b border-white/15">
              <summary className="flex cursor-pointer items-center justify-between gap-6 py-6 text-lg font-medium">
                <h3>{q}</h3>
                <Plus size={20} aria-hidden className="shrink-0 text-mist transition-transform group-open:rotate-45" />
              </summary>
              <div className="max-w-xl space-y-3 pb-7 leading-relaxed text-mist">{a}</div>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}
