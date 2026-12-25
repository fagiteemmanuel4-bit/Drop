import Logo from "./Logo";
import { nav } from "@/lib/config";

export default function Footer() {
  return (
    <footer className="border-t border-white/10 py-14">
      <div className="shell flex flex-col gap-10 md:flex-row md:items-start md:justify-between">
        <div>
          <Logo size={44} />
          <p className="mt-4 max-w-xs text-sm leading-relaxed text-mist">Android to Windows file sharing over your local network.</p>
        </div>
        <nav aria-label="Footer">
          <ul className="grid grid-cols-2 gap-x-14 text-sm text-mist sm:grid-cols-3">
            {[...nav, { href: "#downloads", label: "Downloads" }, { href: "https://github.com/fagiteemmanuel4-bit/Drop", label: "Source code" }, { href: "#top", label: "Back to top" }].map((n) => (
              <li key={n.href}><a href={n.href} className="block py-2 hover:text-frost">{n.label}</a></li>
            ))}
          </ul>
        </nav>
      </div>
    </footer>
  );
}
