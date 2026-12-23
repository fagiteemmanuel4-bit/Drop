"use client";

import { useEffect, useRef, useState } from "react";
import { Check, FileText, Image as ImageIcon, Film, Pause, Play, Share2 } from "lucide-react";
import Logo from "./Logo";

const steps = [
  { label: "Scan", text: "Drop on your PC shows a QR code. Point your phone at it." },
  { label: "Pair", text: "The phone and PC pair, and remember each other." },
  { label: "Share", text: "Select files on your phone, tap Share, then choose Drop." },
  { label: "Receive", text: "A liquid orb floats on your PC while the files arrive." },
];
const DURATION = 4200;

const files = [
  { name: "Holiday.jpg", Icon: ImageIcon },
  { name: "Clip.mp4", Icon: Film },
  { name: "Notes.pdf", Icon: FileText },
];

/** Decorative pattern only: it is intentionally not a scannable code. */
function FakeQr({ className = "" }: { className?: string }) {
  const n = 21;
  const finder = (x: number, y: number) => (
    <g key={`${x}-${y}`}>
      <rect x={x} y={y} width="7" height="7" rx="1.6" fill="#09090b" />
      <rect x={x + 1} y={y + 1} width="5" height="5" rx="1" fill="#f4f4f5" />
      <rect x={x + 2} y={y + 2} width="3" height="3" rx=".6" fill="#09090b" />
    </g>
  );
  const cells = [];
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const corner = (x < 8 && y < 8) || (x > 12 && y < 8) || (x < 8 && y > 12);
      if (!corner && (x * 7 + y * 11 + x * y * 3) % 5 < 2) cells.push(<rect key={`${x}.${y}`} x={x} y={y} width=".92" height=".92" rx=".25" />);
    }
  return (
    <svg viewBox="-2 -2 25 25" className={className} aria-hidden>
      <rect x="-2" y="-2" width="25" height="25" rx="2.5" fill="#f4f4f5" />
      <g fill="#09090b">{cells}</g>
      {finder(0, 0)}{finder(14, 0)}{finder(0, 14)}
    </svg>
  );
}

