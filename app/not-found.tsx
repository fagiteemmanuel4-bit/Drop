import Link from "next/link";
import Logo from "@/components/Logo";

export default function NotFound() {
  return (
    <main className="shell flex min-h-svh flex-col items-center justify-center gap-6 text-center">
      <Logo />
      <h1 className="h2">This page isn’t here.</h1>
      <Link href="/" className="btn btn-primary">Go to the Drop home page</Link>
    </main>
  );
}
