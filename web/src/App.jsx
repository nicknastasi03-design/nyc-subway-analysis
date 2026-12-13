import React, { useMemo, useState, useCallback, useEffect, useRef } from 'react'
import {
  ArrowUpRight,
  Award,
  Bike,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronUp,
  ChevronRight,
  Clock,
  Compass,
  DollarSign,
  Download,
  Info,
  LayoutGrid,
  MapPin,
  PanelRightClose,
  PanelRightOpen,
  RefreshCw,
  Search,
  ShieldAlert,
  Star,
  Table2,
  Train,
  Users,
  Wrench,
} from 'lucide-react'
import AboutModal from './components/AboutModal'
import SubwayMap from './components/SubwayMap'
import SubwayBullet from './components/SubwayBullet'
import Sparkline from './components/Sparkline'
import DataTableModal from './components/DataTableModal'

// Transparent everyday-impact assumptions:
// ~450 riders aboard per delayed train; ~12 min avg delay at ~$35/hr NYC median time value (~$7/rider-trip)
const RIDERS_PER_TRAIN = 450

// Phones + small tablets get the map-first layout with a draggable bottom sheet.
const MOBILE_Q = '(max-width: 767px)'
const isMobileNow = () => typeof window !== 'undefined' && !!window.matchMedia?.(MOBILE_Q).matches
function useIsMobile() {
  const [m, setM] = useState(isMobileNow)
  useEffect(() => {
    const mq = window.matchMedia(MOBILE_Q)
    const on = () => setM(mq.matches)
    mq.addEventListener('change', on)
    return () => mq.removeEventListener('change', on)
  }, [])
  return m
}

function useElementHeight(ref) {
  const [h, setH] = useState(0)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const ro = new ResizeObserver(() => setH(el.offsetHeight))
    ro.observe(el)
    setH(el.offsetHeight)
    return () => ro.disconnect()
  })
  return h
}

const SIBLING_APPS = [
  { href: 'https://airport.nycsubway.app', label: 'Airport', desc: 'Fastest way to JFK / LGA / EWR', dot: 'bg-sky-400' },
  { href: 'https://nycnow.app/night', label: 'Late Night', desc: 'Get home 10 PM to 5 AM: trains + Citi Bike', dot: 'bg-amber-400' },
  { href: 'https://crowd.nycsubway.app', label: 'Crowds', desc: 'Street fairs, parades & closures today', dot: 'bg-amber-400' },
  { href: 'https://pitstop.nycsubway.app', label: 'Pitstop', desc: 'Open bathrooms & LinkNYC Wi-Fi', dot: 'bg-sky-300' },
  { href: 'https://park.checkmyblock.me', label: 'ParkWatch', desc: 'Filming, street closures & parking rules', dot: 'bg-emerald-400' },
  { href: 'https://food.nycsubway.app', label: 'FoodSafe', desc: 'Restaurant health inspections', dot: 'bg-emerald-400' },
  { href: 'https://www.checkmyblock.me', label: 'CheckMyBlock', desc: 'NYC lease & block radar', dot: 'bg-amber-300' },
]
const COST_PER_RIDER_DELAY = 7

function fmtMoney(n) {
  if (n >= 1e9) return `$${(n / 1e9).toFixed(2)}B`
  if (n >= 1e6) return `$${(n / 1e6).toFixed(1)}M`
  if (n >= 1e3) return `$${Math.round(n / 1e3)}K`
  return `$${Math.round(n)}`
}

function fmtCompact(n) {
  if (n >= 1e6) return `${(n / 1e6).toFixed(1)}M`
  if (n >= 1e3) return `${Math.round(n / 1e3)}K`
  return `${Math.round(n)}`
}

const LINE_ALTERNATIVES = {
  '1': ['2', '3', 'A', 'C'],
  '2': ['3', '4', '5'],
  '3': ['2', '4', '5'],
  '4': ['5', '6', '2'],
  '5': ['4', '6', '2'],
  '6': ['4', '5', 'Q'],
  '7': ['E', 'F', 'N'],
  'A': ['C', 'D', '1'],
  'C': ['A', 'E', '1'],
  'E': ['F', 'M', 'C'],
  'B': ['D', 'Q', 'C'],
  'D': ['B', 'F', 'N'],
  'F': ['M', 'E', 'D'],
  'M': ['F', 'E', 'R'],
  'G': ['F', 'A', 'L'],
  'JZ': ['M', 'A', 'C'],
  'L': ['G', 'M', '4'],
  'N': ['Q', 'R', '7'],
  'Q': ['N', 'B', '6'],
  'R': ['N', 'Q', 'M'],
}

function formatAlertEffect(effect, header = '') {
  const e = (effect || '').toUpperCase()
  if (e && e !== 'UNKNOWN' && e !== 'UNKNOWN_EFFECT' && e !== 'OTHER_EFFECT') {
    return e.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())
  }
  const h = header.toLowerCase()
  if (/police|nypd|investigation|unauthorized/.test(h)) return 'Police / NYPD'
  if (/medical|sick/.test(h)) return 'Medical'
  if (/skip|no .* bound|bypass/.test(h)) return 'Skipped Stops'
  if (/mechanical|brake|door/.test(h)) return 'Mechanical'
  if (/signal/.test(h)) return 'Signal Issue'
  if (/switch/.test(h)) return 'Switch Issue'
  if (/local|express|reroute|via the/.test(h)) return 'Service Change'
  if (/delay|slower/.test(h)) return 'Delays'
  return 'Service Alert'
}