function Phone({ step }: { step: number }) {
  return (
    <div className="relative mx-auto h-[25rem] w-[12.5rem] shrink-0 rounded-[2.4rem] border border-white/20 bg-black p-2 shadow-2xl shadow-black">
      <div className="relative flex h-full flex-col overflow-hidden rounded-[1.9rem] bg-graphite p-3">
        <div className="mx-auto mb-4 h-1 w-14 rounded-full bg-white/20" />
        <div key={step} className="rise flex min-h-0 flex-1 flex-col">
          {step === 0 && (
            <>
              <p className="text-center text-sm font-medium">Scan to pair</p>
              <div className="relative my-auto aspect-square overflow-hidden rounded-2xl bg-black">
                <FakeQr className="absolute inset-[17%] w-[66%] opacity-70" />
                <div className="scanline absolute inset-x-3 h-px bg-glint shadow-[0_0_12px_2px_#9ccbff]" />
              </div>
              <p className="pb-3 text-center text-xs text-mist">Point at the code on your PC</p>
            </>
          )}
          {step === 1 && (
            <div className="m-auto text-center">
              <span className="mx-auto grid size-16 place-items-center rounded-full bg-frost text-ink"><Check size={30} strokeWidth={2.5} /></span>
              <p className="mt-4 font-medium">Paired</p>
              <p className="mt-1 text-xs text-mist">Desktop PC</p>
            </div>
          )}
          {step === 2 && (
            <>
              <p className="text-sm font-medium">3 selected</p>
              <ul className="mt-3 space-y-2">
                {files.map(({ name, Icon }) => (
                  <li key={name} className="flex items-center gap-2 rounded-xl bg-white/[.07] p-2 text-xs">
                    <Icon size={16} className="text-glint" />{name}<Check size={14} className="ml-auto" />
                  </li>
                ))}
              </ul>
              <div className="-mx-3 -mb-3 mt-auto rounded-t-3xl bg-[#222229] p-4">
                <p className="flex items-center gap-2 text-xs text-mist"><Share2 size={13} />Share</p>
                <div className="mt-3 flex w-14 flex-col items-center gap-1.5 text-xs">
                  <span className="rounded-2xl ring-2 ring-glint ring-offset-2 ring-offset-[#222229]"><Logo size={44} wordmark={false} /></span>
                  Drop
                </div>
              </div>
            </>
          )}
          {step === 3 && (
            <div className="m-auto text-center">
              <Logo size={56} wordmark={false} />
              <p className="mt-4 text-sm font-medium">Sending 3 files</p>
              <div className="mx-auto mt-3 h-1 w-28 overflow-hidden rounded-full bg-white/15"><div className="fill h-full origin-left bg-frost" /></div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function Pc({ step }: { step: number }) {
  return (
    <div className="w-full min-w-0 max-w-xl">
      <div className="relative aspect-[4/3] overflow-hidden rounded-2xl border border-white/20 bg-[radial-gradient(120%_90%_at_80%_0%,#20222c,#0b0b0e_65%)] sm:aspect-[16/10]">
        {step < 3 && (
          <div className="glass absolute left-1/2 top-[46%] w-[68%] -translate-x-1/2 -translate-y-1/2 rounded-2xl bg-ink p-4 text-center sm:w-[58%]">
            <div className="flex justify-center"><Logo size={22} /></div>
            <div key={step} className="rise mt-3">
              {step === 0 ? (
                <><FakeQr className="mx-auto w-[48%]" /><p className="mt-2 text-xs text-mist">Scan with your phone</p></>
              ) : (
                <div className="py-5 sm:py-8">
                  <p className="font-medium">{step === 1 ? "Phone connected" : "Ready to receive"}</p>
                  <p className="mt-1 text-xs text-mist">{step === 1 ? "This device will be remembered" : "Share from your Android phone"}</p>
                </div>
              )}
            </div>
          </div>
        )}
        {step === 3 && (
          <div className="rise absolute bottom-12 right-5 flex items-center gap-4 sm:right-7">
            <div className="glass rounded-2xl px-4 py-2 text-right text-xs">
              <p className="font-medium">Receiving 3 files</p><p className="text-mist">from your phone</p>
            </div>
            <div className="mini-orb size-16 sm:size-20" />
          </div>
        )}
        <div className="absolute inset-x-0 bottom-0 flex h-8 items-center justify-center gap-2 border-t border-white/10 bg-black/50">
          {[0, 1, 2, 3].map((i) => <span key={i} className="size-3 rounded bg-white/25" />)}
        </div>
      </div>
      <div className="mx-auto h-2 w-1/3 rounded-b-xl bg-white/15" />
    </div>
  );
}

export default function Demo() {
  const [step, setStep] = useState(0);
  const [playing, setPlaying] = useState(true);
  const [visible, setVisible] = useState(false);
  const stage = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) setPlaying(false);
    const observer = new IntersectionObserver(([e]) => setVisible(e.isIntersecting), { threshold: 0.35 });
    observer.observe(stage.current!);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!playing || !visible) return;
    const id = setTimeout(() => setStep((s) => (s + 1) % steps.length), DURATION);
    return () => clearTimeout(id);
  }, [step, playing, visible]);

  return (
    <section id="demo" aria-labelledby="demo-title" className="section">
      <div className="shell">
        <h2 id="demo-title" className="h2 text-center">From your pocket to your PC.</h2>
        <div ref={stage} className="glass mt-14 rounded-[2rem] p-4 sm:p-8 lg:p-12">
          <div role="img" aria-label={`Illustration, step ${step + 1} of 4: ${steps[step].text}`} className="flex flex-col items-center gap-8 md:flex-row md:justify-center md:gap-10">
            <Phone step={step} />
            <Pc step={step} />
          </div>
          <p aria-live={playing ? "off" : "polite"} className="mx-auto mt-8 min-h-14 max-w-md text-center text-lg leading-snug">{steps[step].text}</p>
          <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
            {steps.map((s, i) => (
              <button key={s.label} type="button" aria-pressed={i === step}
                onClick={() => { setStep(i); setPlaying(false); }}
                className={`min-h-11 cursor-pointer rounded-full px-4 text-sm transition-colors ${i === step ? "bg-frost font-medium text-ink" : "bg-white/[.06] text-mist hover:bg-white/[.12] hover:text-frost"}`}>
                {s.label}
              </button>
            ))}
            <button type="button" onClick={() => setPlaying(!playing)} aria-label={playing ? "Pause demonstration" : "Play demonstration"}
              className="grid size-11 cursor-pointer place-items-center rounded-full border border-white/20 hover:bg-white/10">
              {playing ? <Pause size={17} /> : <Play size={17} />}
            </button>
          </div>
        </div>
        <p className="mt-4 text-center text-sm text-mist">Illustration of the flow. The actual app screens may look different.</p>
      </div>
    </section>
  );
}
