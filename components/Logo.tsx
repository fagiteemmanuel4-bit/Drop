/** The official Drop mark, served unmodified from /public/brand. */
export default function Logo({ size = 36, wordmark = true }: { size?: number; wordmark?: boolean }) {
  return (
    <span className="inline-flex items-center gap-2.5">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/brand/drop-icon.svg" alt={wordmark ? "" : "Drop"} width={size} height={size} className="rounded-[22%] ring-1 ring-white/15" />
      {wordmark && <span className="text-xl font-semibold tracking-tight">Drop</span>}
    </span>
  );
}
