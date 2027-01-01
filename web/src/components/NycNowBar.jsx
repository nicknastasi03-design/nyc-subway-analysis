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
  { group: "Every day", slug: "claimcheck", name: "Claim Check" },
  { group: "Housing", slug: "rent", name: "RentCheck" },
  { group: "Housing", slug: "fairrent", name: "Fair Rent" },
  { group: "Housing", slug: "landlord", name: "Landlord lookup" },
  { group: "Housing", slug: "farecheck", name: "FareCheck" },
  { group: "Housing", slug: "heat", name: "Heat Check" },
  { group: "Housing", slug: "repairs", name: "Repair File" },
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

const GROUPS = [
  ["Every day", "everyday"], ["Housing", "housing"], ["Driving", "driving"],
  ["Transit", "transit"], ["Neighborhood", "neighborhood"], ["Entertainment", "going"],
];

export default function NycNowBar({ current }) {
  const tool = NYCNOW_TOOLS.find((t) => t.slug === current);
  return (
    <nav aria-label="NYC Now tools" className="nn-top" data-cat="transit">
      <div className="nn-wrap nn-top-in">
        <div className="nn-brand">
          <a href={`${HUB}/`} className="nn-home">
            <img src={MARK} width={30} height={30} alt="" />
            NYC Now
          </a>
          <a href="https://drevic.com" className="nn-by">by <b>Drevic</b></a>
        </div>
        <button
          type="button"
          data-mode-toggle
          aria-pressed={document.documentElement.dataset.mode === "dark"}
          aria-label="Dark mode"
          title="Light or dark"
          className="nn-mode"
        >
          <svg aria-hidden="true" width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="1.7"><circle cx="9" cy="9" r="6.6" /><path d="M9 2.4a6.6 6.6 0 0 1 0 13.2Z" fill="currentColor" /></svg>
        </button>
        <details className="menu">
          <summary>
            All tools
            <svg aria-hidden="true" width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M2 4.2 6 8l4-3.8" /></svg>
          </summary>
          <div className="nn-pad">
            {GROUPS.map(([group, cat]) => (
              <section key={group} data-cat={cat}>
                <h2>{group}</h2>
                <ul>
                  {NYCNOW_TOOLS.filter((t) => t.group === group).map((t) => (
                    <li key={t.slug}>
                      <a href={`${HUB}/${t.slug}`} aria-current={t.slug === current ? "page" : undefined}>
                        {/* Lazy, and inside a closed menu, so nothing loads until it opens */}
                        <img src={`${HUB}/assets/caps/${t.slug}-free-s.webp?v=4`} width={240} height={240} alt="" loading="lazy" decoding="async" />
                        {t.name}
                      </a>
                    </li>
                  ))}
                </ul>
              </section>
            ))}
            <div className="nn-pad-foot">
              <a href={`${HUB}/privacy`}>Privacy</a>
              <a href={`mailto:info@drevic.com?subject=${encodeURIComponent(`NYC Now: problem with ${tool?.name ?? "a tool"}`)}`}>Report a problem</a>
            </div>
          </div>
        </details>
      </div>
    </nav>
  );
}