function normalizeStationText(s) {
  return (s || '')
    .toLowerCase()
    .replace(/[^a-z0-9 ]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

function getCommuterVerdict(otp, alertCount) {
  if (alertCount > 0 && otp < 0.78) {
    return {
      status: 'Expect Delays — Leave Early',
      tone: 'border-rose-500/40 bg-rose-500/10 text-rose-300',
      advice: `There ${alertCount === 1 ? 'is 1 active alert' : `are ${alertCount} active alerts`} right now, and this line only runs on time ${Math.round(otp * 100)}% of the time. Budget +10–15 min extra.`,
    }
  }
  if (alertCount > 0) {
    return {
      status: 'Active Service Alert',
      tone: 'border-amber-500/40 bg-amber-500/10 text-amber-300',
      advice: `${alertCount} active MTA alert${alertCount > 1 ? 's' : ''} right now. Check the Live tab before heading down to the platform.`,
    }
  }
  if (otp < 0.76) {
    return {
      status: 'Chronically Slow Line',
      tone: 'border-amber-500/40 bg-amber-500/10 text-amber-300',
      advice: `No active alerts right now, but historically ~${Math.round((1 - otp) * 100)}% of trips are delayed. Budget +8 min on tight commutes.`,
    }
  }
  return {
    status: 'Good to Ride',
    tone: 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300',
    advice: `No active alerts right now and solid ${Math.round(otp * 100)}% on-time reliability.`,
  }
}

function getCommuterGrade(otp) {
  if (otp >= 0.90) return { grade: 'A', color: 'bg-emerald-500 text-zinc-950' }
  if (otp >= 0.84) return { grade: 'B', color: 'bg-lime-400 text-zinc-950' }
  if (otp >= 0.78) return { grade: 'C', color: 'bg-amber-400 text-zinc-950' }
  if (otp >= 0.73) return { grade: 'D', color: 'bg-orange-500 text-zinc-950' }
  return { grade: 'F', color: 'bg-rose-500 text-white' }
}

// Time-based count-up (never scroll-scrubbed; skipped for reduced motion).
function useCountUp(target, ms = 900) {
  const [val, setVal] = useState(target)
  const from = useRef(0)
  useEffect(() => {
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) { setVal(target); from.current = target; return }
    const start = performance.now(), a = from.current
    let raf
    const tick = (t) => {
      const k = Math.min(1, (t - start) / ms), e = 1 - Math.pow(1 - k, 3)
      setVal(a + (target - a) * e)
      if (k < 1) raf = requestAnimationFrame(tick); else from.current = target
    }
    raf = requestAnimationFrame(tick)
    return () => { cancelAnimationFrame(raf); from.current = target }
  }, [target, ms])
  return val
}

export default function App({ subwayData, stationsData, parsedGeojson, safetyData }) {
  const [showAbout, setShowAbout] = useState(false)
  const [selectedLine, setSelectedLine] = useState(null)
  const [selectedFix, setSelectedFix] = useState(subwayData.novel_fixes[0])
  const [selectedStation, setSelectedStation] = useState(null)
  const [stationQuery, setStationQuery] = useState('')
  const [resetViewTick, setResetViewTick] = useState(0)
  const [rideDaysPerWeek, setRideDaysPerWeek] = useState(5)
  const [tripStakes, setTripStakes] = useState('work') // 'casual' | 'work' | 'strict'
  const [myCommute, setMyCommute] = useState(() => {
    try {
      const saved = localStorage.getItem('nyc_subway_my_commute')
      return saved ? JSON.parse(saved) : null
    } catch {
      return null
    }
  })
  const [activeTab, setActiveTab] = useState(() => {
    if (typeof window !== 'undefined') {
      const p = new URLSearchParams(window.location.search).get('tab')
      if (p === 'bikes' || window.location.hash === '#bikes') return 'bikes'
    }
    return 'alerts'
  }) // 'alerts' | 'bikes' | 'line' | 'safety' | 'passport' | 'fixes' | 'data'
  const [layersMenuOpen, setLayersMenuOpen] = useState(false)
  const [mapMode, setMapMode] = useState('delays') // 'delays' | 'downtime' | 'otp' | 'safety' | 'official'
  const [showStations, setShowStations] = useState(true)
  const [showFixes, setShowFixes] = useState(true)
  const [showTrains, setShowTrains] = useState(true)
  const [liveTrains, setLiveTrains] = useState([])
  const [trainWarnings, setTrainWarnings] = useState([])
  const [trainsUpdated, setTrainsUpdated] = useState('')
  const isMobile = useIsMobile()
  // Desktop: side panel open by default. Mobile: sheet starts collapsed (peek) so the map is usable.
  const [drawerOpen, setDrawerOpen] = useState(() => !isMobileNow())
  const [sheetFull, setSheetFull] = useState(false)
  const [appsMenuOpen, setAppsMenuOpen] = useState(false)
  const [dragH, setDragH] = useState(null)
  const [vh, setVh] = useState(() => (typeof window !== 'undefined' ? window.innerHeight : 800))
  const sheetRef = useRef(null)
  const sheetHeadRef = useRef(null)
  const mobileTopRef = useRef(null)
  const dragRef = useRef(null)
  const justDraggedRef = useRef(false)
  const [activeFixes, setActiveFixes] = useState({})
  const [showTableModal, setShowTableModal] = useState(false)
  const [dataSort, setDataSort] = useState('ttm_delays')
  const [liveAlerts, setLiveAlerts] = useState(subwayData.live_alerts)
  const [selectedAlert, setSelectedAlert] = useState(null)
  const [safetyQuery, setSafetyQuery] = useState('')
  const [safetySort, setSafetySort] = useState('safest') // 'safest' | 'riskiest'
  const [alertsLoading, setAlertsLoading] = useState(false)
  const [alertsUpdated, setAlertsUpdated] = useState('Live Snapshot')
  const [bikeDocks, setBikeDocks] = useState([])
  const [bikesLoading, setBikesLoading] = useState(false)
  const [bikesUpdated, setBikesUpdated] = useState('')
  const [bikeCenter, setBikeCenter] = useState({ label: 'LIU Brooklyn', lat: 40.6908, lon: -73.9806 })
  const [bikeQuery, setBikeQuery] = useState('')
  const [ebikesOnly, setEbikesOnly] = useState(true)
  const [bikeSort, setBikeSort] = useState('closest') // 'closest' | 'ranked'
  const [selectedBikeDock, setSelectedBikeDock] = useState(null)
  const [bikeHistory, setBikeHistory] = useState(() => {
    try {
      const saved = localStorage.getItem('nyc_citibike_history_v1')
      return saved ? JSON.parse(saved) : {}
    } catch {
      return {}
    }
  })
  const [passportQuery, setPassportQuery] = useState('')
  const [passport, setPassport] = useState(() => {
    try {
      const saved = localStorage.getItem('nyc_subway_passport_v1')
      return saved
        ? JSON.parse(saved)
        : { visitedStations: [], checkedLines: [], exploredBikes: false, exploredSafety: false }
    } catch {
      return { visitedStations: [], checkedLines: [], exploredBikes: false, exploredSafety: false }
    }
  })

  useEffect(() => {
    try {
      localStorage.setItem('nyc_subway_passport_v1', JSON.stringify(passport))
    } catch {
      /* ignore */
    }
  }, [passport])

  useEffect(() => {
    if (activeTab === 'bikes' && !passport.exploredBikes) {
      setPassport((p) => ({ ...p, exploredBikes: true }))
    } else if (activeTab === 'safety' && !passport.exploredSafety) {
      setPassport((p) => ({ ...p, exploredSafety: true }))
    }
  }, [activeTab, passport.exploredBikes, passport.exploredSafety])

  const passportStats = useMemo(() => {
    const xp =
      (passport.visitedStations?.length || 0) * 25 +
      (passport.checkedLines?.length || 0) * 10 +
      (passport.exploredBikes ? 20 : 0) +
      (passport.exploredSafety ? 20 : 0)
    const tiers = [
      { level: 1, title: 'Tourist', min: 0, next: 100 },
      { level: 2, title: 'Straphanger', min: 100, next: 300 },
      { level: 3, title: 'Express Rider', min: 300, next: 650 },
      { level: 4, title: 'Borough Boss', min: 650, next: 1200 },
      { level: 5, title: 'Transit Mayor', min: 1200, next: 1200 },
    ]
    const current = [...tiers].reverse().find((t) => xp >= t.min) || tiers[0]
    const pct =
      current.level === 5
        ? 100
        : Math.min(100, Math.round(((xp - current.min) / (current.next - current.min)) * 100))
    const visitedSet = new Set(passport.visitedStations || [])
    const badges = [
      { id: 'first', label: 'First Stamp', unlocked: visitedSet.size >= 1 },
      { id: 'lines', label: 'Line Scout (3+)', unlocked: (passport.checkedLines?.length || 0) >= 3 },
      { id: 'bikes', label: 'E-Bike Pro', unlocked: !!passport.exploredBikes },
      { id: 'safety', label: 'Safety Spotter', unlocked: !!passport.exploredSafety },
      { id: 'explorer', label: '10 Stations', unlocked: visitedSet.size >= 10 },
      { id: 'legend', label: '25 Stations', unlocked: visitedSet.size >= 25 },
    ]
    return { xp, current, pct, visitedSet, badges }
  }, [passport])

  const toggleStationStamp = useCallback((stationId) => {
    setPassport((prev) => {
      const list = prev.visitedStations || []
      const exists = list.includes(stationId)
      return {
        ...prev,
        visitedStations: exists ? list.filter((id) => id !== stationId) : [...list, stationId],
      }
    })
  }, [])

  const lineStatsMap = useMemo(() => {
    const m = {}
    subwayData.lines.forEach((l) => {
      m[l.line] = l
    })
    return m
  }, [])

  const simulation = useMemo(() => {
    const enabledFixes = subwayData.novel_fixes.filter((f) => activeFixes[f.id])
    let baseDelays = 0
    let simDelays = 0
    let baseSched = 0
    let baseOnTime = 0
    let simOnTime = 0
    let totalRow = 0
    let totalMaj = 0
    const perLineSim = {}

    subwayData.lines.forEach((l) => {
      baseDelays += l.ttm_delays
      baseSched += l.sched_trips
      baseOnTime += l.on_time_trips
      totalRow += l.planned_row_delays
      totalMaj += l.ttm_major_incidents

      let remainingFactor = 1.0
      enabledFixes.forEach((fx) => {
        if (fx.affected_lines.includes(l.line)) {
          remainingFactor *= 1 - fx.est_delay_reduction_pct
        }
      })

      const newDelays = Math.round(l.ttm_delays * remainingFactor)
      // Realistic diminishing-returns OTP: late-trip rate drops proportionally to remainingFactor
      const newOtp = 1.0 - (1.0 - l.otp_pct) * remainingFactor
      simDelays += newDelays
      simOnTime += l.sched_trips * newOtp

      perLineSim[l.line] = {
        simDelays,
        delaysSaved: l.ttm_delays - newDelays,
        simOtp: newOtp,
      }
    })

    const baseOtp = baseSched ? baseOnTime / baseSched : 0
    const simOtp = baseSched ? simOnTime / baseSched : 0
    const dailyDelayedTrains = simDelays / 365
    const dailyRidersLate = dailyDelayedTrains * RIDERS_PER_TRAIN
    const dailyCost = dailyRidersLate * COST_PER_RIDER_DELAY
    const annualMoneySaved = ((baseDelays - simDelays) * RIDERS_PER_TRAIN) * COST_PER_RIDER_DELAY

    return {
      enabledCount: enabledFixes.length,
      baseDelays,
      simDelays,
      delaysSaved: baseDelays - simDelays,
      baseOtp,
      simOtp,
      totalRow,
      totalMaj,
      dailyDelayedTrains,
      dailyRidersLate,
      dailyCost,
      annualMoneySaved,
      perLineSim,
    }
  }, [activeFixes])

  const handleSelectLine = useCallback((line) => {
    setSelectedLine(line)
    if (line) {
      setActiveTab('line')
      setDrawerOpen(true)
      setPassport((prev) => {
        const list = prev.checkedLines || []
        return list.includes(line) ? prev : { ...prev, checkedLines: [...list, line] }
      })
    }
  }, [])

  const handleSelectFix = useCallback((fx) => {
    setSelectedFix(fx)
    setActiveTab('fixes')
    setDrawerOpen(true)
  }, [])

  const toggleFix = (id) => {
    setActiveFixes((prev) => ({ ...prev, [id]: !prev[id] }))
  }

  const toggleAllFixes = () => {
    const allOn = subwayData.novel_fixes.every((f) => activeFixes[f.id])
    if (allOn) {
      setActiveFixes({})
    } else {
      const next = {}
      subwayData.novel_fixes.forEach((f) => {
        next[f.id] = true
      })
      setActiveFixes(next)
    }
  }

  const refreshLiveAlerts = async () => {
    setAlertsLoading(true)
    try {
      const res = await fetch(`${import.meta.env.BASE_URL}api/mta-alerts`)
      if (!res.ok) throw new Error('Feed error')
      const data = await res.json()
      const parsed = (data.entity || [])
        .map((ent) => {
          const alert = ent.alert || {}
          const tr = (alert.header_text?.translation || []).find((t) =>
            t.language?.startsWith('en')
          )
          const routes = Array.from(
            new Set((alert.informed_entity || []).map((i) => i.route_id).filter(Boolean))
          )
          return {
            id: ent.id,
            routes,
            effect: alert.effect || 'ALERT',
            cause: alert.cause || '',
            header: (tr?.text || '').slice(0, 280),
          }
        })
        .filter((a) => a.header || a.routes.length)
        .slice(0, 60)
      setLiveAlerts(parsed)
      setAlertsUpdated(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }))
    } catch {
      setAlertsUpdated('Cached')
    } finally {
      setAlertsLoading(false)
    }
  }

  const activeLineObj = selectedLine ? lineStatsMap[selectedLine] : subwayData.lines[0]
  const activeLineSim = activeLineObj ? simulation.perLineSim[activeLineObj.line] : null
  const activeLineMonthly = activeLineObj ? subwayData.line_monthly[activeLineObj.line] : []

  const activeLineDailyTrains = activeLineObj ? (activeLineSim ? activeLineSim.simDelays : activeLineObj.ttm_delays) / 365 : 0
  const activeLineDailyRiders = Math.round(activeLineDailyTrains * RIDERS_PER_TRAIN)
  const activeLineDailyCost = activeLineDailyRiders * COST_PER_RIDER_DELAY

  // Personal Commute Tax & Leave-Early Calculator
  const commuteCalc = useMemo(() => {
    if (!activeLineObj) return null
    const otp = activeLineSim ? activeLineSim.simOtp : activeLineObj.otp_pct
    const delayProb = Math.max(0.02, 1 - otp)
    const stakesMult = tripStakes === 'strict' ? 1.6 : tripStakes === 'work' ? 1.15 : 0.7
    // Expected delay minutes per delayed trip (~12 min avg, scaled up for lower OTP lines)
    const avgDelayMin = 10 + delayProb * 14
    const leaveEarlyMin = Math.max(2, Math.round(delayProb * avgDelayMin * 3.2 * stakesMult))
    // Annual round-trip commutes: rideDaysPerWeek * 50 weeks * 2 trips/day
    const annualTrips = rideDaysPerWeek * 50 * 2
    const annualHoursLost = (annualTrips * delayProb * avgDelayMin) / 60
    const baseOtp = activeLineObj.otp_pct
    const baseHoursLost = (annualTrips * Math.max(0.02, 1 - baseOtp) * (10 + (1 - baseOtp) * 14)) / 60
    const hoursSavedWithFixes = Math.max(0, baseHoursLost - annualHoursLost)
    return {
      delayProb,
      leaveEarlyMin,
      annualHoursLost,
      hoursSavedWithFixes,
    }
  }, [activeLineObj, activeLineSim, rideDaysPerWeek, tripStakes])

  const sortedDataLines = useMemo(() => {
    return [...subwayData.lines].sort((a, b) => {
      if (dataSort === 'otp_pct') return a.otp_pct - b.otp_pct
      return (b[dataSort] ?? 0) - (a[dataSort] ?? 0)
    })
  }, [dataSort])

  const filteredStations = useMemo(() => {
    const q = stationQuery.trim().toLowerCase()
    if (q.length < 2) return []
    return stationsData
      .filter((s) => s.name.toLowerCase().includes(q))
      .slice(0, 7)
  }, [stationQuery])

  const stepFixTour = (dir) => {
    const idx = subwayData.novel_fixes.findIndex((f) => f.id === selectedFix?.id)
    const nextIdx = (idx + dir + subwayData.novel_fixes.length) % subwayData.novel_fixes.length
    setSelectedFix(subwayData.novel_fixes[nextIdx])
    setActiveTab('fixes')
  }

  const saveMyCommute = (line, station) => {
    const payload = { line, station: station || null }
    setMyCommute(payload)
    try {
      localStorage.setItem('nyc_subway_my_commute', JSON.stringify(payload))
    } catch {
      // ignore storage quota errors
    }
  }

  const loadMyCommute = () => {
    if (!myCommute) return
    if (myCommute.station) setSelectedStation(myCommute.station)
    if (myCommute.line) handleSelectLine(myCommute.line)
  }

  const filteredAlerts = selectedLine
    ? liveAlerts.filter(
        (a) =>
          a.routes.includes(selectedLine) ||
          (selectedLine === 'JZ' && (a.routes.includes('J') || a.routes.includes('Z')))
      )
    : liveAlerts

  // Poll live GTFS-RT train positions every 30s
  useEffect(() => {
    let active = true
    const loadTrains = async () => {
      try {
        const res = await fetch(`${import.meta.env.BASE_URL}api/live-trains`)
        if (!res.ok) return
        const d = await res.json()
        if (active && Array.isArray(d.trains)) {
          setLiveTrains(d.trains)
          setTrainWarnings(d.warnings || [])
          setTrainsUpdated(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }))
        }
      } catch {
        // ignore transient network errors
      }
    }
    loadTrains()
    const timer = setInterval(loadTrains, 30000)
    return () => {
      active = false
      clearInterval(timer)
    }
  }, [])

  // Match live alerts to station coordinates for map pins (normalizing punctuation like 4 Av-9 St)
  const liveAlertPins = useMemo(() => {
    const pins = []
    const seen = new Set()
    const policeRe = /police|nypd|unauthorized|trackbed|medical|person struck|investigation/i
    liveAlerts.forEach((a, idx) => {
      const alertId = a.id || `alert-${idx}`
      const isPolice = policeRe.test(a.header) || /POLICE|MEDICAL/i.test(a.cause || '')
      const headerNorm = ` ${normalizeStationText(a.header)} `
      const matchedStations = stationsData.filter((st) => {
        if (!st.name || st.name.length < 4) return false
        const stNorm = normalizeStationText(st.name)
        if (stNorm.length < 4) return false
        const routeMatch =
          !a.routes.length ||
          a.routes.some((r) => st.routes.includes(r) || (r === 'S' && st.routes.some((sr) => sr.startsWith('S'))))
        return routeMatch && headerNorm.includes(` ${stNorm} `)
      })
      for (const matched of matchedStations.slice(0, 3)) {
        const key = `${alertId}:${matched.id}`
        if (!seen.has(key)) {
          seen.add(key)
          pins.push({
            alertId,
            stationId: matched.id,
            lat: matched.lat,
            lon: matched.lon,
            stationName: matched.name,
            routes: a.routes,
            header: a.header,
            effect: formatAlertEffect(a.effect, a.header),
            isPolice,
          })
        }
      }
    })
    return pins.slice(0, 50)
  }, [liveAlerts, stationsData])

  // Compute deterministic 0.0-10.0 Station Safety & Reliability Score
  const loadCitiBike = useCallback(async () => {
    setBikesLoading(true)
    try {
      let list = []
      const res = await fetch(`${import.meta.env.BASE_URL}api/citibike`)
      if (res.ok) {
        const d = await res.json()
        if (Array.isArray(d.stations)) list = d.stations
      }
      if (!list.length) {
        const [infoRes, statusRes] = await Promise.all([
          fetch('https://gbfs.citibikenyc.com/gbfs/en/station_information.json'),
          fetch('https://gbfs.citibikenyc.com/gbfs/en/station_status.json'),
        ])
        if (infoRes.ok && statusRes.ok) {
          const [infoJson, statusJson] = await Promise.all([infoRes.json(), statusRes.json()])
          const statusMap = new Map()
          for (const s of statusJson?.data?.stations || []) statusMap.set(s.station_id, s)
          list = (infoJson?.data?.stations || []).map((info) => {
            const st = statusMap.get(info.station_id) || {}
            return {
              id: info.station_id,
              name: info.name,
              lat: info.lat,
              lon: info.lon,
              capacity: info.capacity || 0,
              ebikes: st.num_ebikes_available || 0,
              bikes: st.num_bikes_available || 0,
              disabled: st.num_bikes_disabled || 0,
              docks: st.num_docks_available || 0,
              docksDisabled: st.num_docks_disabled || 0,
              renting: st.is_renting ?? 1,
              returning: st.is_returning ?? 1,
            }
          })
        }
      }
      if (list.length) {
        setBikeDocks(list)
        setBikesUpdated(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }))
        setBikeHistory((prev) => {
          const now = Date.now()
          const cutoff = now - 24 * 3600 * 1000
          const next = { ...prev }
          for (const d of list) {
            const h = next[d.id] || {
              taken: 0,
              returned: 0,
              lastBikes: d.bikes,
              lastEbikes: d.ebikes,
              ebikeSince: d.ebikes > 0 ? now : null,
              firstSeen: now,
              lastSeen: now,
            }
            if (h.lastSeen < cutoff) {
              h.taken = 0
              h.returned = 0
              h.firstSeen = now
            }
            const delta = d.bikes - h.lastBikes
            if (delta < 0) h.taken += Math.abs(delta)
            else if (delta > 0) h.returned += delta
            if (d.ebikes === 0) {
              h.ebikeSince = null
            } else if (d.ebikes !== h.lastEbikes || !h.ebikeSince) {
              h.ebikeSince = now
            }
            h.lastBikes = d.bikes
            h.lastEbikes = d.ebikes
            h.lastSeen = now
            next[d.id] = h
          }
          try {
            localStorage.setItem('nyc_citibike_history_v1', JSON.stringify(next))
          } catch {
            /* ignore storage quota */
          }
          return next
        })
      }
    } catch {
      /* ignore transient fetch failure */
    } finally {
      setBikesLoading(false)
    }
  }, [])

  useEffect(() => {
    if (activeTab !== 'bikes') return
    if (bikeDocks.length === 0) loadCitiBike()
    const timer = setInterval(loadCitiBike, 60000)
    return () => clearInterval(timer)
  }, [activeTab, bikeDocks.length, loadCitiBike])

  const nearbyBikeDocks = useMemo(() => {
    if (!bikeDocks.length) return []
    const lat0 = bikeCenter.lat
    const lon0 = bikeCenter.lon
    const cosLat = Math.cos((lat0 * Math.PI) / 180)
    const q = bikeQuery.trim().toLowerCase()
    const now = Date.now()
    return bikeDocks
      .map((d) => {
        const distMeters = Math.round(
          Math.hypot((d.lat - lat0) * 111320, (d.lon - lon0) * 111320 * cosLat)
        )
        const h = bikeHistory[d.id]
        const taken = h?.taken || 0
        const returned = h?.returned || 0
        const turnover = taken + returned
        const ebikeSittingMins =
          h?.ebikeSince && d.ebikes > 0 ? Math.max(0, Math.round((now - h.ebikeSince) / 60000)) : 0
        const stalePenalty = d.ebikes === 1 && ebikeSittingMins >= 45 && turnover >= 2 ? 2.5 : 0
        const rankRaw =
          (d.renting === 1 ? 5.0 : 1.0) +
          Math.min(3.0, d.ebikes * 1.1) +
          Math.min(2.0, turnover * 0.25) -
          Math.min(2.5, d.disabled * 0.4) -
          stalePenalty
        const dockRank = Number(Math.max(1.0, Math.min(10.0, rankRaw)).toFixed(1))
        return { ...d, distMeters, taken, returned, turnover, ebikeSittingMins, dockRank }
      })
      .filter((d) => (q ? d.name.toLowerCase().includes(q) : d.distMeters <= 1600))
      .filter((d) => (!ebikesOnly ? true : d.ebikes > 0 && d.renting === 1))
      .sort((a, b) =>
        bikeSort === 'ranked' ? b.dockRank - a.dockRank || a.distMeters - b.distMeters : a.distMeters - b.distMeters
      )
      .slice(0, 35)
  }, [bikeDocks, bikeCenter, bikeQuery, ebikesOnly, bikeSort, bikeHistory])

  const { stationSafetyList, stationSafetyMap } = useMemo(() => {
    const activeIncidentStationIds = new Set(
      liveAlertPins.filter((p) => p.isPolice || p.effect === 'NO_SERVICE').map((p) => p.stationId)
    )
    const list = stationsData.map((st) => {
      const routeStats = st.routes
        .map((r) => lineStatsMap[r === 'J' || r === 'Z' ? 'JZ' : r])
        .filter(Boolean)
      const avgPoliceDelays = routeStats.length
        ? routeStats.reduce((s, l) => s + (l.police_medical_delays || 0), 0) / routeStats.length
        : 2200
      const avgOtp = routeStats.length
        ? routeStats.reduce((s, l) => s + (l.otp_pct || 0.8), 0) / routeStats.length
        : 0.8

      // Normalize police/medical exposure (800 -> low, 5200 -> high) into 0..1 penalty
      const policePenalty = Math.max(0, Math.min(1, (avgPoliceDelays - 800) / 4400)) * 4.2
      const otpBonus = Math.max(0, Math.min(1, (avgOtp - 0.7) / 0.25)) * 1.4
      const adaBonus = st.ada ? 0.5 : 0
      const hubBonus = st.routes.length >= 3 ? 0.4 : 0
      const livePenalty = activeIncidentStationIds.has(st.id) ? 1.8 : 0

      const raw = 7.7 - policePenalty + otpBonus + adaBonus + hubBonus - livePenalty
      const safetyScore = Number(Math.max(1.5, Math.min(9.9, raw)).toFixed(1))
      const safetyLabel =
        safetyScore >= 8.0 ? 'High Safety' : safetyScore >= 6.2 ? 'Moderate' : 'Watchlist'

      return {
        ...st,
        safetyScore,
        safetyLabel,
        avgPoliceDelays: Math.round(avgPoliceDelays),
        avgOtp,
        hasLiveIncident: activeIncidentStationIds.has(st.id),
      }
    })
    const map = {}
    list.forEach((s) => {
      map[s.id] = s
    })
    return { stationSafetyList: list, stationSafetyMap: map }
  }, [stationsData, lineStatsMap, liveAlertPins])

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === '/' && !/input|textarea/i.test(document.activeElement?.tagName || '')) {
        e.preventDefault(); document.getElementById('station-search')?.focus()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  // ---- Mobile bottom sheet: peek / half / full ----
  useEffect(() => {
    const on = () => setVh(window.innerHeight)
    window.addEventListener('resize', on)
    return () => window.removeEventListener('resize', on)
  }, [])
  const sheetHeadH = useElementHeight(sheetHeadRef)
  const mobileTopH = useElementHeight(mobileTopRef)
  const sheetH = useElementHeight(sheetRef)
  const sheetSnap = !drawerOpen ? 'peek' : sheetFull ? 'full' : 'half'
  const snapPx = {
    peek: sheetHeadH,
    half: Math.round(vh * 0.5),
    full: Math.max(Math.round(vh * 0.5), vh - mobileTopH - 16),
  }
  const applySnap = (s) => {
    setDrawerOpen(s !== 'peek')
    setSheetFull(s === 'full')
  }
  const cycleSnap = () => applySnap(sheetSnap === 'peek' ? 'half' : sheetSnap === 'half' ? 'full' : 'peek')
  const onHandleDown = (e) => {
    dragRef.current = { y: e.clientY, h: sheetRef.current?.offsetHeight || 0, moved: false, last: null }
    e.currentTarget.setPointerCapture?.(e.pointerId)
  }
  const onHandleMove = (e) => {
    const d = dragRef.current
    if (!d) return
    const dy = d.y - e.clientY
    if (Math.abs(dy) > 6) d.moved = true
    if (!d.moved) return
    d.last = Math.min(snapPx.full, Math.max(snapPx.peek, d.h + dy))
    setDragH(d.last)
  }
  const onHandleUp = () => {
    const d = dragRef.current
    dragRef.current = null
    if (!d || !d.moved || d.last == null) return
    justDraggedRef.current = true
    const dir = d.last - d.h
    // Nearest snap, nudged in the drag direction so short flicks still move a step.
    const biased = d.last + Math.sign(dir) * 60
    const best = Object.entries(snapPx).reduce((a, b) => (Math.abs(b[1] - biased) < Math.abs(a[1] - biased) ? b : a))[0]
    setDragH(null)
    applySnap(best)
  }
  const onHandleClick = () => {
    if (justDraggedRef.current) { justDraggedRef.current = false; return }
    cycleSnap()
  }
  const sheetHeightCss =
    dragH != null ? `${dragH}px`
      : sheetSnap === 'peek' ? `calc(${sheetHeadH}px + env(safe-area-inset-bottom))`
      : `${snapPx[sheetSnap]}px`

  const layersMenu = (pos) => (
            <div className={`${pos} rounded-xl bg-[var(--nn-surface)]/98 border border-zinc-700 shadow-2xl p-2 space-y-1 z-[1100]`}>
              <div className="px-2 py-1 text-[0.625rem] font-semibold uppercase tracking-wider text-zinc-500">
                Extra Map Modes
              </div>
              {[
                { id: 'downtime', label: 'Track Work' },
                { id: 'otp', label: 'Least On-Time' },
              ].map((m) => (
                <button
                  key={m.id}
                  onClick={() => {
                    setMapMode(m.id)
                    setLayersMenuOpen(false)
                  }}
                  className={`w-full text-left px-2.5 py-1.5 rounded-lg text-xs cursor-pointer ${
                    mapMode === m.id ? 'bg-zinc-100 text-zinc-950 font-semibold' : 'text-zinc-300 hover:bg-zinc-800'
                  }`}
                >
                  {m.label}
                </button>
              ))}

              <div className="h-px bg-zinc-800 my-1" />
              <div className="px-2 py-1 text-[0.625rem] font-semibold uppercase tracking-wider text-zinc-500">
                Map Layers
              </div>
              <button
                onClick={() => setShowTrains(!showTrains)}
                className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs text-zinc-200 hover:bg-zinc-800 cursor-pointer"
              >
                <span className="inline-flex items-center gap-1.5">
                  <Train className="w-3.5 h-3.5 text-emerald-400" />
                  Live Trains {liveTrains.length > 0 ? `(${liveTrains.length})` : ''}
                </span>
                <span className="text-[0.625rem] text-zinc-400">{showTrains ? 'On' : 'Off'}</span>
              </button>
              <button
                onClick={() => setShowStations(!showStations)}
                className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs text-zinc-200 hover:bg-zinc-800 cursor-pointer"
              >
                <span className="inline-flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5 text-sky-400" />
                  Stations
                </span>
                <span className="text-[0.625rem] text-zinc-400">{showStations ? 'On' : 'Off'}</span>
              </button>
              <button
                onClick={() => setShowFixes(!showFixes)}
                className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs text-zinc-200 hover:bg-zinc-800 cursor-pointer"
              >
                <span className="inline-flex items-center gap-1.5">
                  <Wrench className="w-3.5 h-3.5 text-amber-400" />
                  Fix Pins
                </span>
                <span className="text-[0.625rem] text-zinc-400">{showFixes ? 'On' : 'Off'}</span>
              </button>

              <div className="h-px bg-zinc-800 my-1" />
              <button
                onClick={() => {
                  setShowTableModal(true)
                  setLayersMenuOpen(false)
                }}
                className="w-full flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs text-zinc-200 hover:bg-zinc-800 cursor-pointer"
              >
                <Table2 className="w-3.5 h-3.5" />
                Full Data Table
              </button>
              <a
                href={`${import.meta.env.BASE_URL}NYC_Subway_System_Breakdown_2026.xlsx`}
                download="NYC_Subway_System_Breakdown_2026.xlsx"
                className="w-full flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-emerald-400 hover:bg-zinc-800"
              >
                <Download className="w-3.5 h-3.5" />
                Download Excel
              </a>
            </div>
  )
  const stationFinder = (mobile) => (
        <div className={mobile ? 'relative' : 'pointer-events-auto relative shrink-0'}>
          <div className={`flex items-center gap-1.5 bg-[var(--nn-surface)]/95 backdrop-blur-md border border-zinc-800 rounded-xl px-2.5 ${mobile ? 'h-11' : 'py-2'} shadow-xl focus-within:border-zinc-500 transition-colors`}>
            <Search className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
            <input
              type="text"
              value={stationQuery}
              onChange={(e) => setStationQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Escape') { setStationQuery(''); e.currentTarget.blur() }
                if (e.key === 'Enter' && filteredStations[0]) {
                  const st = filteredStations[0]
                  setSelectedStation(st); setStationQuery('')
                  if (st.routes[0]) handleSelectLine(st.routes[0])
                }
              }}
              id="station-search"
              aria-label="Find your station"
              placeholder={mobile ? 'Find your station' : 'Find your station  /'}
              className={mobile ? 'bg-transparent text-base text-zinc-100 placeholder-zinc-500 outline-none w-full min-w-0' : 'bg-transparent text-xs text-zinc-100 placeholder-zinc-500 outline-none w-40'}
            />
            {stationQuery && (
              <button onClick={() => setStationQuery('')} aria-label="Clear search" className={mobile ? 'w-9 h-9 -mr-1.5 text-zinc-400 text-lg leading-none' : 'text-zinc-500 hover:text-zinc-100 text-sm leading-none'}>×</button>
            )}
          </div>
          {filteredStations.length > 0 && (
            <div className={mobile ? 'mt-1.5 max-h-[40dvh] overflow-y-auto bg-[var(--nn-surface)] border border-zinc-700 rounded-xl' : 'absolute bottom-11 left-0 w-64 bg-[var(--nn-surface)] border border-zinc-700 rounded-xl shadow-2xl overflow-hidden z-50'}>
              {filteredStations.map((st) => (
                <button
                  key={st.id}
                  onClick={() => {
                    setSelectedStation(st)
                    setStationQuery('')
                    if (st.routes[0]) handleSelectLine(st.routes[0])
                  }}
                  className={`w-full text-left px-3 ${mobile ? 'min-h-11 text-sm' : 'py-2 text-xs'} hover:bg-zinc-800 flex items-center justify-between gap-2 cursor-pointer border-b border-zinc-800/60 last:border-0`}
                >
                  <span className="text-zinc-100 font-medium truncate">{st.name}</span>
                  <span className="text-[0.625rem] text-zinc-400 shrink-0">{st.routes.join(' ')}</span>
                </button>
              ))}
            </div>
          )}
        </div>
  )
  const lineButtons = (mobile) => (
    <>
          {myCommute && (
            <button
              onClick={loadMyCommute}
              className={`${mobile ? 'h-9 px-3' : 'px-2.5 py-1'} rounded-lg text-xs font-semibold bg-amber-400/15 text-amber-300 border border-amber-400/30 hover:bg-amber-400/25 inline-flex items-center gap-1 shrink-0 transition cursor-pointer`}
              title={myCommute.station ? `${myCommute.line} at ${myCommute.station.name}` : `${myCommute.line} Train`}
            >
              <Star className="w-3 h-3" fill="currentColor" />
              My {myCommute.line}
            </button>
          )}
          <button
            onClick={() => setSelectedLine(null)}
            className={`${mobile ? 'h-9 px-3' : 'px-2.5 py-1'} rounded-lg text-xs font-semibold shrink-0 transition cursor-pointer ${
              !selectedLine ? 'bg-zinc-100 text-zinc-950' : 'text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100'
            }`}
          >
            All
          </button>
          {['1','2','3','4','5','6','7','A','C','E','B','D','F','M','G','JZ','L','N','Q','R'].map((l) => (
            <SubwayBullet
              key={l}
              line={l}
              size={mobile ? 'touch' : 'md'}
              active={selectedLine === l}
              onClick={() => handleSelectLine(selectedLine === l ? null : l)}
              title={`${l} Train (${lineStatsMap[l]?.ttm_delays.toLocaleString()} delays)`}
            />
          ))}
    </>
  )

  const ridersShown = useCountUp(simulation.dailyRidersLate)
  const costShown = useCountUp(simulation.dailyCost)

  const openCitiBikeTab = () => {
    setActiveTab('bikes')
    setDrawerOpen(true)
    if (isMobile && sheetSnap === 'peek') applySnap('half')
  }

  return (
    <div
      className={`relative w-screen h-[calc(100dvh-3rem-1px)] bg-[var(--nn-bg)] text-zinc-100 overflow-hidden overflow-x-hidden select-none ${isMobile ? 'is-mobile' : drawerOpen ? 'drawer-open' : ''} ${activeTab === 'bikes' ? 'bike-map-theme' : ''}`}
      style={{ '--sheet-h': `${isMobile ? sheetH : 0}px` }}
    >
      {/* FULLSCREEN INTERACTIVE MAP */}
      <SubwayMap
        geojson={parsedGeojson}
        stations={stationsData}
        lineStatsMap={lineStatsMap}
        novelFixes={subwayData.novel_fixes}
        activeFixes={activeFixes}
        selectedLine={selectedLine}
        selectedFix={selectedFix}
        selectedStation={selectedStation}
        resetViewTick={resetViewTick}
        topInset={isMobile ? mobileTopH + 8 : 0}
        bottomInset={isMobile ? sheetH : 0}
        mapMode={mapMode}
        showStations={showStations}
        showFixes={showFixes}
        liveTrains={liveTrains}
        showTrains={showTrains}
        liveAlertPins={liveAlertPins}
        selectedAlert={selectedAlert}
        stationSafetyMap={stationSafetyMap}
        bikeDocks={nearbyBikeDocks}
        showBikeDocks={activeTab === 'bikes'}
        selectedBikeDock={selectedBikeDock}
        bikeCenter={bikeCenter}
        onSelectLine={handleSelectLine}
        onSelectFix={handleSelectFix}
        onSelectBikeDock={(dock) => setSelectedBikeDock(dock)}
        onSelectAlert={(pin) => {
          const match = liveAlerts.find((a, idx) => (a.id || `alert-${idx}`) === pin.alertId)
          if (match) {
            setSelectedAlert({ ...match, id: pin.alertId })
            setActiveTab('alerts')
            setDrawerOpen(true)
          }
        }}
      />

      {/* MOBILE TOP BAR: title row + scrollable map-mode pills */}
      {isMobile && (
        <header ref={mobileTopRef} className="fx-rise absolute top-0 left-0 right-0 z-[1001] px-2.5 pt-[max(0.5rem,env(safe-area-inset-top))] space-y-1.5 pointer-events-none">
          <div className="pointer-events-auto relative z-20 flex items-center gap-1 h-11 bg-[var(--nn-surface)]/95 backdrop-blur-md border border-zinc-800 rounded-xl pl-3 pr-1 shadow-xl">
            <span className="fx-live w-2 h-2 rounded-full bg-rose-500 shrink-0" />
            <h1 className="ml-1.5 text-[0.8125rem] font-bold tracking-tight text-zinc-100 truncate min-w-0">NYC Subway Tracker</h1>
            <button onClick={() => setShowAbout(true)} aria-label="About and data sources" className="w-9 h-11 shrink-0 inline-flex items-center justify-center text-zinc-400"><Info className="w-4 h-4" /></button>
            <button
              type="button"
              onClick={() => { setActiveTab('passport'); applySnap('half') }}
              title="Open your NYC Commuter Passport & Level"
              className="ml-auto shrink-0 h-11 px-1 inline-flex items-center"
            >
              <span className="h-8 inline-flex items-center gap-1 rounded-full border border-emerald-400/40 bg-emerald-400/15 px-2.5 text-[0.6875rem] font-semibold text-emerald-300 tabular-nums">
                <Award className="w-3 h-3" />
                Lv {passportStats.current.level}
              </span>
            </button>
            <div className="relative shrink-0">
              <button
                type="button"
                onClick={() => { setAppsMenuOpen((v) => !v); setLayersMenuOpen(false) }}
                aria-expanded={appsMenuOpen}
                aria-haspopup="menu"
                className="h-11 px-2.5 inline-flex items-center gap-1 rounded-lg text-xs font-semibold text-zinc-200"
              >
                <LayoutGrid className="w-3.5 h-3.5" /> Apps <ChevronDown className={`w-3.5 h-3.5 transition ${appsMenuOpen ? 'rotate-180' : ''}`} />
              </button>
              {appsMenuOpen && (
                <div role="menu" className="absolute right-0 top-full mt-2 w-[min(18rem,calc(100vw-20px))] rounded-xl bg-[var(--nn-surface)] border border-zinc-700 shadow-2xl p-1.5 z-[1100]">
                  <div className="px-2.5 py-1.5 text-[0.625rem] font-semibold uppercase tracking-wider text-zinc-500">More NYC tools</div>
                  {SIBLING_APPS.map((a) => (
                    <a key={a.href} role="menuitem" href={a.href} target="_blank" rel="noreferrer" className="flex items-center gap-2.5 min-h-12 px-2.5 py-1.5 rounded-lg hover:bg-zinc-800 active:bg-zinc-800">
                      <span className={`w-2 h-2 rounded-full shrink-0 ${a.dot}`} />
                      <span className="min-w-0">
                        <span className="block text-sm font-semibold text-zinc-100">{a.label}</span>
                        <span className="block text-[0.6875rem] text-zinc-400 truncate">{a.desc}</span>
                      </span>
                      <ArrowUpRight className="ml-auto w-3.5 h-3.5 text-zinc-500 shrink-0" />
                    </a>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="pointer-events-auto relative z-10">
            <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto">
              {[
                { id: 'delays', label: 'Delays' },
                { id: 'safety', label: 'Safety' },
                { id: 'official', label: 'Lines' },
              ].map((m) => (
                <button
                  key={m.id}
                  onClick={() => { setMapMode(m.id); if (activeTab === 'bikes') setActiveTab('alerts') }}
                  aria-pressed={activeTab !== 'bikes' && mapMode === m.id}
                  className={`shrink-0 h-11 px-3.5 rounded-full text-xs font-semibold border shadow-lg backdrop-blur-md ${
                    activeTab !== 'bikes' && mapMode === m.id ? 'bg-zinc-100 text-zinc-950 border-zinc-100' : 'bg-[var(--nn-surface)]/95 text-zinc-300 border-zinc-800'
                  }`}
                >
                  {m.label}
                </button>
              ))}
              <button
                type="button"
                onClick={openCitiBikeTab}
                aria-pressed={activeTab === 'bikes'}
                className={`shrink-0 h-11 px-3.5 rounded-full text-xs font-semibold border shadow-lg backdrop-blur-md inline-flex items-center gap-1.5 ${
                  activeTab === 'bikes'
                    ? 'bg-sky-400 text-zinc-950 border-sky-300'
                    : 'bg-[var(--nn-surface)]/95 text-sky-300 border-sky-500/40'
                }`}
              >
                <Bike className="w-3.5 h-3.5" />
                Citi Bike
              </button>
              <button
                type="button"
                onClick={() => { setLayersMenuOpen((v) => !v); setAppsMenuOpen(false) }}
                aria-expanded={layersMenuOpen}
                className={`shrink-0 h-11 px-3.5 rounded-full text-xs font-semibold border shadow-lg backdrop-blur-md inline-flex items-center gap-1 ${
                  ['downtime', 'otp'].includes(mapMode) || layersMenuOpen ? 'bg-zinc-800 text-zinc-100 border-zinc-600' : 'bg-[var(--nn-surface)]/95 text-zinc-300 border-zinc-800'
                }`}
              >
                Layers <ChevronDown className={`w-3.5 h-3.5 transition ${layersMenuOpen ? 'rotate-180' : ''}`} />
              </button>
              <button
                onClick={() => setResetViewTick((t) => t + 1)}
                aria-label="Recenter map on NYC"
                className="shrink-0 h-11 w-11 rounded-full border border-zinc-800 bg-[var(--nn-surface)]/95 text-zinc-300 shadow-lg backdrop-blur-md inline-flex items-center justify-center"
              >
                <Compass className="w-4 h-4" />
              </button>
            </div>
            {layersMenuOpen && layersMenu('absolute left-0 top-full mt-2 w-60 max-w-[calc(100vw-20px)] [&_button]:min-h-11 [&_a]:min-h-11 [&_button]:text-sm [&_a]:text-sm')}
          </div>
        </header>
      )}
      {(appsMenuOpen || (isMobile && layersMenuOpen)) && (
        <div className="absolute inset-0 z-[1000]" aria-hidden="true" onClick={() => { setAppsMenuOpen(false); setLayersMenuOpen(false) }} />
      )}

      {/* TOP BAR: EDITORIAL HEADER + REAL-WORLD IMPACT */}
      {!isMobile && (
      <header className="fx-rise absolute top-[max(0.75rem,env(safe-area-inset-top))] left-3 right-3 z-[1000] pointer-events-none flex flex-wrap items-center justify-between gap-2.5">
        <div className="pointer-events-auto flex flex-wrap items-center gap-4 bg-[var(--nn-surface)]/95 backdrop-blur-md border border-zinc-800 rounded-xl px-4 py-2.5 shadow-xl">
          <div className="pr-4 border-r border-zinc-800">
            <div className="flex items-center gap-2">
              <span className="fx-live w-2 h-2 rounded-full bg-rose-500" />
              <h1 className="text-sm font-bold tracking-tight text-zinc-100">NYC Subway Delay &amp; Cost Tracker</h1>
              <button onClick={() => setShowAbout(true)} aria-label="About and data sources" className="text-zinc-400 hover:text-zinc-100"><Info className="w-4 h-4" /></button>
              <a
                href="https://pitstop.nycsubway.app"
                target="_blank"
                rel="noreferrer"
                title="NYC Pitstop — Open Bathrooms & LinkNYC Wi-Fi"
                className="hidden sm:inline-flex items-center gap-1 rounded-full border border-sky-400/35 bg-sky-400/10 px-2.5 py-0.5 text-[0.6875rem] font-semibold text-sky-300 transition hover:bg-sky-400/20"
              >
                Pitstop
              </a>
              <a
                href="https://food.nycsubway.app"
                target="_blank"
                rel="noreferrer"
                title="NYC FoodSafe — Real Restaurant Health Inspections"
                className="hidden sm:inline-flex items-center gap-1 rounded-full border border-emerald-400/35 bg-emerald-400/10 px-2.5 py-0.5 text-[0.6875rem] font-semibold text-emerald-300 transition hover:bg-emerald-400/20"
              >
                FoodSafe
              </a>
              <a
                href="https://airport.nycsubway.app"
                target="_blank"
                rel="noreferrer"
                title="NYC Airport — Fastest Way to JFK / LGA / EWR"
                className="hidden md:inline-flex items-center gap-1 rounded-full border border-sky-400/35 bg-sky-400/10 px-2.5 py-0.5 text-[0.6875rem] font-semibold text-sky-300 transition hover:bg-sky-400/20"
              >
                Airport
              </a>
              <a
                href="https://crowd.nycsubway.app"
                target="_blank"
                rel="noreferrer"
                title="NYC Crowd — Street Fairs, Parades & Closures Today"
                className="hidden md:inline-flex items-center gap-1 rounded-full border border-amber-400/35 bg-amber-400/10 px-2.5 py-0.5 text-[0.6875rem] font-semibold text-amber-300 transition hover:bg-amber-400/20"
              >
                Crowds
              </a>
              <a
                href="https://www.checkmyblock.me"
                target="_blank"
                rel="noreferrer"
                title="Switch to CheckMyBlock — NYC Lease & Block Radar"
                className="ml-1 inline-flex items-center gap-1 rounded-full border border-amber-400/35 bg-amber-400/10 px-2.5 py-0.5 text-[0.6875rem] font-semibold text-amber-300 transition hover:bg-amber-400/20"
              >
                <MapPin className="w-3 h-3" />
                CheckMyBlock
                <ArrowUpRight className="w-3 h-3 opacity-80" />
              </a>
              <button
                type="button"
                onClick={() => {
                  setActiveTab('passport')
                  setDrawerOpen(true)
                }}
                title="Open your NYC Commuter Passport & Level"
                className="ml-1 inline-flex items-center gap-1 rounded-full border border-emerald-400/40 bg-emerald-400/15 px-2.5 py-0.5 text-[0.6875rem] font-semibold text-emerald-300 transition hover:bg-emerald-400/25 cursor-pointer"
              >
                <Award className="w-3 h-3" />
                Lv {passportStats.current.level} · {passportStats.xp} XP
              </button>
            </div>
            <p className="hidden sm:block text-[0.6875rem] text-zinc-400 mt-0.5">MTA Data (Nov 2025 – Oct 2026) • Human &amp; Economic Impact</p>
          </div>

          <div className="flex items-center gap-5 text-xs tabular-nums">
            <div>
              <div className="text-[0.625rem] text-zinc-400 flex items-center gap-1">
                <Users className="w-3 h-3 text-zinc-500" /> Riders Late / Day
              </div>
              <div className="font-bold text-zinc-100 text-sm">
                ~{fmtCompact(ridersShown)}
                {simulation.delaysSaved > 0 && (
                  <span className="ml-1.5 text-[0.6875rem] text-emerald-400 font-semibold">
                    (-{fmtCompact((simulation.delaysSaved / 365) * RIDERS_PER_TRAIN)})
                  </span>
                )}
              </div>
            </div>

            <div>
              <div className="text-[0.625rem] text-zinc-400 flex items-center gap-1">
                <DollarSign className="w-3 h-3 text-zinc-500" /> Lost Time Cost / Day
              </div>
              <div className="font-bold text-rose-400 text-sm">
                ~{fmtMoney(costShown)}
                {simulation.annualMoneySaved > 0 && (
                  <span className="ml-1.5 text-[0.6875rem] text-emerald-400 font-semibold">
                    (Saves {fmtMoney(simulation.annualMoneySaved)}/yr)
                  </span>
                )}
              </div>
            </div>

            <div className="hidden sm:block">
              <div className="text-[0.625rem] text-zinc-400 flex items-center gap-1">
                <Clock className="w-3 h-3 text-zinc-500" /> On-Time Rate
              </div>
              <div className="font-bold text-amber-300 text-sm">
                {(simulation.simOtp * 100).toFixed(1)}%
                {simulation.enabledCount > 0 && (
                  <span className="ml-1.5 text-[0.6875rem] text-emerald-400 font-semibold">
                    (+{((simulation.simOtp - simulation.baseOtp) * 100).toFixed(1)}%)
                  </span>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Simplified Map View Controls */}
        <div className="pointer-events-auto relative flex items-center gap-1 bg-[var(--nn-surface)]/95 backdrop-blur-md border border-zinc-800 rounded-xl p-1 shadow-xl">
          {[
            { id: 'delays', label: 'Delays' },
            { id: 'safety', label: 'Safety' },
            { id: 'official', label: 'Lines' },
          ].map((m) => (
            <button
              key={m.id}
              onClick={() => { setMapMode(m.id); if (activeTab === 'bikes') setActiveTab('alerts') }}
              className={`px-2.5 py-1.5 rounded-lg text-xs font-medium transition cursor-pointer ${
                activeTab !== 'bikes' && mapMode === m.id
                  ? 'bg-zinc-100 text-zinc-950 font-semibold'
                  : 'text-zinc-400 hover:text-zinc-100 hover:bg-zinc-800/70'
              }`}
            >
              {m.label}
            </button>
          ))}

          <button
            type="button"
            onClick={openCitiBikeTab}
            aria-pressed={activeTab === 'bikes'}
            className={`px-2.5 py-1.5 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 transition cursor-pointer ${
              activeTab === 'bikes'
                ? 'bg-sky-400 text-zinc-950 font-semibold'
                : 'text-sky-300 hover:text-sky-200 hover:bg-sky-500/15'
            }`}
            title="Live Citi Bike E-Bike Confidence & Dock Health"
          >
            <Bike className="w-3.5 h-3.5" />
            Citi Bike
          </button>

          <div className="h-4 w-px bg-zinc-800 mx-0.5" />

          <button
            type="button"
            onClick={() => setLayersMenuOpen((v) => !v)}
            className="px-2.5 py-1.5 rounded-lg text-xs font-medium text-zinc-300 hover:text-zinc-100 hover:bg-zinc-800 inline-flex items-center gap-1 cursor-pointer"
          >
            Layers &amp; Data
            <ChevronDown className="w-3.5 h-3.5" />
          </button>

          {layersMenuOpen && layersMenu('absolute right-0 top-full mt-2 w-56')}

          <button
            onClick={() => setResetViewTick((t) => t + 1)}
            className="px-2 py-1.5 rounded-lg text-xs font-medium text-zinc-300 hover:text-zinc-100 hover:bg-zinc-800 inline-flex items-center gap-1 transition cursor-pointer"
            title="Reset NYC Map View"
          >
            <Compass className="w-3.5 h-3.5" />
            NYC
          </button>

          <button
            onClick={() => setDrawerOpen(!drawerOpen)}
            className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-100 hover:bg-zinc-800 cursor-pointer"
            title={drawerOpen ? 'Hide panel' : 'Show panel'}
          >
            {drawerOpen ? <PanelRightClose className="w-4 h-4" /> : <PanelRightOpen className="w-4 h-4" />}
          </button>
        </div>
      </header>
      )}

      {/* SIMPLE LEGEND */}
      <div className="fx-rise fx-d3 absolute bottom-[64px] left-3 z-[1000] pointer-events-none hidden md:block">
        <div className="pointer-events-auto bg-[var(--nn-surface)]/95 backdrop-blur-md border border-zinc-800 rounded-xl px-3 py-2 text-[0.6875rem] text-zinc-300 space-y-1 shadow-lg">
          {activeTab === 'bikes' ? (
            <>
              <div className="flex items-center gap-3">
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-3 h-0.5 bg-emerald-400 rounded-full" /> Protected Lane
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-3 h-0.5 bg-sky-400 rounded-full" /> Striped Lane
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-3 h-0.5 bg-indigo-400 rounded-full" /> Shared
                </span>
              </div>
              <div className="text-zinc-400">
                Green pins = 2+ working e-bikes · Amber = 1 e-bike · Tap any lane or dock
              </div>
            </>
          ) : (
            <>
              {mapMode !== 'official' ? (
                <div className="flex items-center gap-3">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" /> Fewer Delays
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-amber-500" /> Moderate
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-rose-500" /> Worst Delays
                  </span>
                </div>
              ) : (
                <div>Official MTA trunk colors</div>
              )}
              <div className="text-zinc-400">
                Tap a line to see its report · numbered pins are fix ideas
              </div>
            </>
          )}
        </div>
      </div>

      {/* RIGHT PANEL (desktop) / BOTTOM SHEET (mobile) */}
      {(drawerOpen || isMobile) && (
        <aside
          ref={sheetRef}
          aria-label="Details panel"
          style={isMobile ? { height: sheetHeightCss, transition: dragH != null || !sheetHeadH ? 'none' : 'height .32s cubic-bezier(.22,1,.36,1)' } : undefined}
          className={isMobile
            ? 'absolute left-0 right-0 bottom-0 z-[1000] bg-[var(--nn-surface)]/97 backdrop-blur-md border-t border-x border-zinc-800 rounded-t-2xl pb-[env(safe-area-inset-bottom)] shadow-[0_-12px_32px_rgba(0,0,0,.5)] flex flex-col overflow-hidden overscroll-contain'
            : 'fx-rise fx-d2 absolute top-32 xl:top-20 right-3 bottom-16 w-[24.375rem] max-w-[calc(100vw-24px)] z-[1000] bg-[var(--nn-surface)]/95 backdrop-blur-md border border-zinc-800 rounded-xl shadow-2xl flex flex-col overflow-hidden'}
        >
          <div ref={sheetHeadRef} className="shrink-0">
          {isMobile && (
            <>
              <button
                type="button"
                onPointerDown={onHandleDown}
                onPointerMove={onHandleMove}
                onPointerUp={onHandleUp}
                onPointerCancel={onHandleUp}
                onClick={onHandleClick}
                aria-label={sheetSnap === 'full' ? 'Collapse panel to show the map' : 'Expand panel'}
                className="w-full touch-none select-none flex flex-col items-center gap-1 pt-2 pb-1.5 px-3 cursor-grab active:cursor-grabbing"
              >
                <span className="h-1.5 w-11 rounded-full bg-zinc-600" />
                <span className="w-full flex items-center justify-between gap-2 text-[0.6875rem] tabular-nums">
                  <span className="text-zinc-400 truncate">
                    <Users className="inline w-3 h-3 -mt-0.5 mr-1 text-zinc-500" />~{fmtCompact(ridersShown)} late/day
                    <span className="mx-1.5 text-zinc-600">·</span>
                    <span className="text-rose-400 font-semibold">~{fmtMoney(costShown)}</span> lost
                  </span>
                  <span className="shrink-0 inline-flex items-center gap-0.5 text-zinc-500">
                    {sheetSnap === 'full' ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronUp className="w-3.5 h-3.5" />}
                    {sheetSnap === 'peek' ? 'More' : sheetSnap === 'half' ? 'Full' : 'Map'}
                  </span>
                </span>
              </button>
              <div className="px-2.5 pb-2 space-y-2">
                {stationFinder(true)}
                <div className="no-scrollbar fade-x flex items-center gap-2 overflow-x-auto py-1 -mx-0.5 px-0.5">
                  {lineButtons(true)}
                </div>
              </div>
            </>
          )}
          <div className="flex overflow-x-auto no-scrollbar border-b border-zinc-800 bg-zinc-950/60 p-1 gap-1">
            {[
              { id: 'alerts', label: `Live (${filteredAlerts.length})` },
              { id: 'bikes', label: 'Citi Bike', icon: Bike },
              { id: 'safety', label: 'Safety' },
              { id: 'passport', label: 'Passport' },
              { id: 'line', label: 'Line' },
              { id: 'fixes', label: `Fixes (${simulation.enabledCount})` },
              { id: 'data', label: 'Data' },
            ].map((t) => (
              <button
                key={t.id}
                onClick={() => { setActiveTab(t.id); if (isMobile && sheetSnap === 'peek') applySnap('half') }}
                className={`${isMobile ? 'min-h-11 px-3.5' : 'px-2.5 py-1.5'} rounded-lg text-xs font-medium whitespace-nowrap transition cursor-pointer inline-flex items-center gap-1.5 ${
                  activeTab === t.id
                    ? t.id === 'bikes'
                      ? 'bg-sky-500/20 text-sky-300 border border-sky-500/40 font-semibold'
                      : 'bg-zinc-800 text-zinc-100 font-semibold'
                    : t.id === 'bikes'
                      ? 'text-sky-300/90 hover:text-sky-200'
                      : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                {t.icon && <t.icon className="w-3.5 h-3.5 shrink-0" />}
                {t.label}
              </button>
            ))}
          </div>
          </div>

          {/* TAB 1: NEW FIXES */}
          {activeTab === 'fixes' && (
            <div className="flex-1 overflow-y-auto p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h2 className="text-xs font-bold text-zinc-100">{subwayData.novel_fixes.length}-Stop Bottleneck Tour</h2>
                  <p className="text-[0.6875rem] text-zinc-400">
                    Fly around NYC &amp; test physics/math fixes
                  </p>
                </div>
                <div className="flex items-center gap-1">
                  <button
                    onClick={() => stepFixTour(-1)}
                    className="p-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-200 cursor-pointer"
                    title="Previous Chokepoint"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() => stepFixTour(1)}
                    className="p-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-200 cursor-pointer"
                    title="Next Chokepoint"
                  >
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={toggleAllFixes}
                    className="px-2.5 py-1 rounded-lg text-[0.6875rem] font-semibold bg-zinc-800 hover:bg-zinc-700 text-zinc-100 border border-zinc-700 shrink-0 transition cursor-pointer ml-1"
                  >
                    {simulation.enabledCount === subwayData.novel_fixes.length ? 'Reset' : `Test All ${subwayData.novel_fixes.length}`}
                  </button>
                </div>
              </div>

              {selectedFix && (
                <div className="rounded-xl bg-zinc-950/80 border border-zinc-800 p-3.5 space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="text-[0.625rem] font-semibold text-zinc-400 uppercase tracking-wider">
                        {selectedFix.id} • {selectedFix.location}
                      </div>
                      <h3 className="text-sm font-bold text-zinc-100 mt-1 leading-snug">{selectedFix.title}</h3>
                    </div>
                    <button
                      onClick={() => toggleFix(selectedFix.id)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold shrink-0 transition cursor-pointer ${
                        activeFixes[selectedFix.id]
                          ? 'bg-emerald-500 text-zinc-950'
                          : 'bg-zinc-100 text-zinc-950 hover:bg-zinc-200'
                      }`}
                    >
                      {activeFixes[selectedFix.id] ? 'Active ✓' : 'Try Fix'}
                    </button>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-[0.6875rem] text-zinc-400">Lines helped:</span>
                    {selectedFix.affected_lines.map((l) => (
                      <SubwayBullet key={l} line={l} size="sm" onClick={() => handleSelectLine(l)} />
                    ))}
                  </div>

                  <div className="space-y-2 text-xs leading-relaxed">
                    <div>
                      <span className="font-semibold text-rose-400">The Problem: </span>
                      <span className="text-zinc-300">{selectedFix.flaw}</span>
                    </div>
                    <div>
                      <span className="font-semibold text-emerald-400">The New Fix: </span>
                      <span className="text-zinc-200">{selectedFix.novel_mechanism}</span>
                    </div>
                    <div className="text-[0.6875rem] text-zinc-400">
                      <span className="font-semibold text-zinc-300">Why MTA hasn't done it: </span>
                      {selectedFix.why_unimplemented}
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-2 pt-2 border-t border-zinc-800 text-[0.6875rem] tabular-nums">
                    <div>
                      <div className="text-zinc-500">Est. Cost</div>
                      <div className="font-semibold text-zinc-200">{selectedFix.est_cost_tier.split(' ')[0]}</div>
                    </div>
                    <div>
                      <div className="text-zinc-500">Timeline</div>
                      <div className="font-semibold text-zinc-200">{selectedFix.timeline}</div>
                    </div>
                    <div>
                      <div className="text-zinc-500">Impact</div>
                      <div className="font-semibold text-emerald-400">
                        -{(selectedFix.est_delay_reduction_pct * 100).toFixed(0)}% delays
                      </div>
                    </div>
                  </div>
                </div>
              )}

              <div className="space-y-1.5">
                {subwayData.novel_fixes.map((fx) => {
                  const isOn = !!activeFixes[fx.id]
                  const isSel = selectedFix?.id === fx.id
                  return (
                    <div
                      key={fx.id}
                      onClick={() => setSelectedFix(fx)}
                      className={`p-2.5 rounded-lg border transition cursor-pointer flex items-center justify-between gap-2 ${
                        isSel
                          ? 'bg-zinc-800/80 border-zinc-600'
                          : 'bg-zinc-950/50 border-zinc-800/80 hover:border-zinc-700'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="text-[0.625rem] font-bold text-zinc-400">{fx.id}</span>
                          <span className="text-xs font-semibold text-zinc-100 truncate">{fx.title}</span>
                        </div>
                        <div className="text-[0.6875rem] text-zinc-400 truncate">
                          Lines {fx.affected_lines.join(', ')} • Cuts ~{(fx.est_delay_reduction_pct * 100).toFixed(0)}% delays
                        </div>
                      </div>
                      <button
                        onClick={(e) => {
                          e.stopPropagation()
                          toggleFix(fx.id)
                        }}
                        className={`w-6 h-6 rounded-md flex items-center justify-center shrink-0 transition cursor-pointer ${
                          isOn
                            ? 'bg-emerald-500 text-zinc-950'
                            : 'bg-zinc-800 text-zinc-400 hover:text-zinc-100'
                        }`}
                      >
                        {isOn ? <Check className="w-3.5 h-3.5" /> : <Wrench className="w-3 h-3" />}
                      </button>
                    </div>
                  )
                })}
              </div>
            </div>
          )}

          {/* TAB 2: YOUR LINE */}
          {activeTab === 'line' && activeLineObj && (
            <div className="flex-1 overflow-y-auto p-4 space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <SubwayBullet line={activeLineObj.line} size="lg" />
                  <div>
                    <h2 className="text-sm font-bold text-zinc-100">{activeLineObj.name}</h2>
                    <p className="text-[0.6875rem] text-zinc-400">
                      {selectedStation ? `Near ${selectedStation.name}` : 'Daily & Annual Delay Report'}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    onClick={() => saveMyCommute(activeLineObj.line, selectedStation)}
                    className={`p-1.5 rounded-lg border transition cursor-pointer ${
                      myCommute?.line === activeLineObj.line
                        ? 'bg-amber-400/20 border-amber-400/50 text-amber-300'
                        : 'bg-zinc-800 border-zinc-700 text-zinc-400 hover:text-zinc-100'
                    }`}
                    title="Pin as My Commute"
                  >
                    <Star className="w-3.5 h-3.5" fill={myCommute?.line === activeLineObj.line ? 'currentColor' : 'none'} />
                  </button>
                  {(() => {
                    const g = getCommuterGrade(activeLineSim ? activeLineSim.simOtp : activeLineObj.otp_pct)
                    return (
                      <span className={`w-7 h-7 rounded-lg font-extrabold text-sm inline-flex items-center justify-center ${g.color}`} title="NYC Commuter Grade">
                        {g.grade}
                      </span>
                    )
                  })()}
                  {selectedLine && (
                    <button
                      onClick={() => setSelectedLine(null)}
                      className="text-xs text-zinc-300 hover:text-zinc-100 px-2 py-1 rounded-lg bg-zinc-800 cursor-pointer"
                    >
                      All
                    </button>
                  )}
                </div>
              </div>

              {/* Right Now Commuter Verdict */}
              {(() => {
                const lineAlertsCount = liveAlerts.filter(
                  (a) =>
                    a.routes.includes(activeLineObj.line) ||
                    (activeLineObj.line === 'JZ' && (a.routes.includes('J') || a.routes.includes('Z')))
                ).length
                const v = getCommuterVerdict(activeLineObj.otp_pct, lineAlertsCount)
                const alts = LINE_ALTERNATIVES[activeLineObj.line] || []
                return (
                  <div className={`p-3 rounded-xl border space-y-2 ${v.tone}`}>
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold">{v.status}</span>
                      {lineAlertsCount > 0 && (
                        <button
                          onClick={() => setActiveTab('alerts')}
                          className="text-[0.625rem] underline font-semibold cursor-pointer"
                        >
                          See {lineAlertsCount} alert{lineAlertsCount > 1 ? 's' : ''}
                        </button>
                      )}
                    </div>
                    <p className="text-[0.6875rem] text-zinc-200 leading-relaxed">{v.advice}</p>
                    {alts.length > 0 && (
                      <div className="flex items-center gap-1.5 pt-1">
                        <span className="text-[0.625rem] text-zinc-300">Backup lines:</span>
                        {alts.map((alt) => (
                          <SubwayBullet key={alt} line={alt} size="sm" onClick={() => handleSelectLine(alt)} />
                        ))}
                      </div>
                    )}
                  </div>
                )
              })()}

              {/* Personal Commute Tax & Leave-Early Calculator */}
              {commuteCalc && (
                <div className="p-3.5 rounded-xl bg-zinc-950/90 border border-zinc-700/80 space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="text-[0.6875rem] font-bold uppercase tracking-wider text-zinc-300">
                      Your Personal Commute Calculator
                    </div>
                    <span className="text-[0.625rem] text-zinc-400 tabular-nums">
                      {rideDaysPerWeek} days/wk
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    <input
                      type="range"
                      min={1}
                      max={7}
                      value={rideDaysPerWeek}
                      onChange={(e) => setRideDaysPerWeek(Number(e.target.value))}
                      className="flex-1 accent-zinc-100 cursor-pointer"
                    />
                    <div className="flex gap-1">
                      {[
                        { id: 'casual', label: 'Casual' },
                        { id: 'work', label: 'Work' },
                        { id: 'strict', label: 'Flight' },
                      ].map((s) => (
                        <button
                          key={s.id}
                          onClick={() => setTripStakes(s.id)}
                          className={`px-2 py-0.5 rounded text-[0.625rem] font-semibold cursor-pointer ${
                            tripStakes === s.id
                              ? 'bg-zinc-100 text-zinc-950'
                              : 'bg-zinc-800 text-zinc-400 hover:text-zinc-100'
                          }`}
                        >
                          {s.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2 tabular-nums">
                    <div className="p-2.5 rounded-lg bg-zinc-900 border border-zinc-800">
                      <div className="text-[0.625rem] text-zinc-400">Leave Early Buffer</div>
                      <div className="text-base font-bold text-amber-300">+{commuteCalc.leaveEarlyMin} min</div>
                      <div className="text-[0.625rem] text-zinc-500">
                        {Math.round(commuteCalc.delayProb * 100)}% chance of delay
                      </div>
                    </div>
                    <div className="p-2.5 rounded-lg bg-zinc-900 border border-zinc-800">
                      <div className="text-[0.625rem] text-zinc-400">Your Time Lost / Yr</div>
                      <div className="text-base font-bold text-rose-400">
                        {commuteCalc.annualHoursLost.toFixed(1)} hrs
                      </div>
                      {commuteCalc.hoursSavedWithFixes > 0.2 ? (
                        <div className="text-[0.625rem] text-emerald-400 font-semibold">
                          Save {commuteCalc.hoursSavedWithFixes.toFixed(1)} hrs w/ fixes
                        </div>
                      ) : (
                        <div className="text-[0.625rem] text-zinc-500">underground waiting</div>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {/* Everyday New Yorker Impact Callout */}
              <div className="p-3.5 rounded-xl bg-zinc-950/90 border border-zinc-800 space-y-1.5">
                <div className="text-[0.6875rem] font-semibold uppercase tracking-wider text-zinc-400">
                  Average Day on the {activeLineObj.line} Train
                </div>
                <p className="text-xs text-zinc-200 leading-relaxed tabular-nums">
                  Roughly <span className="font-bold text-zinc-100">{Math.round(activeLineDailyTrains)} trains</span> run behind schedule every day, leaving{' '}
                  <span className="font-bold text-rose-400">{activeLineDailyRiders.toLocaleString()} straphangers</span> stuck or late and costing{' '}
                  <span className="font-bold text-rose-400">{fmtMoney(activeLineDailyCost)}/day</span> in lost commuter time
                  {' '}(equal to <span className="text-zinc-100 font-semibold">{Math.round(activeLineDailyCost / 2.9).toLocaleString()}</span> OMNY fares).
                </p>
              </div>

              <div className="grid grid-cols-2 gap-2.5 tabular-nums">
                <div className="p-3 rounded-xl bg-zinc-950/70 border border-zinc-800">
                  <div className="text-[0.6875rem] text-zinc-400">Delayed Trains (1 Yr)</div>
                  <div className="text-lg font-bold text-zinc-100">
                    {(activeLineSim ? activeLineSim.simDelays : activeLineObj.ttm_delays).toLocaleString()}
                  </div>
                  {activeLineSim?.delaysSaved > 0 && (
                    <div className="text-[0.625rem] text-emerald-400 font-semibold">
                      -{activeLineSim.delaysSaved.toLocaleString()} with active fixes
                    </div>
                  )}
                </div>

                <div className="p-3 rounded-xl bg-zinc-950/70 border border-zinc-800">
                  <div className="text-[0.6875rem] text-zinc-400">Trains On Time</div>
                  <div className="text-lg font-bold text-amber-300">
                    {((activeLineSim ? activeLineSim.simOtp : activeLineObj.otp_pct) * 100).toFixed(1)}%
                  </div>
                  <div className="text-[0.625rem] text-zinc-400">
                    {activeLineObj.ttm_major_incidents} major breakdowns
                  </div>
                </div>
              </div>

              <div className="p-3 rounded-xl bg-zinc-950/70 border border-zinc-800 space-y-2.5">
                <div className="text-xs font-semibold text-zinc-200">What Causes Delays Here?</div>
                {[
                  { label: 'Broken Signals, Tracks & Cars', val: activeLineObj.infra_delays, color: 'bg-rose-500' },
                  { label: 'Planned Track Work', val: activeLineObj.planned_row_delays, color: 'bg-amber-400' },
                  { label: 'Crowding & Train Traffic', val: activeLineObj.ops_delays, color: 'bg-sky-400' },
                  { label: 'Police / Medical / Trespassers', val: activeLineObj.police_medical_delays, color: 'bg-zinc-400' },
                  { label: 'Staffing & Weather', val: activeLineObj.crew_delays + activeLineObj.external_delays, color: 'bg-zinc-600' },
                ].map((item) => {
                  const pct = activeLineObj.ttm_delays ? (item.val / activeLineObj.ttm_delays) * 100 : 0
                  return (
                    <div key={item.label} className="space-y-1">
                      <div className="flex justify-between text-[0.6875rem] tabular-nums">
                        <span className="text-zinc-300">{item.label}</span>
                        <span className="text-zinc-200 font-semibold">{pct.toFixed(0)}%</span>
                      </div>
                      <div className="w-full h-1.5 bg-zinc-800 rounded-full overflow-hidden">
                        <div className={`h-full ${item.color}`} style={{ width: `${pct}%` }} />
                      </div>
                    </div>
                  )
                })}
              </div>

              <div className="p-3 rounded-xl bg-zinc-950/70 border border-zinc-800 space-y-2">
                <div className="text-xs font-semibold text-zinc-200">Monthly Delays (2024 – 2026)</div>
                <Sparkline data={activeLineMonthly} valueKey="delays" color={activeLineObj.color} />
              </div>

              <div className="space-y-1.5">
                <div className="text-xs font-semibold text-zinc-300">New Fixes for the {activeLineObj.line} Train</div>
                {subwayData.novel_fixes
                  .filter((fx) => fx.affected_lines.includes(activeLineObj.line))
                  .map((fx) => (
                    <div
                      key={fx.id}
                      onClick={() => handleSelectFix(fx)}
                      className="p-2.5 rounded-lg bg-zinc-950/60 border border-zinc-800 hover:border-zinc-600 cursor-pointer transition flex items-center justify-between gap-2"
                    >
                      <div>
                        <div className="text-xs font-semibold text-zinc-100">{fx.title}</div>
                        <div className="text-[0.6875rem] text-emerald-400">
                          Cuts ~{(fx.est_delay_reduction_pct * 100).toFixed(0)}% of delays
                        </div>
                      </div>
                      <ChevronRight className="w-4 h-4 text-zinc-500 shrink-0" />
                    </div>
                  ))}
              </div>
            </div>
          )}

          {/* TAB 3: SUBWAY SAFETY & POLICE INCIDENTS */}
          {activeTab === 'safety' && (
            <div className="flex-1 overflow-y-auto p-4 space-y-3">
              <div>
                <h2 className="text-xs font-bold text-zinc-100 flex items-center gap-1.5">
                  <ShieldAlert className="w-4 h-4 text-rose-400" />
                  Subway Safety &amp; Police Incidents
                </h2>
                <p className="text-[0.625rem] text-zinc-400 mt-0.5">
                  Official NYCT Major Felonies (data.ny.gov) + Police/Trackbed Delays
                </p>
              </div>

              {safetyData && (
                <div className="p-3 rounded-xl bg-zinc-950/85 border border-zinc-800 space-y-2.5 tabular-nums">
                  <div className="flex items-center justify-between">
                    <div className="text-[0.6875rem] text-zinc-400">NYCT Major Felonies (12 Mo)</div>
                    <div className="text-base font-bold text-rose-400">
                      {safetyData.ttm_total_felonies.toLocaleString()}
                    </div>
                  </div>
                  <div className="space-y-1.5">
                    {safetyData.by_type_ttm.slice(0, 5).map((item) => {
                      const pct = safetyData.ttm_total_felonies
                        ? (item.count / safetyData.ttm_total_felonies) * 100
                        : 0
                      return (
                        <div key={item.type} className="space-y-0.5">
                          <div className="flex justify-between text-[0.6875rem]">
                            <span className="text-zinc-300">{item.type}</span>
                            <span className="text-zinc-200 font-semibold">
                              {item.count.toLocaleString()} ({pct.toFixed(0)}%)
                            </span>
                          </div>
                          <div className="w-full h-1.5 bg-zinc-800 rounded-full overflow-hidden">
                            <div className="h-full bg-rose-500" style={{ width: `${pct}%` }} />
                          </div>
                        </div>
                      )
                    })}
                  </div>
                </div>
              )}

              {liveAlertPins.length > 0 && (
                <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 space-y-1.5">
                  <div className="text-[0.6875rem] font-bold text-rose-300">
                    {liveAlertPins.length} Active Incident Pin{liveAlertPins.length > 1 ? 's' : ''} on Map (click to view)
                  </div>
                  {liveAlertPins.slice(0, 4).map((p, i) => (
                    <button
                      key={i}
                      type="button"
                      onClick={() => {
                        const match = liveAlerts.find((a, idx) => (a.id || `alert-${idx}`) === p.alertId)
                        if (match) {
                          setSelectedAlert({ ...match, id: p.alertId })
                          setActiveTab('alerts')
                        }
                      }}
                      className="w-full text-left text-[0.6875rem] text-zinc-200 hover:text-zinc-100 flex items-center justify-between gap-2 py-0.5 cursor-pointer"
                    >
                      <span className="truncate">
                        <span className="font-semibold text-zinc-100">{p.stationName}</span> ({p.routes.join(', ')})
                      </span>
                      <span className="text-[0.625rem] text-rose-300 shrink-0">View →</span>
                    </button>
                  ))}
                </div>
              )}

              {/* STATION SAFETY RANKING (OUT OF 10) */}
              <div className="p-3 rounded-xl bg-zinc-950/85 border border-zinc-800 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <div className="text-[0.6875rem] font-bold text-zinc-100">Station Safety Score (/10)</div>
                    <div className="text-[0.625rem] text-zinc-400">
                      Police/trackbed exposure, OTP, ADA &amp; live alerts
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setMapMode('safety')}
                    className={`px-2 py-1 rounded-md text-[0.625rem] font-semibold border cursor-pointer ${
                      mapMode === 'safety'
                        ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40'
                        : 'bg-zinc-900 text-zinc-300 border-zinc-700 hover:border-zinc-500'
                    }`}
                  >
                    {mapMode === 'safety' ? 'Safety Map On' : 'Show on Map'}
                  </button>
                </div>

                <div className="flex items-center gap-1.5">
                  <input
                    type="text"
                    value={safetyQuery}
                    onChange={(e) => setSafetyQuery(e.target.value)}
                    placeholder="Filter station (e.g. Bergen, Atlantic)..."
                    className="flex-1 bg-zinc-900 border border-zinc-700 rounded-lg px-2.5 py-1.5 text-[0.6875rem] text-zinc-100 placeholder-zinc-500 focus:outline-none focus:border-zinc-500"
                  />
                  <div className="inline-flex rounded-lg bg-zinc-900 border border-zinc-700 p-0.5 text-[0.625rem]">
                    <button
                      type="button"
                      onClick={() => setSafetySort('safest')}
                      className={`px-2 py-1 rounded-md font-semibold cursor-pointer ${
                        safetySort === 'safest' ? 'bg-emerald-500 text-zinc-950' : 'text-zinc-400'
                      }`}
                    >
                      Safest
                    </button>
                    <button
                      type="button"
                      onClick={() => setSafetySort('riskiest')}
                      className={`px-2 py-1 rounded-md font-semibold cursor-pointer ${
                        safetySort === 'riskiest' ? 'bg-rose-500 text-white' : 'text-zinc-400'
                      }`}
                    >
                      Watchlist
                    </button>
                  </div>
                </div>

                <div className="space-y-1.5 max-h-64 overflow-y-auto pr-0.5 tabular-nums">
                  {stationSafetyList
                    .filter((st) =>
                      !safetyQuery.trim()
                        ? true
                        : st.name.toLowerCase().includes(safetyQuery.trim().toLowerCase())
                    )
                    .sort((a, b) =>
                      safetySort === 'safest'
                        ? b.safetyScore - a.safetyScore
                        : a.safetyScore - b.safetyScore
                    )
                    .slice(0, 12)
                    .map((st) => {
                      const badgeTone =
                        st.safetyScore >= 8.0
                          ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40'
                          : st.safetyScore >= 6.2
                          ? 'bg-amber-500/15 text-amber-300 border-amber-500/40'
                          : 'bg-rose-500/15 text-rose-300 border-rose-500/40'
                      return (
                        <button
                          key={st.id}
                          type="button"
                          onClick={() => {
                            setSelectedStation(st)
                            setMapMode('safety')
                          }}
                          className="w-full text-left p-2 rounded-lg bg-zinc-900/70 border border-zinc-800 hover:border-zinc-600 flex items-center justify-between gap-2 cursor-pointer"
                        >
                          <div className="min-w-0">
                            <div className="text-xs font-semibold text-zinc-100 truncate flex items-center gap-1.5">
                              {st.name}
                              {st.hasLiveIncident && (
                                <span className="px-1 py-0.2 rounded bg-rose-500/20 text-rose-300 text-[0.5625rem] font-bold">
                                  LIVE
                                </span>
                              )}
                            </div>
                            <div className="text-[0.625rem] text-zinc-400 flex items-center gap-1.5 mt-0.5">
                              <span>{st.routes.join(' ')}</span>
                              <span>•</span>
                              <span>{Math.round(st.avgOtp * 100)}% OTP</span>
                              {st.ada && <span>• ADA</span>}
                            </div>
                          </div>
                          <span
                            className={`shrink-0 px-2 py-0.5 rounded-md border text-xs font-bold ${badgeTone}`}
                          >
                            {st.safetyScore}/10
                          </span>
                        </button>
                      )
                    })}
                </div>
              </div>

              <div className="space-y-1.5 tabular-nums">
                <div className="text-[0.6875rem] font-semibold text-zinc-300">
                  Most Police &amp; Trackbed Disruptions by Line (TTM)
                </div>
                {[...subwayData.lines]
                  .sort((a, b) => b.police_medical_delays - a.police_medical_delays)
                  .slice(0, 10)
                  .map((l) => (
                    <div
                      key={l.line}
                      onClick={() => handleSelectLine(l.line)}
                      className="p-2 rounded-lg bg-zinc-950/70 border border-zinc-800/90 hover:border-zinc-600 cursor-pointer flex items-center justify-between gap-2"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <SubwayBullet line={l.line} size="sm" />
                        <span className="text-xs font-medium text-zinc-100 truncate">{l.name}</span>
                      </div>
                      <div className="text-right shrink-0">
                        <div className="text-xs font-bold text-rose-400">
                          {l.police_medical_delays.toLocaleString()}
                        </div>
                        <div className="text-[0.625rem] text-zinc-400">
                          {l.maj_trackbed_police} major incidents
                        </div>
                      </div>
                    </div>
                  ))}
              </div>
            </div>
          )}

          {/* TAB 4: DEDICATED DATA TAB */}
          {activeTab === 'data' && (
            <div className="flex-1 overflow-y-auto p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h2 className="text-xs font-bold text-zinc-100">All Lines Ranked</h2>
                  <p className="text-[0.625rem] text-zinc-400">Est. ~450 riders/train, ~$7 lost time/trip</p>
                </div>
                <select
                  value={dataSort}
                  onChange={(e) => setDataSort(e.target.value)}
                  className="bg-zinc-950 border border-zinc-700 rounded-lg px-2 py-1 text-[0.6875rem] text-zinc-200"
                >
                  <option value="ttm_delays">Sort: Most Delayed</option>
                  <option value="otp_pct">Sort: Worst On-Time %</option>
                  <option value="planned_row_delays">Sort: Track Work</option>
                  <option value="ttm_major_incidents">Sort: Breakdowns</option>
                </select>
              </div>

              <div className="space-y-1.5 tabular-nums">
                {sortedDataLines.map((l, idx) => {
                  const dailyRiders = Math.round((l.ttm_delays / 365) * RIDERS_PER_TRAIN)
                  const dailyCost = dailyRiders * COST_PER_RIDER_DELAY
                  return (
                    <div
                      key={l.line}
                      onClick={() => handleSelectLine(l.line)}
                      className="p-2.5 rounded-lg bg-zinc-950/70 border border-zinc-800/90 hover:border-zinc-600 cursor-pointer transition flex items-center justify-between gap-2"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className="text-[0.625rem] text-zinc-500 w-4">{idx + 1}.</span>
                        <SubwayBullet line={l.line} size="sm" />
                        <div className="min-w-0">
                          <div className="text-xs font-semibold text-zinc-100 truncate">{l.name}</div>
                          <div className="text-[0.6875rem] text-zinc-400">
                            ~{fmtCompact(dailyRiders)} late/day • {fmtMoney(dailyCost)}/day
                          </div>
                        </div>
                      </div>
                      <div className="text-right shrink-0">
                        <div className="text-xs font-bold text-rose-400">{l.ttm_delays.toLocaleString()}</div>
                        <div className="text-[0.625rem] text-amber-300">{(l.otp_pct * 100).toFixed(0)}% on time</div>
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>
          )}

          {/* TAB 5: LIVE ALERTS & TRAIN BUNCHING */}
          {activeTab === 'alerts' && (
            <div className="flex-1 overflow-y-auto p-4 space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-xs font-bold text-zinc-100">Live MTA Feed</h2>
                  <p className="text-[0.625rem] text-zinc-400">
                    {liveTrains.length > 0 ? `${liveTrains.length} trains live` : 'Alerts'} • {trainsUpdated || alertsUpdated}
                  </p>
                </div>
                <button
                  onClick={refreshLiveAlerts}
                  disabled={alertsLoading}
                  className="px-2.5 py-1 rounded-lg text-xs font-medium bg-zinc-800 hover:bg-zinc-700 text-zinc-200 inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${alertsLoading ? 'animate-spin' : ''}`} />
                  Refresh
                </button>
              </div>

              {trainWarnings.length > 0 && (
                <div className="p-2.5 rounded-lg bg-amber-500/10 border border-amber-500/30 space-y-1">
                  <div className="text-[0.6875rem] font-bold text-amber-300">Live Bunching Detected (click line)</div>
                  {trainWarnings.slice(0, 4).map((w, i) => (
                    <button
                      key={i}
                      type="button"
                      onClick={() => {
                        setSelectedAlert(null)
                        handleSelectLine(w.route)
                      }}
                      className="w-full text-left text-[0.6875rem] text-zinc-200 hover:text-zinc-100 flex items-center justify-between gap-2 py-0.5 cursor-pointer"
                    >
                      <span className="flex items-center gap-1.5 min-w-0">
                        <SubwayBullet line={w.route} size="sm" />
                        <span className="truncate">{w.detail}</span>
                      </span>
                      <span className="text-[0.625rem] text-amber-300 shrink-0">Locate →</span>
                    </button>
                  ))}
                </div>
              )}

              {selectedAlert && (
                <div className="p-3 rounded-xl bg-amber-500/15 border-2 border-amber-400/70 space-y-2 shadow-lg">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[0.625rem] font-bold uppercase tracking-wider text-amber-300">
                      Selected Alert • Highlighted on Map
                    </span>
                    <button
                      type="button"
                      onClick={() => setSelectedAlert(null)}
                      className="text-[0.625rem] px-2 py-0.5 rounded bg-zinc-900/90 text-zinc-300 hover:text-zinc-100 border border-zinc-700 cursor-pointer"
                    >
                      Clear
                    </button>
                  </div>
                  <div className="flex flex-wrap items-center gap-1">
                    {selectedAlert.routes.map((r) => (
                      <SubwayBullet key={r} line={r} size="sm" onClick={() => handleSelectLine(r)} />
                    ))}
                    <span className="ml-auto text-[0.625rem] font-semibold px-1.5 py-0.5 rounded bg-amber-400 text-zinc-950">
                      {formatAlertEffect(selectedAlert.effect, selectedAlert.header)}
                    </span>
                  </div>
                  <p className="text-xs font-medium text-zinc-100 leading-relaxed">
                    {selectedAlert.header}
                  </p>
                  {selectedAlert.description && selectedAlert.description !== selectedAlert.header && (
                    <p className="text-[0.6875rem] text-zinc-300 leading-relaxed border-t border-amber-400/20 pt-1.5">
                      {selectedAlert.description}
                    </p>
                  )}
                  {(() => {
                    const matched = liveAlertPins.filter((p) => p.alertId === selectedAlert.id)
                    if (!matched.length) return null
                    return (
                      <div className="text-[0.625rem] text-amber-200 pt-1">
                        Pinned station{matched.length > 1 ? 's' : ''}:{' '}
                        <span className="font-semibold text-zinc-100">
                          {matched.map((m) => m.stationName).join(', ')}
                        </span>
                      </div>
                    )
                  })()}
                </div>
              )}

              {filteredAlerts.length === 0 ? (
                <div className="text-xs text-zinc-400 py-8 text-center">
                  No active alerts right now for this line.
                </div>
              ) : (
                filteredAlerts.map((a, idx) => {
                  const alertId = a.id || `alert-${idx}`
                  const isSelected = selectedAlert?.id === alertId
                  const pinCount = liveAlertPins.filter((p) => p.alertId === alertId).length
                  return (
                    <button
                      key={alertId}
                      type="button"
                      onClick={() =>
                        setSelectedAlert(isSelected ? null : { ...a, id: alertId })
                      }
                      className={`w-full text-left p-3 rounded-lg border space-y-1.5 transition cursor-pointer ${
                        isSelected
                          ? 'bg-amber-500/10 border-amber-400 ring-1 ring-amber-400/50'
                          : 'bg-zinc-950/70 border-zinc-800 hover:border-zinc-600'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex flex-wrap gap-1">
                          {a.routes.slice(0, 8).map((r) => (
                            <SubwayBullet key={r} line={r} size="sm" />
                          ))}
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          {pinCount > 0 && (
                            <span className="text-[0.625rem] px-1.5 py-0.5 rounded bg-sky-500/15 text-sky-300">
                              On map
                            </span>
                          )}
                          <span className="text-[0.625rem] font-medium px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-300">
                            {formatAlertEffect(a.effect, a.header)}
                          </span>
                        </div>
                      </div>
                      <p className="text-xs text-zinc-300 leading-relaxed">{a.header}</p>
                    </button>
                  )
                })
              )}
            </div>
          )}

          {/* TAB 6: LIVE CITI BIKE & E-BIKE CONFIDENCE */}
          {activeTab === 'bikes' && (
            <div className="flex-1 overflow-y-auto p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h2 className="text-xs font-bold text-zinc-100 flex items-center gap-1.5">
                    <Bike className="w-4 h-4 text-emerald-400" />
                    Citi Bike E-Bike Confidence
                  </h2>
                  <p className="text-[0.625rem] text-zinc-400 mt-0.5">
                    Shows hidden <span className="text-zinc-200 font-medium">disabled bikes</span> count from live GBFS{bikesUpdated ? ` • ${bikesUpdated}` : ''}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={loadCitiBike}
                  disabled={bikesLoading}
                  className="px-2.5 py-1 rounded-lg text-xs font-medium bg-zinc-800 hover:bg-zinc-700 text-zinc-200 inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${bikesLoading ? 'animate-spin' : ''}`} />
                  Refresh
                </button>
              </div>

              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    if (!navigator.geolocation) return
                    navigator.geolocation.getCurrentPosition((pos) => {
                      setBikeCenter({
                        label: 'My Location',
                        lat: pos.coords.latitude,
                        lon: pos.coords.longitude,
                      })
                    })
                  }}
                  className="px-2.5 py-1 rounded-lg text-[0.6875rem] font-semibold bg-emerald-500/15 text-emerald-300 border border-emerald-500/40 hover:bg-emerald-500/25 cursor-pointer"
                >
                  Near Me (GPS)
                </button>
                {[
                  { label: 'LIU Brooklyn', lat: 40.6908, lon: -73.9806 },
                  { label: 'Prospect Hts', lat: 40.6775, lon: -73.9685 },
                  { label: 'Barclays', lat: 40.6836, lon: -73.9776 },
                  { label: 'Union Sq', lat: 40.7359, lon: -73.9911 },
                ].map((loc) => (
                  <button
                    key={loc.label}
                    type="button"
                    onClick={() => {
                      setBikeCenter(loc)
                      setSelectedBikeDock(null)
                    }}
                    className={`px-2 py-1 rounded-lg text-[0.6875rem] border cursor-pointer ${
                      bikeCenter.label === loc.label
                        ? 'bg-zinc-100 text-zinc-950 border-zinc-100 font-semibold'
                        : 'bg-zinc-900 text-zinc-300 border-zinc-800 hover:border-zinc-600'
                    }`}
                  >
                    {loc.label}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={bikeQuery}
                  onChange={(e) => setBikeQuery(e.target.value)}
                  placeholder="Search dock (e.g. Willoughby, Bergen)..."
                  className="flex-1 bg-zinc-900 border border-zinc-700 rounded-lg px-2.5 py-1.5 text-[0.6875rem] text-zinc-100 placeholder-zinc-500 focus:outline-none focus:border-zinc-500"
                />
                <button
                  type="button"
                  onClick={() => setBikeSort((s) => (s === 'closest' ? 'ranked' : 'closest'))}
                  className="px-2 py-1.5 rounded-lg text-[0.6875rem] font-medium bg-zinc-900 text-zinc-200 border border-zinc-700 hover:border-zinc-500 shrink-0 cursor-pointer"
                >
                  {bikeSort === 'closest' ? 'Sort: Closest' : 'Sort: Top Ranked'}
                </button>
                <button
                  type="button"
                  onClick={() => setEbikesOnly((v) => !v)}
                  className={`px-2.5 py-1.5 rounded-lg text-[0.6875rem] font-semibold border shrink-0 cursor-pointer ${
                    ebikesOnly
                      ? 'bg-emerald-500 text-zinc-950 border-emerald-500'
                      : 'bg-zinc-900 text-zinc-300 border-zinc-700'
                  }`}
                >
                  {ebikesOnly ? 'E-Bikes Only' : 'All Docks'}
                </button>
              </div>

              {bikesLoading && bikeDocks.length === 0 ? (
                <div className="text-xs text-zinc-400 py-8 text-center">
                  Loading live Citi Bike docks...
                </div>
              ) : nearbyBikeDocks.length === 0 ? (
                <div className="text-xs text-zinc-400 py-8 text-center">
                  No matching docks with e-bikes nearby. Try &ldquo;All Docks&rdquo; or another area.
                </div>
              ) : (
                <div className="space-y-2 tabular-nums">
                  {nearbyBikeDocks.map((dock) => {
                    const isHigh = dock.renting === 1 && dock.ebikes >= 2 && dock.disabled <= 2
                    const isWarn = dock.renting === 1 && dock.ebikes >= 1 && !isHigh
                    const isSelected = selectedBikeDock?.id === dock.id
                    const walkMins = Math.max(1, Math.round(dock.distMeters / 80))
                    const badge = isHigh
                      ? { text: 'High Confidence', cls: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40' }
                      : isWarn
                      ? { text: 'Check Dock', cls: 'bg-amber-500/15 text-amber-300 border-amber-500/40' }
                      : { text: dock.renting === 0 ? 'Offline' : '0 E-Bikes', cls: 'bg-rose-500/15 text-rose-300 border-rose-500/40' }

                    return (
                      <button
                        key={dock.id}
                        type="button"
                        onClick={() => setSelectedBikeDock(dock)}
                        className={`w-full text-left p-3 rounded-xl border space-y-1.5 transition cursor-pointer ${
                          isSelected
                            ? 'bg-emerald-500/10 border-emerald-400 ring-1 ring-emerald-400/50'
                            : 'bg-zinc-950/75 border-zinc-800 hover:border-zinc-600'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="text-xs font-semibold text-zinc-100 truncate">{dock.name}</div>
                            <div className="text-[0.625rem] text-zinc-400">
                              {dock.distMeters}m (~{walkMins} min walk)
                            </div>
                          </div>
                          <span className={`shrink-0 text-[0.625rem] font-semibold px-2 py-0.5 rounded-md border ${badge.cls}`}>
                            {badge.text}
                          </span>
                        </div>
                        <div className="flex flex-wrap items-center gap-3 text-[0.6875rem] pt-0.5">
                          <span className="font-bold text-emerald-400">{dock.ebikes} e-bike{dock.ebikes === 1 ? '' : 's'}</span>
                          <span className="text-zinc-400">{dock.bikes} total</span>
                          <span className="text-zinc-400">{dock.docks} open docks</span>
                          <span className={dock.disabled > 0 ? 'text-rose-400 font-semibold' : 'text-zinc-500'}>
                            {dock.disabled} disabled
                          </span>
                          <span className="ml-auto text-[0.625rem] font-bold text-sky-300">
                            {dock.dockRank}/10
                          </span>
                        </div>
                        {(dock.turnover > 0 || dock.ebikeSittingMins >= 10) && (
                          <div className="text-[0.625rem] text-zinc-400 flex flex-wrap gap-2 border-t border-zinc-800/80 pt-1">
                            {dock.turnover > 0 && (
                              <span>
                                Observed: <strong className="text-zinc-200">{dock.taken} taken</strong> •{' '}
                                <strong className="text-zinc-200">{dock.returned} returned</strong>
                              </span>
                            )}
                            {dock.ebikeSittingMins >= 10 && dock.ebikes > 0 && (
                              <span className={dock.ebikes === 1 && dock.ebikeSittingMins >= 45 ? 'text-amber-300 font-semibold' : ''}>
                                • E-bike sitting ~{dock.ebikeSittingMins}m
                              </span>
                            )}
                          </div>
                        )}
                      </button>
                    )
                  })}
                </div>
              )}
            </div>
          )}

          {/* TAB 7: NYC COMMUTER PASSPORT & LEVEL SYSTEM */}
          {activeTab === 'passport' && (
            <div className="flex-1 overflow-y-auto p-4 space-y-3">
              <div className="p-3.5 rounded-xl bg-gradient-to-br from-emerald-500/15 via-zinc-950 to-zinc-950 border border-emerald-500/35 space-y-2.5">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="text-[0.625rem] font-bold uppercase tracking-wider text-emerald-300">
                      NYC Rider Rank • Level {passportStats.current.level}
                    </div>
                    <div className="text-lg font-bold text-zinc-100 flex items-center gap-1.5">
                      <Award className="w-4 h-4 text-emerald-400" />
                      {passportStats.current.title}
                    </div>
                  </div>
                  <div className="text-right tabular-nums">
                    <div className="text-base font-bold text-emerald-300">{passportStats.xp} XP</div>
                    <div className="text-[0.625rem] text-zinc-400">
                      {passportStats.visitedSet.size}/{stationsData.length} stations
                    </div>
                  </div>
                </div>
                <div className="h-2 w-full rounded-full bg-zinc-800 overflow-hidden">
                  <div
                    className="h-full bg-emerald-400 transition-all duration-500"
                    style={{ width: `${passportStats.pct}%` }}
                  />
                </div>
                <div className="text-[0.625rem] text-zinc-400 flex justify-between">
                  <span>Stamp stations (+25 XP) • Check lines (+10 XP)</span>
                  {passportStats.current.level < 5 && (
                    <span>Next: {passportStats.current.next} XP</span>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-3 gap-1.5">
                {passportStats.badges.map((b) => (
                  <div
                    key={b.id}
                    className={`p-2 rounded-lg border text-center text-[0.625rem] font-semibold ${
                      b.unlocked
                        ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                        : 'bg-zinc-950/60 border-zinc-800 text-zinc-500'
                    }`}
                  >
                    {b.unlocked ? '★ ' : ''}
                    {b.label}
                  </div>
                ))}
              </div>

              <div className="space-y-2">
                <div className="text-[0.6875rem] font-semibold text-zinc-200">
                  472-Station Passport (Stamp where you&apos;ve ridden)
                </div>
                <input
                  type="text"
                  value={passportQuery}
                  onChange={(e) => setPassportQuery(e.target.value)}
                  placeholder="Search station (e.g. Bergen, Grand Army, 14 St)..."
                  className="w-full bg-zinc-900 border border-zinc-700 rounded-lg px-2.5 py-1.5 text-[0.6875rem] text-zinc-100 placeholder-zinc-500 focus:outline-none focus:border-zinc-500"
                />
                <div className="space-y-1.5 max-h-72 overflow-y-auto pr-0.5">
                  {stationsData
                    .filter((st) =>
                      !passportQuery.trim()
                        ? true
                        : st.name.toLowerCase().includes(passportQuery.trim().toLowerCase())
                    )
                    .slice(0, 20)
                    .map((st) => {
                      const stamped = passportStats.visitedSet.has(st.id)
                      return (
                        <div
                          key={st.id}
                          className="p-2 rounded-lg bg-zinc-950/75 border border-zinc-800 flex items-center justify-between gap-2"
                        >
                          <button
                            type="button"
                            onClick={() => setSelectedStation(st)}
                            className="text-left min-w-0 flex-1 cursor-pointer"
                          >
                            <div className="text-xs font-semibold text-zinc-100 truncate">{st.name}</div>
                            <div className="text-[0.625rem] text-zinc-400">
                              {st.routes.join(' ')} • {st.borough || 'NYC'}
                            </div>
                          </button>
                          <button
                            type="button"
                            onClick={() => toggleStationStamp(st.id)}
                            className={`shrink-0 px-2.5 py-1 rounded-md text-[0.625rem] font-bold border cursor-pointer ${
                              stamped
                                ? 'bg-emerald-500 text-zinc-950 border-emerald-500'
                                : 'bg-zinc-900 text-zinc-300 border-zinc-700 hover:border-emerald-400'
                            }`}
                          >
                            {stamped ? 'Stamped ✓' : '+25 XP'}
                          </button>
                        </div>
                      )
                    })}
                </div>
              </div>
            </div>
          )}

          {/* Creator Credit Footer */}
          <div className="shrink-0 border-t border-zinc-800 bg-zinc-950/85 px-4 py-2 flex items-center justify-between text-[0.6875rem] text-zinc-400">
            <span>Built by <strong className="text-zinc-200 font-semibold">Drevic</strong> — custom web apps</span>
            <a
              href="https://drevic.com?ref=nycsubway"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 font-semibold text-emerald-400 hover:underline"
            >
              drevic.com
              <ArrowUpRight className="w-3 h-3" />
            </a>
          </div>
        </aside>
      )}

      {/* BOTTOM STATION SEARCH + LINE SELECTOR (desktop; mobile has it in the sheet) */}
      {!isMobile && (
        <div className={`fx-rise fx-d3 absolute bottom-3 left-3 ${drawerOpen ? 'right-[410px]' : 'right-3'} z-[1000] pointer-events-none flex flex-nowrap items-center gap-2`}>
          {stationFinder(false)}
          <div className="pointer-events-auto no-scrollbar fade-x min-w-0 flex items-center gap-1.5 bg-[var(--nn-surface)]/95 backdrop-blur-md border border-zinc-800 rounded-xl px-3 py-2 shadow-xl overflow-x-auto">
            {lineButtons(false)}
          </div>
        </div>
      )}

      {/* ABOUT / METHODOLOGY */}
      {showAbout && <AboutModal onClose={() => setShowAbout(false)} />}

      {/* FULL SYSTEM DATA TABLE MODAL */}
      {showTableModal && (
        <DataTableModal
          lines={subwayData.lines}
          onClose={() => setShowTableModal(false)}
          onSelectLine={handleSelectLine}
        />
      )}
    </div>
  )
}
