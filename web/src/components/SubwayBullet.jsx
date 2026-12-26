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

export default function SubwayBullet({ line, size = 'md', active = false, onClick, title }) {
  const bg = LINE_COLORS[line] || '#64748B'
  const isYellow = ['N', 'Q', 'R', 'W'].includes(line)
  const label = line.startsWith('S ') ? 'S' : line === 'JZ' ? 'J/Z' : line
  const sizeCls =
    size === 'sm' ? 'w-5 h-5 text-[0.625rem]' :
    size === 'lg' ? 'w-8 h-8 text-sm' :
    size === 'touch' ? "relative w-9 h-9 text-sm before:absolute before:-inset-1 before:content-['']" :
    size === 'deck' ? 'w-[2.125rem] h-[2.125rem] text-[0.9375rem]' :
    'w-6 h-6 text-xs'

  // Without its own action a bullet is a label, often inside a row that is already a button
  const Tag = onClick ? 'button' : 'span'
  return (
    <Tag
      type={onClick ? 'button' : undefined}
      onClick={onClick}
      title={title || `Line ${line}`}
      style={{ backgroundColor: bg }}
      className={`nn-line ${size === 'deck' || size === 'touch' ? 'is-key' : ''} ${active ? 'is-on' : ''} inline-flex items-center justify-center rounded-full font-bold shrink-0 ${sizeCls} ${
        isYellow ? 'text-[#17191a]' : 'text-white'
      } ${onClick ? 'cursor-pointer' : 'cursor-default'}`}
    >
      {label}
    </Tag>
  )
}
