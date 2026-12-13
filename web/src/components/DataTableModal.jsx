import React, { useState } from 'react'
import { X, Download, ArrowUpDown } from 'lucide-react'
import SubwayBullet from './SubwayBullet'

export default function DataTableModal({ lines, onClose, onSelectLine }) {
  const [sortKey, setSortKey] = useState('ttm_delays')
  const [sortAsc, setSortAsc] = useState(false)

  const handleSort = (key) => {
    if (sortKey === key) setSortAsc(!sortAsc)
    else {
      setSortKey(key)
      setSortAsc(key === 'otp_pct' || key === 'wait_assessment_pct')
    }
  }

  const sorted = [...lines].sort((a, b) => {
    const va = a[sortKey] ?? 0
    const vb = b[sortKey] ?? 0
    return sortAsc ? va - vb : vb - va
  })

  const cols = [
    { key: 'ttm_delays', label: 'TTM Delays' },
    { key: 'otp_pct', label: 'Terminal OTP' },
    { key: 'wait_assessment_pct', label: 'Wait Assess.' },
    { key: 'infra_delays', label: 'Infra & Equip' },
    { key: 'planned_row_delays', label: 'Track Downtime (ROW)' },
    { key: 'ttm_major_incidents', label: 'Major Incidents' },
    { key: 'police_medical_delays', label: 'Police/Med' },
  ]

  return (
    <div className="fixed inset-0 z-[2000] bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-slate-900 border border-slate-700/80 rounded-2xl shadow-2xl w-full max-w-6xl max-h-[88vh] flex flex-col overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-800">
          <div>
            <h2 className="text-lg font-bold text-zinc-100">NYC Subway Full Line Performance Breakdown</h2>
            <p className="text-xs text-slate-400">Trailing 12 Months (Nov 2025 – Oct 2026) • Official MTA Open Data</p>
          </div>
          <div className="flex items-center gap-3">
            <a
              href={`${import.meta.env.BASE_URL}NYC_Subway_System_Breakdown_2026.xlsx`}
              download="NYC_Subway_System_Breakdown_2026.xlsx"
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold transition"
            >
              <Download className="w-4 h-4" />
              Download Full Excel (.xlsx)
            </a>
            <button
              onClick={onClose}
              className="p-2 rounded-lg text-slate-400 hover:text-zinc-100 hover:bg-slate-800 transition cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="overflow-auto flex-1">
          <table className="w-full text-left border-collapse text-xs">
            <thead className="sticky top-0 bg-slate-900/95 backdrop-blur border-b border-slate-800 z-10">
              <tr>
                <th className="py-3 px-4 font-semibold text-slate-300">Line</th>
                <th className="py-3 px-3 font-semibold text-slate-300">Division</th>
                {cols.map((c) => (
                  <th
                    key={c.key}
                    onClick={() => handleSort(c.key)}
                    className="py-3 px-3 font-semibold text-slate-300 cursor-pointer hover:text-cyan-400 select-none"
                  >
                    <div className="inline-flex items-center gap-1">
                      {c.label}
                      <ArrowUpDown className="w-3 h-3 opacity-60" />
                    </div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {sorted.map((r) => (
                <tr
                  key={r.line}
                  onClick={() => {
                    onSelectLine(r.line)
                    onClose()
                  }}
                  className="hover:bg-slate-800/60 cursor-pointer transition-colors"
                >
                  <td className="py-2.5 px-4">
                    <div className="flex items-center gap-2.5">
                      <SubwayBullet line={r.line} size="sm" />
                      <span className="font-medium text-slate-100">{r.name}</span>
                    </div>
                  </td>
                  <td className="py-2.5 px-3 text-slate-400">{r.division}</td>
                  <td className="py-2.5 px-3 font-semibold text-rose-300">{r.ttm_delays.toLocaleString()}</td>
                  <td className="py-2.5 px-3">
                    <span
                      className={`px-2 py-0.5 rounded font-semibold ${
                        r.otp_pct < 0.75
                          ? 'bg-rose-500/20 text-rose-300'
                          : r.otp_pct < 0.82
                          ? 'bg-amber-500/20 text-amber-300'
                          : 'bg-emerald-500/20 text-emerald-300'
                      }`}
                    >
                      {(r.otp_pct * 100).toFixed(1)}%
                    </span>
                  </td>
                  <td className="py-2.5 px-3 text-slate-300">{(r.wait_assessment_pct * 100).toFixed(1)}%</td>
                  <td className="py-2.5 px-3 text-slate-200">{r.infra_delays.toLocaleString()}</td>
                  <td className="py-2.5 px-3 text-amber-300">{r.planned_row_delays.toLocaleString()}</td>
                  <td className="py-2.5 px-3 text-slate-200">{r.ttm_major_incidents}</td>
                  <td className="py-2.5 px-3 text-slate-400">{r.police_medical_delays.toLocaleString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
