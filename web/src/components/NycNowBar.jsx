// NYC Now shared top bar. Source of truth: nycnow/shared/NycNowBar.tsx.
// This is a hand-kept JSX copy: shared/sync.sh does not update it.
// The light/dark script is inline in index.html (source: nycnow/shared/mode.js),
// and so is the visitor stats loader (source: STATS_SCRIPT in nycnow/shared/NycNowBar.tsx).

const HUB = "https://nycnow.app";
// The NYC Now mark, inlined so the bar never waits on another host.
const MARK =
  "data:image/webp;base64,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";

export const NYCNOW_TOOLS = [
  { group: "Transit", slug: "bikes", name: "Bike Finder" },
  { group: "Every day", slug: "weather", name: "What to Wear" },
  { group: "Every day", slug: "today", name: "Today in NYC" },
  { group: "Every day", slug: "trash", name: "Trash Day" },
  { group: "Every day", slug: "eat", name: "Where to Eat" },
  { group: "Every day", slug: "cheapeats", name: "Cheap Eats" },
  { group: "Housing", slug: "rent", name: "RentCheck" },
  { group: "Housing", slug: "fairrent", name: "Fair Rent" },
  { group: "Housing", slug: "landlord", name: "Landlord lookup" },
  { group: "Housing", slug: "farecheck", name: "FareCheck" },
  { group: "Housing", slug: "heat", name: "Heat Check" },
  { group: "Driving", slug: "towed", name: "Towed or stolen" },
  { group: "Driving", slug: "ticketfight", name: "TicketFight" },
  { group: "Driving", slug: "park", name: "ParkWatch" },
  { group: "Transit", slug: "subway", name: "Subway delays" },
  { group: "Transit", slug: "airport", name: "Airports" },
  { group: "Transit", slug: "taxi", name: "Taxi Tracker" },
  { group: "Transit", slug: "crowd", name: "Crowds" },
  { group: "Transit", slug: "night", name: "Late Night" },
  { group: "Neighborhood", slug: "blockwatch", name: "Check My Block" },
  { group: "Neighborhood", slug: "food", name: "FoodSafe" },
  { group: "Neighborhood", slug: "pitstop", name: "PitStop" },
  { group: "Entertainment", slug: "livemusic", name: "Live Music" },
  { group: "Entertainment", slug: "happyhour", name: "Happy Hour" },
  { group: "Entertainment", slug: "freeevents", name: "Free Events" },
  { group: "Entertainment", slug: "busy", name: "How Busy" },
  { group: "Entertainment", slug: "museums", name: "Free Museums" },
  { group: "Entertainment", slug: "markets", name: "Markets" },
  { group: "Entertainment", slug: "courts", name: "Open Courts" },
];

export default function NycNowBar({ current }) {
  const tool = NYCNOW_TOOLS.find((t) => t.slug === current);
  return (
    <nav
      aria-label="NYC Now tools"
      className="relative z-[1500] w-full border-b border-[var(--nn-border)] bg-[var(--nn-bg)] text-[var(--nn-ink)]"
    >
      <div className="flex h-12 w-full items-center justify-between gap-3 px-4 sm:px-6">
        <div className="flex min-w-0 items-center gap-2.5">
          <a
            href={`${HUB}/?ref=${current}`}
            className="inline-flex h-11 shrink-0 items-center gap-2.5 text-[1.0625rem] font-semibold tracking-[-0.02em]"
            style={{ fontFamily: '"Libre Franklin", system-ui, sans-serif' }}
          >
            <img src={MARK} width={28} height={28} alt="" className="rounded-[23%]" />
            NYC Now
          </a>
          {tool && (
            <span className="flex min-w-0 items-center gap-2.5 text-[0.9375rem] font-medium text-[var(--nn-muted)]">
              <span aria-hidden="true">/</span>
              <span className="truncate">{tool.name}</span>
            </span>
          )}
        </div>
        <div className="flex shrink-0 items-center gap-2 sm:gap-4">
          <button
            type="button"
            data-mode-toggle
            aria-pressed={document.documentElement.dataset.mode === "dark"}
            aria-label="Dark mode"
            title="Light or dark"
            className="grid h-11 w-11 cursor-pointer place-items-center rounded-full"
          >
            <svg aria-hidden="true" width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="1.7"><circle cx="9" cy="9" r="6.6" /><path d="M9 2.4a6.6 6.6 0 0 1 0 13.2Z" fill="currentColor" /></svg>
          </button>
        <details className="group relative shrink-0">
          <summary className="flex h-11 cursor-pointer list-none items-center gap-2 text-[0.9375rem] font-semibold [&::-webkit-details-marker]:hidden">
            <span className="sm:hidden">Tools</span>
            <span className="hidden sm:inline">All tools</span>
            <svg aria-hidden="true" width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="transition-transform group-open:rotate-180">
              <path d="M2 4.2 6 8l4-3.8" />
            </svg>
          </summary>
          <div className="nn-pad absolute right-0 top-full mt-1 max-h-[calc(100dvh-5rem)] w-[min(33rem,calc(100vw-2rem))] overflow-auto p-3">
            <ul className="nn-pad-grid">
              {NYCNOW_TOOLS.map((t) => (
                <li key={t.slug} className="contents">
                  <a href={`${HUB}/${t.slug}`} aria-current={t.slug === current ? "page" : undefined}>
                    {/* Lazy, and inside a closed menu, so nothing loads until it opens */}
                    <img src={`${HUB}/assets/caps/${t.slug}-s.webp?v=1`} width={240} height={240} alt="" loading="lazy" decoding="async" />
                    {t.name}
                  </a>
                </li>
              ))}
            </ul>
            <div className="mt-2 flex flex-wrap gap-x-6 border-t border-white/15 px-2 pt-1 text-[0.875rem] font-medium">
              <a href={`${HUB}/privacy`} className="flex min-h-11 items-center underline-offset-4 hover:underline">
                Privacy
              </a>
              <a
                href={`mailto:info@drevic.com?subject=${encodeURIComponent(`NYC Now: problem with ${tool?.name ?? "a tool"}`)}`}
                className="flex min-h-11 items-center underline-offset-4 hover:underline"
              >
                Report a problem
              </a>
            </div>
          </div>
        </details>
        </div>
      </div>
    </nav>
  );
}
