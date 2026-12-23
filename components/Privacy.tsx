import { Monitor, Smartphone } from "lucide-react";

export default function Privacy() {
  return (
    <section id="privacy" aria-labelledby="privacy-title" className="section border-y border-white/10 bg-black">
      <div className="shell text-center">
        <h2 id="privacy-title" className="h2 mx-auto max-w-3xl">Your files take the short way.</h2>
        <p className="lead mx-auto mt-6">
          Files travel directly from your phone to your PC over the local network, encrypted on the way. They aren’t uploaded to a cloud server in between.
        </p>
        <div role="img" aria-label="An encrypted connection running directly from an Android phone to a Windows PC" className="mx-auto mt-16 flex max-w-2xl items-center gap-4">
          <figure className="shrink-0"><Smartphone size={44} strokeWidth={1.2} className="mx-auto" /><figcaption className="mt-3 text-sm text-mist">Your phone</figcaption></figure>
          <div className="mb-8 h-px flex-1 bg-gradient-to-r from-ember/20 via-frost to-glint/20" />
          <figure className="shrink-0"><Monitor size={52} strokeWidth={1.2} className="mx-auto" /><figcaption className="mt-3 text-sm text-mist">Your PC</figcaption></figure>
        </div>
        <p className="mx-auto mt-12 max-w-lg text-sm leading-relaxed text-mist">
          This describes file transfers in the Drop apps. Downloading Drop from this website uses your internet connection like any other download.
        </p>
      </div>
    </section>
  );
}
