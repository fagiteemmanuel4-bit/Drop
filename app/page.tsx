import Header from "@/components/Header";
import Hero from "@/components/Hero";
import Demo from "@/components/Demo";
import HowItWorks from "@/components/HowItWorks";
import Features from "@/components/Features";
import Downloads from "@/components/Downloads";
import Privacy from "@/components/Privacy";
import Faq from "@/components/Faq";
import Footer from "@/components/Footer";
import { releases, site } from "@/lib/config";

const jsonLd = {
  "@context": "https://schema.org",
  "@type": "SoftwareApplication",
  name: site.name,
  description: site.description,
  operatingSystem: "Windows, Android",
  applicationCategory: "UtilitiesApplication",
  ...(releases.windows.url && { downloadUrl: releases.windows.url }),
};

export default function Page() {
  return (
    <>
      <a href="#main" className="btn btn-primary fixed left-4 top-3 z-[60] -translate-y-24 focus:translate-y-0">
        Skip to content
      </a>
      <Header />
      <main id="main" tabIndex={-1}>
        <Hero />
        <Demo />
        <HowItWorks />
        <Features />
        <Downloads />
        <Privacy />
        <Faq />
      </main>
      <Footer />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
    </>
  );
}
