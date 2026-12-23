# Drop website

A responsive Next.js website for Drop, with local file-transfer information and release downloads.

## Run locally

Install Node.js 20.9 or newer, then run

```bash
npm ci
npm run dev
```

Open http://localhost:3000. For a production build, run `npm run build` followed by `npm start`.

## Release downloads and counter

The site reads published, non-prerelease GitHub Releases from `fagiteemmanuel4-bit/Drop`. Attach Windows .exe and Android .apk assets to a release to enable the download buttons. The counter sums GitHub's reported download counts for these assets across published releases. Downloads from any source count, and GitHub may update the numbers with a delay. The site caches results for five minutes. If GitHub is unavailable, the site displays an unavailable state.

Set `DROP_RELEASE_REPOSITORY` to use another public repository. An optional server-only `GITHUB_TOKEN` can increase API rate limits. Keep it out of source control. The API reports unavailable statistics if the release history exceeds 1,000 releases.

## Deploy

Import this repository into Vercel with the Next.js preset. The default build settings work. Set `NEXT_PUBLIC_SITE_URL` to the production HTTPS domain for canonical URLs and social metadata. The site requires a server runtime for the release API.

The optional `NEXT_PUBLIC_WINDOWS_URL` and `NEXT_PUBLIC_ANDROID_URL` settings override download destinations. Downloads through those links are included in the counter only if they are also counted as GitHub Release assets in the configured repository. See `.env.example` for other display settings.

## Design

The visual design and brand images come from the supplied website project. The product demonstration is illustrative. The website supports keyboard navigation and reduced motion.
