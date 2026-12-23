const steps = [
  {
    title: "Open Drop on your PC",
    text: "Connect your PC and phone to the same local network, then open Drop on Windows to show the pairing QR code.",
  },
  {
    title: "Scan to pair",
    text: "Scan the code with your phone. If Drop isn’t installed yet, you can download the Android APK straight from your PC over the local network.",
  },
  {
    title: "Share your files",
    text: "Select one file or many, tap Share and choose Drop. They go to your paired PC.",
  },
];

export default function HowItWorks() {
  return (
    <section id="how" aria-labelledby="how-title" className="section">
      <div className="shell">
        <h2 id="how-title" className="h2">Three steps. Then just one.</h2>
        <p className="lead mt-5">Pair once. After that, sending is part of your phone’s Share menu.</p>
        <ol className="mt-16 grid gap-10 md:grid-cols-3 md:gap-8">
          {steps.map((s, i) => (
            <li key={s.title} className="relative border-t border-white/15 pt-7">
              <span aria-hidden className="block text-7xl font-light leading-none tracking-tighter text-white/30">{i + 1}</span>
              <h3 className="mt-7 text-2xl font-semibold tracking-tight">{s.title}</h3>
              <p className="mt-3 leading-relaxed text-mist">{s.text}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
