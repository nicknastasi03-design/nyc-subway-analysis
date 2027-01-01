import React, { useMemo, useState, useCallback, useEffect, useRef } from 'react'
import {
  ArrowUpRight,
  Award,
  Bike,
  Check,
  ChevronLeft,
  ChevronRight,
  Download,
  Info,
  RefreshCw,
  Search,
  ShieldAlert,
  Star, Share,
  Table2,
  Wrench,
} from 'lucide-react'
import AboutModal from './components/AboutModal'
import FAQ from './faq.json'
import SubwayMap from './components/SubwayMap'
import SubwayBullet from './components/SubwayBullet'
import Sparkline from './components/Sparkline'
import DataTableModal from './components/DataTableModal'

// Transparent everyday-impact assumptions:
// ~450 riders aboard per delayed train; ~12 min avg delay at ~$35/hr NYC median time value (~$7/rider-trip)
const RIDERS_PER_TRAIN = 450

const LINE_KEYS = ['1', '2', '3', '4', '5', '6', '7', 'A', 'C', 'E', 'B', 'D', 'F', 'M', 'G', 'JZ', 'L', 'N', 'Q', 'R']
const SHUTTLES = ['S 42nd', 'S Fkln', 'S Rock']
const lineName = (l) => ({ JZ: 'J/Z', 'S 42nd': '42 St shuttle', 'S Fkln': 'Franklin Av shuttle', 'S Rock': 'Rockaway shuttle' })[l] || l
const listNames = (ls) => ls.length < 2 ? ls.map(lineName).join('') : `${ls.slice(0, -1).map(lineName).join(', ')} and ${lineName(ls.at(-1))}`
const PLACES = [
  { id: 'alerts', label: 'Live' },
  { id: 'line', label: 'Line' },
  { id: 'safety', label: 'Safety' },
  { id: 'bikes', label: 'Citi Bike' },
  { id: 'passport', label: 'Passport' },
  { id: 'data', label: 'Data' },
  { id: 'fixes', label: 'Fixes' },
]
const sharedPlace = () => {
  if (typeof window === 'undefined') return null
  const wanted = new URLSearchParams(window.location.search).get('tab') || window.location.hash.slice(1)
  return PLACES.some((p) => p.id === wanted) ? wanted : null
}
const calm = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
const bringIntoView = (ref) => requestAnimationFrame(() => ref.current?.scrollIntoView({ block: 'start', behavior: calm() ? 'auto' : 'smooth' }))

const SIBLING_APPS = [
  { href: 'https://nycnow.app/airport', label: 'Airport', desc: 'Fastest way to JFK / LGA / EWR', dot: 'bg-sky-400' },
  { href: 'https://nycnow.app/night', label: 'Late Night', desc: 'Get home 10 PM to 5 AM: trains + Citi Bike', dot: 'bg-amber-400' },
  { href: 'https://nycnow.app/bikes', label: 'Bike Finder', desc: 'Which bike dock to walk to', dot: 'bg-emerald-400' },
  { href: 'https://nycnow.app/crowd', label: 'Crowds', desc: 'Street fairs, parades & closures today', dot: 'bg-amber-400' },
  { href: 'https://nycnow.app/pitstop', label: 'Pitstop', desc: 'Open bathrooms & LinkNYC Wi-Fi', dot: 'bg-sky-300' },
  { href: 'https://nycnow.app/park', label: 'ParkWatch', desc: 'Filming, street closures & parking rules', dot: 'bg-emerald-400' },
  { href: 'https://nycnow.app/food', label: 'FoodSafe', desc: 'Restaurant health inspections', dot: 'bg-emerald-400' },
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
    const words = e.toLowerCase().replace(/_/g, ' ')
    return words.charAt(0).toUpperCase() + words.slice(1)
  }
  const h = header.toLowerCase()
  if (/police|nypd|investigation|unauthorized/.test(h)) return 'Police / NYPD'
  if (/medical|sick/.test(h)) return 'Medical'
  if (/skip|no .* bound|bypass/.test(h)) return 'Skipped stops'
  if (/mechanical|brake|door/.test(h)) return 'Mechanical'
  if (/signal/.test(h)) return 'Signal issue'
  if (/switch/.test(h)) return 'Switch issue'
  if (/local|express|reroute|via the/.test(h)) return 'Service change'
  if (/delay|slower/.test(h)) return 'Delays'
  return 'Service alert'
}

