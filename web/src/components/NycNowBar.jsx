// NYC Now shared top bar. Source of truth: nycnow/shared/NycNowBar.tsx.
// This is a hand-kept JSX copy: shared/sync.sh does not update it.
// The light/dark script is inline in index.html (source: nycnow/shared/mode.js),
// and so is the visitor stats loader (source: STATS_SCRIPT in nycnow/shared/NycNowBar.tsx).

const HUB = "https://nycnow.app";
// The NYC Now mark, inlined so the bar never waits on another host.
const MARK =
  "data:image/webp;base64,UklGRn4EAABXRUJQVlA4IHIEAABwGQCdASpgAGAAPk0cjUQioaGYCq9UKATEsoBortLW5jeVd5laXa51vt6fXG96NOll6Z9FH/jbxWUOAQYyPsEufMBvIhbdijX4qakeGcZ+xRxYT0zuDgm8LcmIIUnkWDQofIRxIUtA0fpXwFROSll5n5u24a7YXtCuo6VY65abzIulSrphYRNIFK356iY8wHk3bR7PwACLaf9Pl6aKYjBqR6Cy9pO4JtzB3GVJyPFvN371Ky9Vn5ekhvRfJ/uTnzXSXZAIkrXU0grKpjWxEsPbYUefgAD+/3x/fC9Mvk9VDLe3s00gGRKQ8a2fm93eXgxIltBrWZ6K5h+0vh9m0VuuTckkZvuulFBPb/exS+MlBGuHR/+j//qP4BOK8Pwx8eVb95A8WZv/CpfwTnPWVWhr39+NLSBKyHsJ2wBJUb7P4Im7+gsRTjRWBMZnGBOeJH2p4fjOjHiMI9DMDKvkEMcWqx/BKVOFtkVYcBdpCQo8EkBeIp/FzxfkPTJcQj2YPQRDUjFyFdp2q3QMpj4VxUzdMseK0i8Sw0RGAaEEE2lOSEiuAmPlnMPTJx03RLc2MVK4AuKpYuDO9x7/0KP9GGtHE//A1WcvHdzsDzxoORl93HjRbNwjv3qNKvtvnZiBfqnwBSlFSU6qNkWNoA2ee3UhdsRBKktXiL68FSp2G2lvjRzw33BeKIuHMGsdcfzxWT2c1/osbT1nWgdcj90/BhgenN/uvqx0h019aC2zZFnPKZGMBvnqQGTCeZvexHrh4fZ77Vj6P1ak2te1PALc+UKo20w1aGLasBadH1LJMf/SOX4jS6J2satP/bAaiaff6XNs/TWjMOuhKlrUD6XA9JRhrYjRFJYK6vqVax+sC+/rC/B2Drr5ZH3/xKDFXl/62wYi9t3XfY+9sVV9ah06bcSpY/No1Pbvk15ylbGS86PtIli9ifufv32uQaA0X34Sj2cClK+IIE5DeOFGjExqX2QaNlE2oh4bjISREaHL5FmMSGUFg0yixOsXxlyg2L0ub+vWgdaI+f/m5L1/6/6no1KQo6PZND7HM8MTTgKztdVFBs7d0RkP4IKlMSVi7vj4+02Sxll0Z54pRcy5BahKRLFvmZ46yvwqVcHg3tDqzb0Wn32Eh2AQve8f46xf/oqyoRP2ZGNqNUbmngXZUp//QRC/SvHT7abYYhTmwxkH3NinOp9mlXBkNa7dAclDG7TyTErtSMea1INagXOOxDiGHWkCjszBjra9UEmruqSgWfzrNPjYxGwTb0+cW5pxiAAa/MvUlGAj2a0ERte2D+E5wX6R5CNBTZ2baxftiIGujcP3G7fcK+C/QFqK1vN3koWxiqlGlWqt7EZ/mq9KA9IMljbl+MCqG3vv8TFN00lerB7/hoXPjNowX8cOMLVwv8IbdaB/sRQ2HI2MF1tCWMIjtcmZMKNrYe1sKg4MB2cYcZfsuwO8wxezS+bSt0s5EbFt2fAl4A4wqmBQ+UPtr4zQJSPiYyHVxnhx9sOLv/yWIMAEAAAA";

export const NYCNOW_TOOLS = [
  { group: "Housing", slug: "rent", name: "RentCheck" },
  { group: "Housing", slug: "fairrent", name: "Fair Rent" },
  { group: "Housing", slug: "landlord", name: "Landlord lookup" },
  { group: "Housing", slug: "farecheck", name: "FareCheck" },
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
];

export default function NycNowBar({ current }) {
  const tool = NYCNOW_TOOLS.find((t) => t.slug === current);
  const groups = [...new Set(NYCNOW_TOOLS.map((t) => t.group))];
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
            style={{ fontFamily: "Outfit, system-ui, sans-serif" }}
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
          <div className="absolute right-0 top-full mt-1 grid max-h-[calc(100dvh-5rem)] w-[min(27rem,calc(100vw-2rem))] grid-cols-2 gap-x-6 gap-y-4 overflow-auto rounded-2xl border border-[var(--nn-border)] bg-[var(--nn-surface)] p-5 shadow-[0_18px_40px_-18px_rgba(23,25,26,.45)]">
            {groups.map((g) => (
              <div key={g}>
                <p className="text-[0.8125rem] font-semibold text-[var(--nn-muted)]">{g}</p>
                <ul className="mt-1">
                  {NYCNOW_TOOLS.filter((t) => t.group === g).map((t) => (
                    <li key={t.slug}>
                      <a
                        href={`${HUB}/${t.slug}`}
                        aria-current={t.slug === current ? "page" : undefined}
                        className="flex min-h-11 items-center gap-2 text-[0.9375rem] font-medium underline-offset-4 hover:underline sm:min-h-9"
                      >
                        {t.name}
                        {t.slug === current && <span aria-hidden="true" className="h-2 w-2 rounded-full bg-[#23a77c]" />}
                      </a>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
            <div className="col-span-2 flex flex-wrap gap-x-6 border-t border-[var(--nn-border)] pt-2 text-[0.875rem] font-medium">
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
