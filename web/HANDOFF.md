# Handoff: nycsubway.app (2026-12-07)

The site is LIVE at https://nycsubway.app. This folder is the source. There is no git repo.

## Stack
React 18 + Vite 6 + Tailwind v4 + Leaflet + lucide-react. Build with `npm run build` (output goes to `dist/`). Run locally with `npm run dev`; the Vite proxy handles `/api/mta-alerts` locally.

## How it loads (keep this)
- `src/main.jsx` holds a small `Root` component. It fetches `/data/subwayData.json`, `/data/stations.json` and `/data/subwayLines.geojson`, and lazy-imports `App.jsx` at the same time. While that runs it shows a "Loading MTA data…" spinner, and a Retry button if loading fails.
- `App.jsx` receives the data as props: `App({ subwayData, stationsData, parsedGeojson })`. **Do not move the data back to `src/data` or import it statically.** The first JS download is about 47 KB gzipped; static imports would put the 9.7 MB of data back into it.
- The real MTA data lives in `public/data/`. Never replace or mock it. The Excel workbook is `public/NYC_Subway_System_Breakdown_2026.xlsx`.
- Leaflet's CSS is imported in `main.jsx`, not loaded from a CDN.

## What was added in the polish pass
- `index.html` has SEO, Open Graph and Twitter tags, canonical `https://nycsubway.app/`, JSON-LD (`WebApplication`) and theme colour. `public/` holds `og.png` (1200x630), `favicon.svg`, `robots.txt` and `sitemap.xml`.
- `src/components/AboutModal.jsx` covers the data sources (data.ny.gov), the methodology (~450 riders per delayed train, ~$7 per delayed trip) and an "independent, not affiliated with the MTA" note. It opens from the ⓘ next to the title in the header.
- Phones (below the `sm` breakpoint):
  - The right panel becomes a bottom sheet (`h-[62dvh]`, rounded top).
  - The station search and line bar are hidden while the panel is open.
  - The layout leaves room for the notch and home bar (safe-area insets).
- Motion: everything is time-based, nothing is tied to scroll position.
  - `.fx-rise` (plus the `.fx-d2` and `.fx-d3` delays) fades things in on load.
  - `.fx-live` makes the red title dot pulse.
  - `useCountUp()` animates the "riders late" and "lost time cost" numbers.
  - All of it is off when the device asks for reduced motion. The CSS is at the bottom of `src/index.css`.

## Hosting and DNS
- Vercel account `baconasassin1220-3957`, team **CL**, project `web`. The CLI is already logged in on this Mac.
- **Deploy:** run `npx vercel --prod` in this folder.
- `vercel.json` proxies `/api/mta-alerts` to the MTA camsys subway-alerts feed and caches `/data/*` for one hour.
- Name.com DNS for nycsubway.app:
  - `A @ 216.198.79.1`
  - `CNAME www fe987f5130f123d7.vercel-dns-017.com`
- Vercel sets `www` to 308-redirect to the plain `nycsubway.app`.
- The `*.vercel.app` addresses are behind Vercel's login (deployment protection). Only nycsubway.app is public.

## Rules for changes
- Copy: no made-up stats or testimonials, and never "guaranteed" or "instant". The 10 fixes are proposals, not MTA plans.
- Keep effects calm on phones: play once on load, never move things on scroll.
- Before deploying: run `npm run build` and confirm zero errors, then check the page at 375px and at desktop width.

## Open ideas (not done)
- `subwayLines.geojson` is 9.3 MB (about 3.2 MB compressed). Simplifying its geometry (for example with mapshaper at ~10%) would make the map lines appear sooner on phones without changing the data's meaning.
- Turn on 2FA for the Vercel account.
- Optionally rename the Vercel project from `web` to `nycsubway`.
