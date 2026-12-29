/**
 * Release settings. Set these in .env.local (see .env.example) or edit the fallbacks here.
 * Values are baked in at build time, so rebuild after changing them.
 */
const value = (v: string | undefined, fallback = "") => v?.trim() || fallback;

export const site = {
  name: "Drop",
  url: value(process.env.NEXT_PUBLIC_SITE_URL, process.env.VERCEL_PROJECT_PRODUCTION_URL ? "https://" + process.env.VERCEL_PROJECT_PRODUCTION_URL : "http://localhost:3000").replace(/\/$/, ""),
  title: "Drop: local file sharing between Android and Windows",
  description:
    "Drop 1.3 sends files from Android to a paired Windows PC over a reachable local network. An experimental Android-to-Android preview is also available. Direct no-router mode and Windows-to-Android sending are in development.",
};

export type Platform = "windows" | "android";

export const releases: Record<
  Platform,
  { name: string; action: string; fileType: string; url: string; version: string; requires: string; envKey: string }
> = {
  windows: {
    name: "Drop for Windows",
    action: "Download for Windows",
    fileType: "Windows app",
    url: value(process.env.NEXT_PUBLIC_WINDOWS_URL),
    version: value(process.env.NEXT_PUBLIC_WINDOWS_VERSION, "1.3.0"),
    requires: value(process.env.NEXT_PUBLIC_WINDOWS_REQUIRES, "Windows 10 or 11 (64-bit), .NET Framework 4.8"),
    envKey: "NEXT_PUBLIC_WINDOWS_URL",
  },
  android: {
    name: "Drop for Android",
    action: "Download Android 1.3 APK",
    fileType: "APK file",
    url: value(process.env.NEXT_PUBLIC_ANDROID_URL, "https://raw.githubusercontent.com/fagiteemmanuel4-bit/Drop/main/downloads/Drop-Android-1.3.apk"),
    version: value(process.env.NEXT_PUBLIC_ANDROID_VERSION, "1.3.0"),
    requires: value(process.env.NEXT_PUBLIC_ANDROID_REQUIRES, "Android 8.0 or newer"),
    envKey: "NEXT_PUBLIC_ANDROID_URL",
  },
};

export const nav = [
  { href: "#demo", label: "Demo" },
  { href: "#how", label: "How it works" },
  { href: "#features", label: "Features" },
  { href: "#privacy", label: "Privacy" },
  { href: "#faq", label: "FAQ" },
];
