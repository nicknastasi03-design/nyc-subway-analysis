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
          <a href={`${HUB}/?ref=${current}`} className="nn-home">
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
                        <img src={`${HUB}/assets/caps/${t.slug}-free-s.webp?v=2`} width={240} height={240} alt="" loading="lazy" decoding="async" />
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
