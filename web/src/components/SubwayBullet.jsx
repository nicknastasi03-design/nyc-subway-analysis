import React from 'react'

const LINE_COLORS = {
  '1': '#EE352E', '2': '#EE352E', '3': '#EE352E',
  '4': '#00933C', '5': '#00933C', '6': '#00933C',
  '7': '#B933AD',
  'A': '#0039A6', 'C': '#0039A6', 'E': '#0039A6',
  'B': '#FF6319', 'D': '#FF6319', 'F': '#FF6319', 'M': '#FF6319',
  'G': '#6CBE45',
  'J': '#996633', 'Z': '#996633', 'JZ': '#996633',
  'L': '#A7A9AC',
  'N': '#FCCC0A', 'Q': '#FCCC0A', 'R': '#FCCC0A', 'W': '#FCCC0A',
  'S': '#808183', 'S 42nd': '#808183', 'S Fkln': '#808183', 'S Rock': '#808183',
}

export default function SubwayBullet({ line, size = 'md', active = false, flag = false, onClick, title }) {
  const bg = LINE_COLORS[line] || '#64748B'
  const isYellow = ['N', 'Q', 'R', 'W'].includes(line)
  const label = line.startsWith('S ') ? 'S' : line === 'JZ' ? 'J/Z' : line
  const sizeCls =
    size === 'sm' ? 'nn-b-sm' :
    size === 'xl' ? 'nn-b-xl' :
    size === 'key' ? 'nn-b-key' :
    'nn-b-md'

  // Without its own action a bullet is a label, often inside a row that is already a button
  const Tag = onClick ? 'button' : 'span'
  return (
    <Tag
      type={onClick ? 'button' : undefined}
      onClick={onClick}
      title={title || `Line ${line}`}
      aria-label={onClick ? title || `${label} train` : undefined}
      aria-pressed={size === 'key' ? active : undefined}
      style={{ backgroundColor: bg }}
      className={`nn-line ${active ? 'is-on' : ''} ${sizeCls} ${isYellow ? 'text-black' : 'text-white'} ${onClick ? 'cursor-pointer' : 'cursor-default'}`}
    >
      {label}
      {flag && <i className="nn-flag" aria-hidden="true">!</i>}
    </Tag>
  )
}
