// NYC Now shared top bar. Source of truth: nycnow/shared/NycNowBar.tsx.
// Copied into each app by nycnow/shared/sync.sh. Edit here, then run the sync.
// No client JS: the tool menu is a native <details> element.

const HUB = "https://nycnow.app";

export const NYCNOW_TOOLS = [
  { group: "Housing", slug: "rent", name: "RentCheck" },
  { group: "Housing", slug: "landlord", name: "Landlord lookup" },
  { group: "Housing", slug: "farecheck", name: "FareCheck" },
  { group: "Driving", slug: "towed", name: "Towed or stolen" },
  { group: "Driving", slug: "ticketfight", name: "TicketFight" },
  { group: "Driving", slug: "park", name: "ParkWatch" },
  { group: "Transit", slug: "subway", name: "Subway delays" },
  { group: "Transit", slug: "airport", name: "Airports" },
  { group: "Transit", slug: "crowd", name: "Crowds" },
  { group: "Transit", slug: "night", name: "Late Night" },
  { group: "Neighborhood", slug: "blockwatch", name: "Check My Block" },
  { group: "Neighborhood", slug: "food", name: "FoodSafe" },
  { group: "Neighborhood", slug: "pitstop", name: "PitStop" },
];

export default function NycNowBar({ current }) {
  return (
    <nav
      aria-label="NYC Now tools"
      className="relative z-[60] flex h-9 w-full items-center justify-between gap-3 bg-[#17191a] px-3 text-[13px] leading-none text-[#ececea] sm:px-5"
      style={{ fontFamily: "system-ui, -apple-system, 'Segoe UI', sans-serif" }}
    >
      <a
        href={`${HUB}/?ref=${current}`}
        className="inline-flex items-center gap-1.5 rounded px-1 py-1 font-semibold tracking-tight text-white hover:text-[#45dca8] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#45dca8]"
      >
        <span aria-hidden="true">←</span>
        <img src={`${HUB}/assets/mark-96.webp`} width={18} height={18} alt="" className="rounded-[5px]" />
        NYC Now
      </a>
      <details className="group relative">
        <summary className="flex cursor-pointer list-none items-center gap-1 rounded px-2 py-1 text-[#ececea] hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#45dca8] [&::-webkit-details-marker]:hidden">
          All tools
          <span aria-hidden="true" className="transition-transform group-open:rotate-180">▾</span>
        </summary>
        <ul className="absolute right-0 top-full mt-1 max-h-[70vh] w-56 overflow-auto rounded-lg border border-white/10 bg-[#17191a] p-1 shadow-xl">
          {NYCNOW_TOOLS.map((t) => (
            <li key={t.slug}>
              <a
                href={`${HUB}/${t.slug}`}
                aria-current={t.slug === current ? "page" : undefined}
                className={`flex items-center justify-between rounded px-3 py-2 hover:bg-white/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#45dca8] ${
                  t.slug === current ? "text-[#45dca8]" : "text-[#ececea]"
                }`}
              >
                {t.name}
                <span className="text-[11px] text-white/45">{t.group}</span>
              </a>
            </li>
          ))}
        </ul>
      </details>
    </nav>
  );
}
