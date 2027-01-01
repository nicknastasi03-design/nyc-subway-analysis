import React, { useEffect } from 'react'
import { X } from 'lucide-react'

export default function AboutModal({ onClose }) {
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  return (
    <div
      className="fixed inset-0 z-[2000] flex items-end sm:items-center justify-center bg-[#17191a]/45 p-0 sm:p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="About NYC Subway"
    >
      <div
        className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-t-2xl sm:rounded-2xl border border-zinc-800 bg-[var(--nn-surface)] p-5 text-sm text-zinc-300 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-3 flex items-start justify-between gap-3">
          <img src={`${import.meta.env.BASE_URL}caps/subway-free.webp?v=3`} width="1200" height="1118" alt="" className="-my-3 -ml-2 h-24 w-24 shrink-0" />
          <h2 className="mr-auto self-center text-xl font-bold text-zinc-100">About nycsubway.app</h2>
          <button onClick={onClose} aria-label="Close" className="text-zinc-400 hover:text-zinc-100">
            <X className="h-5 w-5" />
          </button>
        </div>
        <h3 className="mt-2 text-xs font-semibold text-zinc-500">Data sources</h3>
        <p className="mt-1 leading-relaxed">
          Delay, on-time, wait-assessment and major-incident figures come from the MTA's open datasets on{' '}
          <a className="text-cyan-400 underline" href="https://data.ny.gov" target="_blank" rel="noreferrer">data.ny.gov</a>{' '}
          (Jan 2024 to Nov 2026; headline figures use Dec 2025 to Nov 2026). Line geometries and station data are
          from the MTA. Live alerts come from the MTA's real-time subway alerts feed.
        </p>
        <h3 className="mt-4 text-xs font-semibold text-zinc-500">Methodology</h3>
        <ul className="mt-1 list-disc space-y-1 pl-5 leading-relaxed">
          <li>We assume about 450 riders aboard each delayed train.</li>
          <li>Each delayed trip is valued at about $7 (roughly 12 minutes at about $35/hour).</li>
          <li>The fix simulator and commute calculator are estimates built on these assumptions, not MTA figures.</li>
          <li>The engineering fixes are proposals for discussion, not MTA plans.</li>
        </ul>
        <p className="mt-4 text-xs text-zinc-500">
          Independent project. Not affiliated with or endorsed by the MTA. Download the{' '}
          <a className="text-cyan-400 underline" href={`${import.meta.env.BASE_URL}NYC_Subway_System_Breakdown_2026.xlsx`} download>full Excel workbook</a> (data through Oct 2026).
        </p>
      </div>
    </div>
  )
}
