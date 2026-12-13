import React from 'react'

export default function Sparkline({ data, valueKey = 'delays', color = 'var(--nn-accent)', height = 64 }) {
  if (!data || data.length === 0) return null
  const vals = data.map((d) => d[valueKey] ?? 0)
  const min = Math.min(...vals)
  const max = Math.max(...vals)
  const range = max - min || 1
  const w = 300
  const h = height
  const pad = 4

  const pts = vals.map((v, i) => {
    const x = (i / Math.max(1, vals.length - 1)) * (w - pad * 2) + pad
    const y = h - pad - ((v - min) / range) * (h - pad * 2)
    return `${x.toFixed(1)},${y.toFixed(1)}`
  })

  const areaPts = `${pad},${h - pad} ${pts.join(' ')} ${w - pad},${h - pad}`

  return (
    <div className="w-full">
      <svg viewBox={`0 0 ${w} ${h}`} className="w-full overflow-visible">
        <defs>
          <linearGradient id={`grad-${valueKey}-${color.replace(/\W/g, '')}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={color} stopOpacity="0.35" />
            <stop offset="100%" stopColor={color} stopOpacity="0.0" />
          </linearGradient>
        </defs>
        <polygon
          points={areaPts}
          fill={`url(#grad-${valueKey}-${color.replace(/\W/g, '')})`}
        />
        <polyline
          fill="none"
          stroke={color}
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          points={pts.join(' ')}
        />
      </svg>
      <div className="flex justify-between text-[0.625rem] text-slate-400 mt-0.5">
        <span>{data[0]?.month}</span>
        <span>Peak: {max.toLocaleString()}</span>
        <span>{data[data.length - 1]?.month}</span>
      </div>
    </div>
  )
}
