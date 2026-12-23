import { NextResponse } from "next/server";

type Asset = { name: string; browser_download_url: string; download_count: number };
type Release = { tag_name: string; draft: boolean; prerelease: boolean; assets: Asset[] };

// GitHub owns the durable counters. No visitor identifiers are collected here.
export async function GET() {
  const repo = process.env.DROP_RELEASE_REPOSITORY || "fagiteemmanuel4-bit/Drop";
  if (!/^[\w.-]+\/[\w.-]+$/.test(repo)) return NextResponse.json({ error: "Invalid repository" }, { status: 503 });
  const headers: Record<string, string> = { Accept: "application/vnd.github+json", "User-Agent": "Drop-Website" };
  if (process.env.GITHUB_TOKEN) headers.Authorization = "Bearer " + process.env.GITHUB_TOKEN;
  try {
    const releases: Release[] = [];
    for (let page = 1; page <= 10; page++) {
      const response = await fetch("https://api.github.com/repos/" + repo + "/releases?per_page=100&page=" + page, {
        headers, next: { revalidate: 300 }, signal: AbortSignal.timeout(8000),
      });
      if (!response.ok) throw new Error("GitHub unavailable");
      const data: Release[] = await response.json();
      releases.push(...data.filter(r => !r.draft && !r.prerelease));
      if (!response.headers.get("link")?.includes('rel="next"')) break;
      if (page === 10) throw new Error("Release history exceeds the reporting limit");
    }
    let total = 0;
    let windows: { url: string; version: string } | null = null;
    let android: { url: string; version: string } | null = null;
    for (const release of releases) {
      for (const asset of release.assets) {
        const name = asset.name.toLowerCase();
        if (!name.endsWith(".exe") && !name.endsWith(".apk")) continue;
        total += asset.download_count;
        if (!windows && name.endsWith(".exe")) windows = { url: asset.browser_download_url, version: release.tag_name };
        if (!android && name.endsWith(".apk")) android = { url: asset.browser_download_url, version: release.tag_name };
      }
    }
    return NextResponse.json({ total, windows, android }, { headers: { "Cache-Control": "public, s-maxage=300, stale-while-revalidate=600" } });
  } catch {
    return NextResponse.json({ error: "Download statistics are temporarily unavailable" }, { status: 503 });
  }
}