function normalizeStationText(s) {
  return (s || '')
    .toLowerCase()
    .replace(/[^a-z0-9 ]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

const latestMonth = (d) => d.data_window_ttm.split(' - ')[1]

// The MTA feed's route ids differ from ours for the shuttles, and express service has its own id.
const ALERT_ROUTES = { JZ: ['J', 'Z'], 'S 42nd': ['GS'], 'S Fkln': ['FS'], 'S Rock': ['H'], 6: ['6', '6X'], 7: ['7', '7X'], F: ['F', 'FX'] }

function lineHasAlert(a, line) {
  return (ALERT_ROUTES[line] || [line]).some((r) => a.routes.includes(r))
}

// Alerts the MTA marks as in effect at this moment, delays first. The feed also holds future and ended work.
function activeAlerts(feed, now = Date.now() / 1000) {
  return (feed.entity || [])
    .filter((ent) => {
      const periods = ent.alert?.active_period || []
      return !periods.length || periods.some((p) => (p.start || 0) <= now && (!p.end || p.end > now))
    })
    .map((ent) => {
      const alert = ent.alert || {}
      const tr = (alert.header_text?.translation || []).find((t) => t.language?.startsWith('en'))
      return {
        id: ent.id,
        routes: Array.from(new Set((alert.informed_entity || []).map((i) => i.route_id).filter(Boolean))),
        effect: alert['transit_realtime.mercury_alert']?.alert_type || alert.effect || '',
        cause: alert.cause || '',
        header: (tr?.text || '').slice(0, 280),
      }
    })
    .filter((a) => a.header || a.routes.length)
    .sort((a, b) => /delay/i.test(b.effect) - /delay/i.test(a.effect))
}

function getCommuterVerdict(otp, alertCount) {
  if (alertCount === null) {
    return {
      status: 'Live alerts not loaded',
      tone: '',
      advice: `This line ran on time ${Math.round(otp * 100)}% of the time over 12 months. Check the MTA for delays right now.`,
    }
  }
  if (alertCount > 0 && otp < 0.78) {
    return {
      status: 'Expect delays, leave early',
      tone: 'is-warn',
      advice: `There ${alertCount === 1 ? 'is 1 active alert' : `are ${alertCount} active alerts`} right now, and this line only runs on time ${Math.round(otp * 100)}% of the time. Budget 10 to 15 minutes extra.`,
    }
  }
  if (alertCount > 0) {
    return {
      status: 'Active service alert',
      tone: 'is-warn',
      advice: `${alertCount} active MTA alert${alertCount > 1 ? 's' : ''} right now. Check the Live tab before heading down to the platform.`,
    }
  }
  if (otp < 0.76) {
    return {
      status: 'Chronically slow line',
      tone: '',
      advice: `No active alerts right now, but historically ~${Math.round((1 - otp) * 100)}% of trips are delayed. Budget +8 min on tight commutes.`,
    }
  }
  return {
    status: 'Good to ride',
    tone: '',
    advice: `No active alerts right now and solid ${Math.round(otp * 100)}% on-time reliability.`,
  }
}

function getCommuterGrade(otp) {
  if (otp >= 0.90) return 'A'
  if (otp >= 0.84) return 'B'
  if (otp >= 0.78) return 'C'
  if (otp >= 0.73) return 'D'
  return 'F'
}

// Time-based count-up (never scroll-scrubbed; skipped for reduced motion).
function useCountUp(target, ms = 300) {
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

// A station's routes as the line keys used here: J and Z share one record, and "S" is one of three shuttles.
function lineKeys(st) {
  return st.routes.map((r) => r === 'J' || r === 'Z' ? 'JZ' : r !== 'S' ? r : st.lat > 40.72 ? 'S 42nd' : st.lat > 40.65 ? 'S Fkln' : 'S Rock')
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
  const [activeTab, setActiveTab] = useState(() => sharedPlace() || 'alerts')
  const [mapMode, setMapMode] = useState('delays') // 'delays' | 'downtime' | 'otp' | 'safety' | 'official'
  const [showStations, setShowStations] = useState(true)
  const [fixPinsChoice, setShowFixes] = useState(null) // null: pins show on the Fixes tab only
  const [showTrains, setShowTrains] = useState(true)
  const [liveTrains, setLiveTrains] = useState([])
  const [trainWarnings, setTrainWarnings] = useState([])
  const [trainsUpdated, setTrainsUpdated] = useState('')
  const showFixes = fixPinsChoice ?? activeTab === 'fixes'
  const topRef = useRef(null)
  const mapSecRef = useRef(null)
  const sheetRef = useRef(null)
  const pickedRef = useRef(null)
  const [activeFixes, setActiveFixes] = useState({})
  const [showTableModal, setShowTableModal] = useState(false)
  const [dataSort, setDataSort] = useState('ttm_delays')
  const [liveAlerts, setLiveAlerts] = useState([])
  const [alertsState, setAlertsState] = useState('loading') // 'loading' | 'ok' | 'error'
  const [selectedAlert, setSelectedAlert] = useState(null)
  const [safetyQuery, setSafetyQuery] = useState('')
  const [safetySort, setSafetySort] = useState('safest') // 'safest' | 'riskiest'
  const [alertsLoading, setAlertsLoading] = useState(false)
  const [alertsUpdated, setAlertsUpdated] = useState('Loading alerts')
  const [bikeDocks, setBikeDocks] = useState([])
  const [bikesLoading, setBikesLoading] = useState(false)
  const [bikesUpdated, setBikesUpdated] = useState('')
  const [bikesFailed, setBikesFailed] = useState(false)
  const [bikeSpot, setBikeSpot] = useState(null) // the visitor's own position, when they ask for it
  const [bikeSpotMsg, setBikeSpotMsg] = useState('')
  const [selectedBikeDock, setSelectedBikeDock] = useState(null)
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
      { level: 3, title: 'Express rider', min: 300, next: 650 },
      { level: 4, title: 'Borough boss', min: 650, next: 1200 },
      { level: 5, title: 'Transit mayor', min: 1200, next: 1200 },
    ]
    const current = [...tiers].reverse().find((t) => xp >= t.min) || tiers[0]
    const pct =
      current.level === 5
        ? 100
        : Math.min(100, Math.round(((xp - current.min) / (current.next - current.min)) * 100))
    const visitedSet = new Set(passport.visitedStations || [])
    const badges = [
      { id: 'first', label: 'First stamp', unlocked: visitedSet.size >= 1 },
      { id: 'lines', label: 'Line scout (3+)', unlocked: (passport.checkedLines?.length || 0) >= 3 },
      { id: 'bikes', label: 'E-bike pro', unlocked: !!passport.exploredBikes },
      { id: 'safety', label: 'Safety spotter', unlocked: !!passport.exploredSafety },
      { id: 'explorer', label: '10 stations', unlocked: visitedSet.size >= 10 },
      { id: 'legend', label: '25 stations', unlocked: visitedSet.size >= 25 },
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
        simDelays: newDelays,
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
      setSelectedStation((st) => (st && !lineKeys(st).includes(line) ? null : st))
      setActiveTab('line')
      setPassport((prev) => {
        const list = prev.checkedLines || []
        return list.includes(line) ? prev : { ...prev, checkedLines: [...list, line] }
      })
    }
  }, [])

  const handleSelectFix = useCallback((fx) => {
    setSelectedFix(fx)
    setActiveTab('fixes')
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

  const refreshLiveAlerts = useCallback(async () => {
    setAlertsLoading(true)
    try {
      const res = await fetch(`${import.meta.env.BASE_URL}api/mta-alerts`, { cache: 'no-store' })
      if (!res.ok) throw new Error('Feed error')
      setLiveAlerts(activeAlerts(await res.json()))
      setAlertsState('ok')
      setAlertsUpdated(new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit', timeZone: 'America/New_York' }))
    } catch {
      setLiveAlerts([])
      setAlertsState('error')
      setAlertsUpdated('Alerts did not load')
    } finally {
      setAlertsLoading(false)
    }
  }, [])

  // Load alerts on arrival, then every two minutes.
  useEffect(() => {
    refreshLiveAlerts()
    const id = setInterval(refreshLiveAlerts, 120000)
    return () => clearInterval(id)
  }, [refreshLiveAlerts])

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

  const onSelectBikeDock = useCallback((dock) => setSelectedBikeDock(dock), [])
  const onSelectAlert = useCallback((pin) => {
    const match = liveAlerts.find((a, idx) => (a.id || `alert-${idx}`) === pin.alertId)
    if (match) {
      setSelectedAlert({ ...match, id: pin.alertId })
      setActiveTab('alerts')
    }
  }, [liveAlerts])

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
    ? liveAlerts.filter((a) => lineHasAlert(a, selectedLine))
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
          setTrainsUpdated(new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit', timeZone: 'America/New_York' }))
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
      const res = await fetch(`${import.meta.env.BASE_URL}api/citibike`).catch(() => null)
      if (res?.ok && res.headers.get('content-type')?.includes('json')) {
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
          list = (infoJson?.data?.stations || []).filter((info) => statusMap.get(info.station_id)?.is_installed).map((info) => {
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
        setBikesUpdated(new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit', timeZone: 'America/New_York' }))
        setBikesFailed(false)
      } else {
        setBikesFailed(true)
      }
    } catch {
      setBikesFailed(true)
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

  // Bikes near one station (or near you). Choosing between docks is Bike Finder's job, at nycnow.app/bikes.
  const bikeStation = selectedStation || myCommute?.station || null
  const bikeSpotLat = bikeSpot?.lat ?? bikeStation?.lat
  const bikeSpotLon = bikeSpot?.lon ?? bikeStation?.lon
  const bikeCenter = useMemo(
    () => (bikeSpotLat == null ? null : { lat: bikeSpotLat, lon: bikeSpotLon }),
    [bikeSpotLat, bikeSpotLon]
  )
  const bikePlace = bikeSpot ? 'you' : bikeStation?.name || ''
  useEffect(() => { setBikeSpot(null); setSelectedBikeDock(null) }, [selectedStation])
  // Older versions kept a log of dock counts in this browser. Nothing uses it now.
  useEffect(() => { try { localStorage.removeItem('nyc_citibike_history_v1') } catch { /* storage is off */ } }, [])
  const locateBikes = () => {
    if (!navigator.geolocation) { setBikeSpotMsg("Location isn't available here."); return }
    setBikeSpotMsg('Finding you')
    navigator.geolocation.getCurrentPosition(
      (pos) => { setBikeSpotMsg(''); setSelectedBikeDock(null); setBikeSpot({ lat: pos.coords.latitude, lon: pos.coords.longitude }) },
      () => setBikeSpotMsg("Couldn't get your location. Search for a station instead."),
      { timeout: 10000, maximumAge: 60000 }
    )
  }
  const bikeFinderUrl = bikeCenter && !bikeSpot
    ? `https://nycnow.app/bikes#at=${bikeCenter.lat.toFixed(5)},${bikeCenter.lon.toFixed(5)},${encodeURIComponent(bikePlace.slice(0, 60))}`
    : 'https://nycnow.app/bikes'

  const nearbyBikeDocks = useMemo(() => {
    if (!bikeCenter) return []
    const cosLat = Math.cos((bikeCenter.lat * Math.PI) / 180)
    return bikeDocks
      .map((d) => ({ ...d, distMeters: Math.round(Math.hypot((d.lat - bikeCenter.lat) * 111320, (d.lon - bikeCenter.lon) * 111320 * cosLat)) }))
      .filter((d) => d.distMeters <= 1200)
      .sort((a, b) => a.distMeters - b.distMeters)
      .slice(0, 6)
  }, [bikeDocks, bikeCenter])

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
        safetyScore >= 8.0 ? 'High safety' : safetyScore >= 6.2 ? 'Moderate' : 'Watchlist'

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

  // A link such as #bikes or ?tab=safety opens that place. It runs after the data and map are up.
  useEffect(() => {
    if (sharedPlace()) bringIntoView(sheetRef)
    const onHash = () => { const p = sharedPlace(); if (p) { setActiveTab(p); bringIntoView(sheetRef) } }
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [])
  useEffect(() => { if (selectedAlert) bringIntoView(pickedRef) }, [selectedAlert])

  const openStationLine = (st) => {
    const line = lineKeys(st).find((k) => lineStatsMap[k])
    if (line && activeTab !== 'bikes') handleSelectLine(line)
    bringIntoView(mapSecRef)
  }
  const openPlace = (id) => { setActiveTab(id); bringIntoView(sheetRef) }
  const goLine = (line) => { handleSelectLine(line); bringIntoView(sheetRef) }
  // "All" clears the line. The Line tab needs one, so it hands over to the citywide Live list.
  const showAllLines = () => {
    setSelectedLine(null)
    if (activeTab === 'line') setActiveTab('alerts')
  }
  const stationFinder = () => (
    <div className="nn-find">
      <div className="nn-find-box">
        <Search className="w-5 h-5 shrink-0" aria-hidden="true" />
        <input
          type="text"
          value={stationQuery}
          onChange={(e) => setStationQuery(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Escape') { setStationQuery(''); e.currentTarget.blur() }
            if (e.key === 'Enter' && filteredStations[0]) {
              const st = filteredStations[0]
              setSelectedStation(st); setStationQuery(''); e.currentTarget.blur()
              openStationLine(st)
            }
          }}
          id="station-search"
          aria-label="Find your station"
          placeholder="Find your station"
          autoComplete="off"
        />
        {stationQuery && (
          <button type="button" onClick={() => setStationQuery('')} aria-label="Clear search" className="nn-clear">×</button>
        )}
      </div>
      {stationQuery.trim().length > 1 && (
        <div className="nn-results">
          {filteredStations.length === 0 && <p>No station by that name.</p>}
          {filteredStations.map((st) => (
            <button
              type="button"
              key={st.id}
              onClick={() => { setSelectedStation(st); setStationQuery(''); openStationLine(st) }}
            >
              <span>{st.name}</span>
              <span className="nn-res-lines">{st.routes.map((r) => <SubwayBullet key={r} line={r} size="md" />)}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  )

  // ---- The answer at the top, from the alerts in effect right now ----
  const isDelay = (a) => /delay/i.test(a.effect)
  const delayed = alertsState === 'ok'
    ? [...LINE_KEYS, ...SHUTTLES].filter((l) => liveAlerts.some((a) => isDelay(a) && lineHasAlert(a, l)))
    : []
  const checked = alertsState === 'ok' ? ` Checked ${alertsUpdated}.` : ''
  const near = selectedStation && selectedLine && lineKeys(selectedStation).includes(selectedLine) ? `Near ${selectedStation.name}. ` : ''
  let big, say
  if (alertsState === 'loading') {
    big = 'Checking the MTA.'
    say = 'Live alerts are on the way.'
  } else if (alertsState === 'error') {
    big = 'MTA alerts did not load.'
    say = 'Check mta.info before you go. The map and the line records still work.'
  } else if (selectedLine) {
    const mine = liveAlerts.filter((a) => lineHasAlert(a, selectedLine))
    const late = mine.some(isDelay)
    big = late ? `Delays on the ${lineName(selectedLine)}.` : `No delays on the ${lineName(selectedLine)}.`
    say = `${near}${mine.length ? `${mine.length} MTA alert${mine.length === 1 ? '' : 's'} on this line, planned work included.` : 'No alerts posted for this line.'}${checked}`
  } else {
    big = delayed.length ? `${delayed.length} line${delayed.length === 1 ? ' has' : 's have'} delays.` : 'No delays posted.'
    say = delayed.length
      ? `On the ${listNames(delayed)}.${checked}`
      : `${liveAlerts.length} other MTA notice${liveAlerts.length === 1 ? '' : 's'}, planned work included.${checked}`
  }

  // The picture names the line, never the station someone picked.
  const shareAnswer = () => {
    const mine = selectedLine ? liveAlerts.filter((a) => lineHasAlert(a, selectedLine)).length : 0
    window.NYCShare?.open({
      slug: 'subway',
      title: selectedLine ? 'Subway delays' : 'Across the whole subway',
      answer: big,
      notes: [
        selectedLine ? (mine ? `${mine} MTA alert${mine === 1 ? '' : 's'} on this line, planned work included.` : 'No alerts posted for this line.') : delayed.length ? `On the ${listNames(delayed)}.` : 'No line has an MTA delay alert.',
        'Delays change by the minute, so open the link for the latest.',
      ],
    })
  }

  const ridersShown = useCountUp(simulation.dailyRidersLate)
  const costShown = useCountUp(simulation.dailyCost)

  const openCitiBikeTab = () => {
    openPlace('bikes')
  }

  return (
    <div className={`nn-app ${activeTab === 'bikes' ? 'bike-map-theme' : ''}`}>
      <header ref={topRef} className="nn-hero" data-cat="transit">
        <div className="nn-wrap nn-hero-in">
          <div className="nn-answer">
            <div className="nn-h">
              <h1>NYC Subway App: live map and delays</h1>
              <button type="button" onClick={() => setShowAbout(true)} aria-label="About and data sources"><Info className="w-5 h-5" /></button>
            </div>
            <div data-motion-read aria-live="polite">
              <p className={`nn-big ${big.length > 20 ? 'is-long' : ''}`}>{big}</p>
              <p className="nn-say">{say}</p>
            </div>
            <div className="nn-acts">
              {alertsState === 'error' ? (
                <button type="button" className="nn-solid" onClick={refreshLiveAlerts} disabled={alertsLoading}>Try again</button>
              ) : (
                <button type="button" className="nn-solid" onClick={() => openPlace(selectedLine ? 'line' : 'alerts')}>
                  {selectedLine ? `See the ${lineName(selectedLine)} report` : 'Read the alerts'}
                </button>
              )}
              {alertsState === 'ok' && (
                <button type="button" className="nn-soft" onClick={shareAnswer}>
                  <Share className="w-4 h-4" /> Share this
                </button>
              )}
              {myCommute && (
                <button type="button" className="nn-soft" onClick={() => { loadMyCommute(); }} title={myCommute.station ? `${lineName(myCommute.line)} at ${myCommute.station.name}` : `${lineName(myCommute.line)} train`}>
                  <Star className="w-4 h-4" fill="currentColor" /> My {lineName(myCommute.line)}
                </button>
              )}
            </div>
          </div>

          <div className="nn-obj">
            <img data-motion-object src={`${import.meta.env.BASE_URL}caps/subway-free.webp?v=2`} width="1200" height="1118" alt="" />
          </div>

          <div className="nn-controls">
            {stationFinder()}
            <div className="nn-lines" role="group" aria-label="Choose a line">
              {LINE_KEYS.map((l) => (
                <SubwayBullet
                  key={l}
                  line={l}
                  size="key"
                  active={selectedLine === l}
                  flag={delayed.includes(l)}
                  onClick={() => handleSelectLine(l)}
                  title={`${lineName(l)} train, ${delayed.includes(l) ? 'delays now, ' : ''}${lineStatsMap[l]?.ttm_delays.toLocaleString()} delayed trains in 12 months`}
                />
              ))}
              <button type="button" onClick={showAllLines} aria-pressed={!selectedLine} className="nn-all">All</button>
            </div>
          </div>
        </div>
      </header>

      <section ref={mapSecRef} className="nn-mapsec" aria-label="Subway map">
        <div className="nn-wrap nn-mapbar">
          <label className="nn-select">
            <span>Map shows</span>
            <select
              value={activeTab === 'bikes' ? 'bikes' : mapMode}
              onChange={(e) => {
                if (e.target.value === 'bikes') { setActiveTab('bikes'); return }
                setMapMode(e.target.value)
                if (activeTab === 'bikes') setActiveTab('alerts')
              }}
            >
              <option value="delays">Delays by line</option>
              <option value="safety">Safety</option>
              <option value="official">Line colors</option>
              <option value="downtime">Track work</option>
              <option value="otp">Least on time</option>
              <option value="bikes">Citi Bike docks</option>
            </select>
          </label>
          <button type="button" className="nn-k nn-tool" onClick={() => setResetViewTick((t) => t + 1)}>Whole city</button>
          <div className="nn-layers" role="group" aria-label="Map layers">
            <button type="button" className="nn-check" aria-pressed={showTrains} onClick={() => setShowTrains(!showTrains)}>
              <i aria-hidden="true">{showTrains && <Check className="w-4 h-4" />}</i>Trains{liveTrains.length > 0 ? ` (${liveTrains.length})` : ''}
            </button>
            <button type="button" className="nn-check" aria-pressed={showStations} onClick={() => setShowStations(!showStations)}>
              <i aria-hidden="true">{showStations && <Check className="w-4 h-4" />}</i>Stations
            </button>
            <button type="button" className="nn-check" aria-pressed={showFixes} onClick={() => setShowFixes(!showFixes)}>
              <i aria-hidden="true">{showFixes && <Check className="w-4 h-4" />}</i>Fix pins
            </button>
          </div>
        </div>
        <div className="nn-screen">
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
            onSelectBikeDock={onSelectBikeDock}
            onSelectAlert={onSelectAlert}
          />
        </div>
        <div className="nn-wrap nn-legend">
          {activeTab === 'bikes' ? (
            <>
              <span><i className="nn-sw" style={{ background: '#23a77c' }} />Protected lane</span>
              <span><i className="nn-sw" style={{ background: '#2e7d9a' }} />Striped lane</span>
              <span><i className="nn-sw" style={{ background: '#6b6fb5' }} />Shared</span>
              <p>Green docks have 2 or more e-bikes. Tap a lane or dock for details.</p>
            </>
          ) : (
            <>
              {mapMode !== 'official' && (
                <>
                  <span><i className="nn-sw" style={{ background: '#23a77c' }} />Fewer delays</span>
                  <span><i className="nn-sw" style={{ background: '#e6b800' }} />Moderate</span>
                  <span><i className="nn-sw" style={{ background: '#b8352b' }} />Worst delays</span>
                </>
              )}
              <p className="nn-touch">Move the map with two fingers. One finger scrolls the page.</p>
              <p>{mapMode === 'official' ? 'Official MTA line colors. ' : ''}Tap a line to see its report.{showFixes ? ' Numbered pins are fix ideas.' : ''}</p>
            </>
          )}
        </div>
      </section>

      <main ref={sheetRef} className="nn-panel nn-sheet" aria-label="Details">
        <div className="nn-wrap nn-sheet-in">
          <nav className="nn-places nn-keys" aria-label="Subway sections">
            {PLACES.map((t) => (
              <button
                type="button"
                key={t.id}
                onClick={() => setActiveTab(t.id)}
                aria-pressed={activeTab === t.id}
                className={`nn-k ${activeTab === t.id ? 'is-on' : ''}`}
              >
                {t.id === 'alerts' ? `Live (${filteredAlerts.length})` : t.id === 'fixes' ? `Fixes (${simulation.enabledCount})` : t.label}
              </button>
            ))}
            <button type="button" className="nn-k" onClick={() => setShowAbout(true)}>About</button>
          </nav>
          <div className="nn-body">

          {/* TAB 1: NEW FIXES */}
          {activeTab === 'fixes' && (
            <div className="flex-1 overflow-y-auto p-4 space-y-3">
              <div className="space-y-2">
                <div>
                  <h2 className="text-xs font-bold text-zinc-100">Ideas that could cut delays. Not MTA plans.</h2>
                  <p className="text-[0.6875rem] text-zinc-400">
                    Costs, timelines and delay cuts are estimates made for this site.
                  </p>
                </div>
                <div className="flex items-center gap-1">
                  <button
                    onClick={() => stepFixTour(-1)}
                    className="p-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-200 cursor-pointer"
                    title="Previous chokepoint"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() => stepFixTour(1)}
                    className="p-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-200 cursor-pointer"
                    title="Next chokepoint"
                  >
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={toggleAllFixes}
                    className="px-2.5 py-1 rounded-lg text-[0.6875rem] font-semibold bg-zinc-800 hover:bg-zinc-700 text-zinc-100 border border-zinc-700 shrink-0 transition cursor-pointer ml-1"
                  >
                    {simulation.enabledCount === subwayData.novel_fixes.length ? 'Reset' : `Test all ${subwayData.novel_fixes.length}`}
                  </button>
                </div>
              </div>

              {selectedFix && (
                <div className="rounded-xl bg-zinc-950/80 border border-zinc-800 p-3.5 space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="text-[0.625rem] font-semibold text-zinc-400 uppercase tracking-wider">
                        {selectedFix.id}, {selectedFix.location}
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
                      {activeFixes[selectedFix.id] ? 'Active ✓' : 'Try fix'}
                    </button>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-[0.6875rem] text-zinc-400">Lines helped:</span>
                    {selectedFix.affected_lines.map((l) => (
                      <SubwayBullet key={l} line={l} size="sm" onClick={() => goLine(l)} />
                    ))}
                  </div>

                  <div className="space-y-2 text-xs leading-relaxed">
                    <div>
                      <span className="font-semibold text-zinc-100">The problem: </span>
                      <span className="text-zinc-300">{selectedFix.flaw}</span>
                    </div>
                    <div>
                      <span className="font-semibold text-zinc-100">The idea: </span>
                      <span className="text-zinc-200">{selectedFix.novel_mechanism}</span>
                    </div>
                    <div className="text-[0.6875rem] text-zinc-400">
                      <span className="font-semibold text-zinc-300">Why it may not exist yet: </span>
                      {selectedFix.why_unimplemented}
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-2 pt-2 border-t border-zinc-800 text-[0.6875rem] tabular-nums">
                    <div>
                      <div className="text-zinc-500">Estimated cost</div>
                      <div className="font-semibold text-zinc-200">{(selectedFix.est_cost_tier.match(/^\$\d[^(]*/) || ['Not estimated'])[0].trim().replace(' - ', ' to ')}</div>
                    </div>
                    <div>
                      <div className="text-zinc-500">Timeline</div>
                      <div className="font-semibold text-zinc-200">{selectedFix.timeline}</div>
                    </div>
                    <div>
                      <div className="text-zinc-500">Our estimate</div>
                      <div className="font-semibold text-zinc-100">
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
                      className={`nn-row p-2.5 rounded-lg border transition cursor-pointer flex items-center justify-between gap-2 ${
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
                          Our estimate: ~{(fx.est_delay_reduction_pct * 100).toFixed(0)}% fewer delays. Lines {fx.affected_lines.join(', ')}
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
          {activeTab === 'line' && activeLineObj && (() => {
            const lineAlertsCount = liveAlerts.filter((a) => lineHasAlert(a, activeLineObj.line)).length
            const v = getCommuterVerdict(activeLineObj.otp_pct, alertsState === 'ok' ? lineAlertsCount : null)
            const alts = LINE_ALTERNATIVES[activeLineObj.line] || []
            const otp = activeLineSim ? activeLineSim.simOtp : activeLineObj.otp_pct
            const short = lineName(activeLineObj.line)
            const pinned = myCommute?.line === activeLineObj.line
            return (
            <div className="nn-report">
              <div className="nn-linehead">
                <SubwayBullet line={activeLineObj.line} size="xl" />
                <div>
                  <h2>{activeLineObj.name}</h2>
                  <p>{selectedStation && lineKeys(selectedStation).includes(activeLineObj.line) ? `Near ${selectedStation.name}` : 'Daily and yearly delay report'}</p>
                </div>
              </div>

              <div className={`nn-verdict ${v.tone}`}>
                <h3>{v.status}</h3>
                <p>{v.advice}</p>
                {lineAlertsCount > 0 && (
                  <button type="button" className="nn-k px-4" onClick={() => openPlace('alerts')}>See {lineAlertsCount} alert{lineAlertsCount > 1 ? 's' : ''}</button>
                )}
              </div>

              <dl className="nn-nums">
                <div><dt>Trains on time</dt><dd>{(otp * 100).toFixed(1)}%</dd></div>
                <div><dt>Commuter grade</dt><dd>{getCommuterGrade(otp)}</dd></div>
                <div className="is-wide"><dt>Delayed trains (1 yr)</dt><dd data-fig="year">{(activeLineSim ? activeLineSim.simDelays : activeLineObj.ttm_delays).toLocaleString('en-US')}</dd>
                  {activeLineSim?.delaysSaved > 0 && <dd className="nn-note">{activeLineSim.delaysSaved.toLocaleString('en-US')} fewer with active fixes (our estimate)</dd>}
                  <dd className="nn-note">{activeLineObj.ttm_major_incidents} major breakdowns</dd></div>
              </dl>

              <section>
                <h3>Average day on the {short} train</h3>
                <dl className="nn-nums is-day">
                  <div><dt>Trains behind schedule</dt><dd data-fig="trains">{Math.round(activeLineDailyTrains).toLocaleString('en-US')}</dd></div>
                  <div><dt>Riders stuck or late</dt><dd data-fig="riders">{activeLineDailyRiders.toLocaleString('en-US')}</dd></div>
                  <div className="is-wide"><dt>Lost commuter time</dt><dd data-fig="cost">{fmtMoney(activeLineDailyCost)}</dd>
                    <dd className="nn-note">A day, equal to {Math.round(activeLineDailyCost / 3).toLocaleString('en-US')} OMNY fares.</dd></div>
                </dl>
              </section>

              {alts.length > 0 && (
                <div className="nn-backups">
                  <span>Backup lines</span>
                  {alts.map((alt) => <SubwayBullet key={alt} line={alt} size="md" onClick={() => goLine(alt)} />)}
                </div>
              )}
              <div className="nn-lineacts">
                <button type="button" aria-pressed={pinned} onClick={() => saveMyCommute(activeLineObj.line, selectedStation)}>
                  <Star className="w-4 h-4" fill={pinned ? 'currentColor' : 'none'} />
                  {pinned ? 'My commute' : 'Pin as my commute'}
                </button>
                {selectedLine && <button type="button" onClick={showAllLines}>All lines</button>}
              </div>

              {/* Personal Commute Tax & Leave-Early Calculator */}
              {commuteCalc && (
                <div className="p-3.5 rounded-xl bg-zinc-950/90 border border-zinc-700/80 space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="text-[0.6875rem] font-bold uppercase tracking-wider text-zinc-300">
                      Your personal commute calculator
                    </div>
                    <span className="text-[0.625rem] text-zinc-400 tabular-nums">
                      {rideDaysPerWeek} days a week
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
                    <div className="nn-row p-2.5 rounded-lg bg-zinc-900 border border-zinc-800">
                      <div className="text-[0.625rem] text-zinc-400">Leave early buffer</div>
                      <div className="text-base font-bold text-zinc-100">+{commuteCalc.leaveEarlyMin} min</div>
                      <div className="text-[0.625rem] text-zinc-500">
                        {Math.round(commuteCalc.delayProb * 100)}% chance of delay
                      </div>
                    </div>
                    <div className="nn-row p-2.5 rounded-lg bg-zinc-900 border border-zinc-800">
                      <div className="text-[0.625rem] text-zinc-400">Your time lost a year</div>
                      <div className="text-base font-bold text-zinc-100">
                        {commuteCalc.annualHoursLost.toFixed(1)} hrs
                      </div>
                      {commuteCalc.hoursSavedWithFixes > 0.2 ? (
                        <div className="text-[0.625rem] text-zinc-100 font-semibold">
                          Fixes could save {commuteCalc.hoursSavedWithFixes.toFixed(1)} hrs (our estimate)
                        </div>
                      ) : (
                        <div className="text-[0.625rem] text-zinc-500">underground waiting</div>
                      )}
                    </div>
                  </div>
                </div>
              )}

              <div className="p-3 rounded-xl bg-zinc-950/70 border border-zinc-800 space-y-2.5">
                <div className="text-xs font-semibold text-zinc-200">What causes delays here?</div>
                {[
                  { label: 'Broken signals, tracks and cars', val: activeLineObj.infra_delays, color: 'bg-zinc-100' },
                  { label: 'Planned track work', val: activeLineObj.planned_row_delays, color: 'bg-zinc-100' },
                  { label: 'Crowding and train traffic', val: activeLineObj.ops_delays, color: 'bg-zinc-100' },
                  { label: 'Police, medical and trespassers', val: activeLineObj.police_medical_delays, color: 'bg-zinc-100' },
                  { label: 'Staffing and weather', val: activeLineObj.crew_delays + activeLineObj.external_delays, color: 'bg-zinc-100' },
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
                <div className="text-xs font-semibold text-zinc-200">Monthly delays, 2024 to 2026</div>
                <Sparkline data={activeLineMonthly} valueKey="delays" color={activeLineObj.color} />
              </div>
            </div>
            )
          })()}

          {/* TAB 3: SUBWAY SAFETY & POLICE INCIDENTS */}
          {activeTab === 'safety' && (
            <div className="flex-1 overflow-y-auto p-4 space-y-3">
              <div>
                <h2 className="text-xs font-bold text-zinc-100 flex items-center gap-1.5">
                  <ShieldAlert className="w-4 h-4" />
                  Subway safety and police incidents
                </h2>
                <p className="text-[0.625rem] text-zinc-400 mt-0.5">
                  Official NYCT major felonies (data.ny.gov) and police or trackbed delays
                </p>
              </div>

              {safetyData && (
                <div className="p-3 rounded-xl bg-zinc-950/85 border border-zinc-800 space-y-2.5 tabular-nums">
                  <div className="flex items-center justify-between">
                    <div className="text-[0.6875rem] text-zinc-400">NYCT major felonies (12 months)</div>
                    <div className="text-base font-bold text-zinc-100">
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
                            <span className="text-zinc-300">{item.type.charAt(0) + item.type.slice(1).toLowerCase()}</span>
                            <span className="text-zinc-200 font-semibold">
                              {item.count.toLocaleString()} ({pct.toFixed(0)}%)
                            </span>
                          </div>
                          <div className="w-full h-1.5 bg-zinc-800 rounded-full overflow-hidden">
                            <div className="h-full bg-zinc-100" style={{ width: `${pct}%` }} />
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
                    {liveAlertPins.length} active incident pin{liveAlertPins.length > 1 ? 's' : ''} on the map (tap to view)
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
                      <span className="text-[0.625rem] text-zinc-100 underline shrink-0">View</span>
                    </button>
                  ))}
                </div>
              )}

              {/* STATION SAFETY RANKING (OUT OF 10) */}
              <div className="p-3 rounded-xl bg-zinc-950/85 border border-zinc-800 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <div className="text-[0.6875rem] font-bold text-zinc-100">Station safety score (out of 10)</div>
                    <div className="text-[0.625rem] text-zinc-400">
                      Police and trackbed exposure, on-time rate, ADA and live alerts
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => { setMapMode('safety'); bringIntoView(mapSecRef) }}
                    className={`px-2 py-1 rounded-md text-[0.625rem] font-semibold border cursor-pointer ${
                      mapMode === 'safety'
                        ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40'
                        : 'bg-zinc-900 text-zinc-300 border-zinc-700 hover:border-zinc-500'
                    }`}
                  >
                    {mapMode === 'safety' ? 'Safety map on' : 'Show on map'}
                  </button>
                </div>

                <div className="flex items-center gap-1.5">
                  <input
                    type="text"
                    value={safetyQuery}
                    onChange={(e) => setSafetyQuery(e.target.value)}
                    placeholder="Filter stations, such as Bergen"
                    className="flex-1 bg-zinc-900 border border-zinc-700 rounded-lg px-2.5 py-1.5 text-[0.6875rem] text-zinc-100 placeholder-zinc-500 focus:outline-none focus:border-zinc-500"
                  />
                  <div className="inline-flex rounded-lg bg-zinc-900 border border-zinc-700 p-0.5 text-[0.625rem]">
                    <button
                      type="button"
                      onClick={() => setSafetySort('safest')}
                      className={`px-2 py-1 rounded-md font-semibold cursor-pointer ${
                        safetySort === 'safest' ? 'bg-zinc-100 text-zinc-950' : 'text-zinc-400'
                      }`}
                    >
                      Safest
                    </button>
                    <button
                      type="button"
                      onClick={() => setSafetySort('riskiest')}
                      className={`px-2 py-1 rounded-md font-semibold cursor-pointer ${
                        safetySort === 'riskiest' ? 'bg-zinc-100 text-zinc-950' : 'text-zinc-400'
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
                      return (
                        <button
                          key={st.id}
                          type="button"
                          onClick={() => {
                            setSelectedStation(st)
                            setMapMode('safety')
                            bringIntoView(mapSecRef)
                          }}
                          className="nn-row w-full text-left p-2 rounded-lg bg-zinc-900/70 border border-zinc-800 hover:border-zinc-600 flex items-center justify-between gap-2 cursor-pointer"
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
                              <span>{Math.round(st.avgOtp * 100)}% on time</span>
                              {st.ada && <span>ADA</span>}
                            </div>
                          </div>
                          <span
                            className="shrink-0 px-2 py-0.5 text-base font-bold text-zinc-100"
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
                  Most police and trackbed delays by line, 12 months
                </div>
                {[...subwayData.lines]
                  .sort((a, b) => b.police_medical_delays - a.police_medical_delays)
                  .slice(0, 10)
                  .map((l) => (
                    <div
                      key={l.line}
                      onClick={() => goLine(l.line)}
                      className="nn-row p-2 rounded-lg bg-zinc-950/70 border border-zinc-800/90 hover:border-zinc-600 cursor-pointer flex items-center justify-between gap-2"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <SubwayBullet line={l.line} size="sm" />
                        <span className="text-xs font-medium text-zinc-100 truncate">{l.name}</span>
                      </div>
                      <div className="text-right shrink-0">
                        <div className="text-xs font-bold text-zinc-100">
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
                  <h2 className="text-xs font-bold text-zinc-100">All lines ranked</h2>
                  <p className="text-[0.625rem] text-zinc-400">About 450 riders a train and $7 of lost time a trip, estimated</p>
                </div>
                <select
                  value={dataSort}
                  onChange={(e) => setDataSort(e.target.value)}
                  className="bg-zinc-950 border border-zinc-700 rounded-lg px-2 py-1 text-[0.6875rem] text-zinc-200"
                >
                  <option value="ttm_delays">Sort: most delayed</option>
                  <option value="otp_pct">Sort: least on time</option>
                  <option value="planned_row_delays">Sort: track work</option>
                  <option value="ttm_major_incidents">Sort: breakdowns</option>
                </select>
              </div>

              <div className="nn-lineacts">
                <button type="button" onClick={() => setShowTableModal(true)}><Table2 className="w-4 h-4" />Full data table</button>
                <a href={`${import.meta.env.BASE_URL}NYC_Subway_System_Breakdown_2026.xlsx`} download="NYC_Subway_System_Breakdown_2026.xlsx"><Download className="w-4 h-4" />Download Excel</a>
              </div>

              <div className="space-y-1.5 tabular-nums">
                {sortedDataLines.map((l, idx) => {
                  const dailyRiders = Math.round((l.ttm_delays / 365) * RIDERS_PER_TRAIN)
                  const dailyCost = dailyRiders * COST_PER_RIDER_DELAY
                  return (
                    <div
                      key={l.line}
                      onClick={() => goLine(l.line)}
                      className="nn-row p-2.5 rounded-lg bg-zinc-950/70 border border-zinc-800/90 hover:border-zinc-600 cursor-pointer transition flex items-center justify-between gap-2"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className="text-[0.625rem] text-zinc-500 w-4">{idx + 1}.</span>
                        <SubwayBullet line={l.line} size="sm" />
                        <div className="min-w-0">
                          <div className="text-xs font-semibold text-zinc-100 truncate">{l.name}</div>
                          <div className="text-[0.6875rem] text-zinc-400">
                            ~{fmtCompact(dailyRiders)} late/day, {fmtMoney(dailyCost)}/day
                          </div>
                        </div>
                      </div>
                      <div className="text-right shrink-0">
                        <div className="text-xs font-bold text-zinc-100">{l.ttm_delays.toLocaleString()}</div>
                        <div className="text-[0.625rem] text-zinc-400">{(l.otp_pct * 100).toFixed(0)}% on time</div>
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
                  <h2 className="text-xs font-bold text-zinc-100">Live MTA feed</h2>
                  <p className="text-[0.625rem] text-zinc-400">
                    {liveTrains.length > 0 ? `${liveTrains.length} trains live` : 'Alerts'}, checked {trainsUpdated || alertsUpdated}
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
                  <div className="text-[0.6875rem] font-bold text-zinc-100">Trains bunching now (tap a line)</div>
                  {trainWarnings.slice(0, 4).map((w, i) => (
                    <button
                      key={i}
                      type="button"
                      onClick={() => {
                        setSelectedAlert(null)
                        goLine(w.route)
                      }}
                      className="w-full text-left text-[0.6875rem] text-zinc-200 hover:text-zinc-100 flex items-center justify-between gap-2 py-0.5 cursor-pointer"
                    >
                      <span className="flex items-center gap-1.5 min-w-0">
                        <SubwayBullet line={w.route} size="sm" />
                        <span className="truncate">{w.detail}</span>
                      </span>
                      <span className="text-[0.625rem] text-zinc-100 underline shrink-0">Locate</span>
                    </button>
                  ))}
                </div>
              )}

              {selectedAlert && (
                <div ref={pickedRef} className="nn-picked p-3 rounded-xl bg-amber-500/15 border-2 border-amber-400/70 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[0.625rem] font-bold uppercase tracking-wider text-amber-300">
                      Selected alert, highlighted on the map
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
                      <SubwayBullet key={r} line={r} size="sm" onClick={() => goLine(r)} />
                    ))}
                    <span className="ml-auto text-[0.625rem] font-semibold px-1.5 py-0.5 rounded bg-amber-400 text-zinc-950">
                      {formatAlertEffect(selectedAlert.effect, selectedAlert.header)}
                    </span>
                  </div>
                  <p className="text-xs font-medium text-zinc-100 leading-relaxed">
                    {selectedAlert.header}
                  </p>
                  <button type="button" className="nn-k h-11 px-4" onClick={() => bringIntoView(mapSecRef)}>Show on the map</button>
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
                  {alertsState === 'ok'
                    ? `No active alerts right now${selectedLine ? ' for this line' : ''}.`
                    : alertsState === 'loading'
                      ? 'Loading MTA alerts.'
                      : 'MTA alerts did not load. Tap Refresh, or check mta.info.'}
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
                      className={`nn-row w-full text-left p-3 rounded-lg border space-y-1.5 transition cursor-pointer ${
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

              <section className="pt-3 border-t border-zinc-800">
                <h2 className="text-xs font-bold text-zinc-100">Delays today vs. usual, by line</h2>
                <table className="mt-2 w-full text-xs text-zinc-300">
                  <thead>
                    <tr className="border-b border-zinc-800 text-left">
                      <th scope="col" className="py-1">Line</th>
                      <th scope="col" className="py-1">Delay alert now</th>
                      <th scope="col" className="py-1 text-right">On time, 12 mo</th>
                      <th scope="col" className="py-1 text-right">{latestMonth(subwayData)}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {[...subwayData.lines].sort((a, b) => a.otp_pct - b.otp_pct).map((l) => (
                      <tr key={l.line} className="border-b border-zinc-800">
                        <th scope="row" className="py-1 text-left"><SubwayBullet line={l.line} size="sm" onClick={() => goLine(l.line)} />{l.line.startsWith('S ') && <span className="ml-1">{{ 'S 42nd': '42 St', 'S Fkln': 'Franklin Av', 'S Rock': 'Rockaway Park' }[l.line]}</span>}</th>
                        <td className="py-1">{alertsState !== 'ok' ? 'Not loaded' : liveAlerts.some((a) => /delay/i.test(a.effect) && lineHasAlert(a, l.line)) ? <b className="text-amber-300">Yes</b> : 'None posted'}</td>
                        <td className="py-1 text-right">{(l.otp_pct * 100).toFixed(1)}%</td>
                        <td className="py-1 text-right">{(subwayData.line_monthly[l.line].at(-1).otp * 100).toFixed(1)}%</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <p className="mt-1 mb-4 text-[0.6875rem] text-zinc-400">On time means a train reached its last stop within five minutes of schedule with no planned stop skipped. 12 months is {subwayData.data_window_ttm.replace(' - ', ' to ')}. Source: MTA open data and alerts.</p>
                <h2 className="text-xs font-bold text-zinc-100">Questions</h2>
                {FAQ.map(([q, t]) => (
                  <details key={q} className="border-b border-zinc-800 last:border-0">
                    <summary className="flex min-h-11 items-center text-xs font-semibold text-zinc-200 cursor-pointer">{q}</summary>
                    <p className="pb-3 text-xs text-zinc-300 leading-relaxed">{t}</p>
                  </details>
                ))}
                <a className="inline-flex min-h-11 items-center text-xs text-zinc-300 underline" href="https://nycsubway.app/lines">Subway lines ranked by on-time rate</a>
                <p className="text-xs text-zinc-300 leading-relaxed">nycsubway.app is part of <a className="underline" href="https://nycnow.app/">NYC Now, a set of free New York City tools</a>.</p>
              </section>
            </div>
          )}

          {/* TAB 6: BIKES NEAR THIS STATION */}
          {activeTab === 'bikes' && (
            <div className="flex-1 overflow-y-auto p-4 space-y-3">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="text-base font-semibold text-zinc-100">{bikePlace ? `Bikes near ${bikePlace}` : 'Bikes near a station'}</h2>
                  <p className="text-xs text-zinc-400 mt-0.5">
                    {bikesFailed ? (bikeDocks.length ? `The bike feed isn't answering. Counts are from ${bikesUpdated}.` : "The bike feed isn't answering.") : bikesUpdated ? `Closest docks, checked at ${bikesUpdated}` : 'Loading live counts'}
                  </p>
                </div>
                <button type="button" onClick={loadCitiBike} disabled={bikesLoading} className="nn-k h-10 px-3 shrink-0" aria-label="Refresh dock counts">
                  <RefreshCw className={`w-3.5 h-3.5 ${bikesLoading ? 'animate-spin motion-reduce:animate-none' : ''}`} />
                </button>
              </div>

              {!bikeCenter ? (
                <p className="text-sm text-zinc-300">Pick a station with Find your station, or use your location.</p>
              ) : nearbyBikeDocks.length === 0 ? (
                <p className="text-sm text-zinc-300">{bikeDocks.length ? 'No docks within a 15 minute walk.' : bikesFailed ? 'Try again in a minute.' : 'Loading docks.'}</p>
              ) : (
                <ul className="tabular-nums border-b border-zinc-700">
                  {nearbyBikeDocks.map((dock) => (
                    <li key={dock.id}>
                      <button
                        type="button"
                        onClick={() => { setSelectedBikeDock(dock); bringIntoView(mapSecRef) }}
                        aria-pressed={selectedBikeDock?.id === dock.id}
                        className={`w-full text-left py-3 px-2 border-t border-zinc-700 cursor-pointer ${selectedBikeDock?.id === dock.id ? 'bg-emerald-500/10' : 'hover:bg-zinc-800'}`}
                      >
                        <span className="flex items-baseline justify-between gap-3">
                          <span className="text-sm font-semibold text-zinc-100">{dock.name}</span>
                          <span className="text-xs text-zinc-400 shrink-0">{Math.max(1, Math.round(dock.distMeters / 64))} min walk</span>
                        </span>
                        <span className="block text-xs text-zinc-300 mt-1">
                          {dock.renting ? `${dock.ebikes} e-bike${dock.ebikes === 1 ? '' : 's'}, ${Math.max(0, dock.bikes - dock.ebikes)} classic` : 'Not renting right now'}
                          {dock.returning ? `, ${dock.docks} open dock${dock.docks === 1 ? '' : 's'}` : ', not taking returns'}
                          {dock.disabled ? `, ${dock.disabled} broken` : ''}
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}

              <div className="flex flex-wrap items-center gap-2 pt-1">
                <a href={bikeFinderUrl} className="nn-k is-on h-11 px-4 inline-flex items-center gap-2"><Bike className="w-4 h-4" /> Open Bike Finder</a>
                <button type="button" onClick={locateBikes} className="nn-k h-11 px-4">Use my location</button>
                <span role="status" className="text-xs text-zinc-300">{bikeSpotMsg}</span>
              </div>
              <p className="text-xs text-zinc-400">Bike Finder picks the best dock to walk to, with a backup, and plans both ends of a trip. Not an official Citi Bike product.</p>
            </div>
          )}

          {/* TAB 7: NYC COMMUTER PASSPORT & LEVEL SYSTEM */}
          {activeTab === 'passport' && (
            <div className="flex-1 overflow-y-auto p-4 space-y-3">
              <div className="p-3.5 rounded-xl border border-emerald-500/35 space-y-2.5">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="text-[0.625rem] font-bold uppercase tracking-wider text-emerald-300">
                      NYC rider rank, level {passportStats.current.level}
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
                  <span>Stamp stations (+25 XP). Check lines (+10 XP).</span>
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
                  Station passport (stamp where you&apos;ve ridden)
                </div>
                <input
                  type="text"
                  value={passportQuery}
                  onChange={(e) => setPassportQuery(e.target.value)}
                  placeholder="Search stations, such as Bergen"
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
                          className="nn-row p-2 rounded-lg bg-zinc-950/75 border border-zinc-800 flex items-center justify-between gap-2"
                        >
                          <button
                            type="button"
                            onClick={() => { setSelectedStation(st); bringIntoView(mapSecRef) }}
                            className="text-left min-w-0 flex-1 cursor-pointer"
                          >
                            <div className="text-xs font-semibold text-zinc-100 truncate">{st.name}</div>
                            <div className="text-[0.625rem] text-zinc-400">
                              {st.routes.join(' ')}, {st.borough || 'NYC'}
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

          </div>

          <section className={`nn-city ${activeTab === 'fixes' ? 'is-first' : ''}`} aria-label="Citywide impact">
            <h2>Across the whole subway</h2>
            <dl>
              <div><dt>Riders late a day</dt><dd>~{fmtCompact(ridersShown)}</dd>
                {simulation.delaysSaved > 0 && <dd className="nn-gain">{fmtCompact((simulation.delaysSaved / 365) * RIDERS_PER_TRAIN)} fewer</dd>}</div>
              <div><dt>Lost time a day</dt><dd>~{fmtMoney(costShown)}</dd>
                {simulation.annualMoneySaved > 0 && <dd className="nn-gain">Saves {fmtMoney(simulation.annualMoneySaved)} a year</dd>}</div>
              <div><dt>On-time rate</dt><dd>{(simulation.simOtp * 100).toFixed(1)}%</dd>
                {simulation.enabledCount > 0 && <dd className="nn-gain">+{((simulation.simOtp - simulation.baseOtp) * 100).toFixed(1)}%</dd>}</div>
            </dl>
            <p>Estimates from MTA data, Dec 2025 to Nov 2026.</p>
          </section>
        </div>
      </main>

      <footer className="nn-foot">
        <div className="nn-wrap">
          <p><a href="https://nycsubway.app/lines">Subway lines ranked</a></p>
          <p className="nn-also">See also {SIBLING_APPS.map((a) => <a key={a.href} href={a.href} title={a.desc}>{a.label}</a>)}</p>
          <p>Built by <strong>Drevic</strong>. Custom web apps. <a href="https://drevic.com?ref=nycsubway" target="_blank" rel="noreferrer">drevic.com <ArrowUpRight className="inline w-4 h-4" /></a></p>
        </div>
      </footer>

      {/* ABOUT / METHODOLOGY */}
      {showAbout && <AboutModal onClose={() => setShowAbout(false)} />}

      {/* FULL SYSTEM DATA TABLE MODAL */}
      {showTableModal && (
        <DataTableModal
          lines={subwayData.lines}
          onClose={() => setShowTableModal(false)}
          onSelectLine={goLine}
        />
      )}
    </div>
  )
}
