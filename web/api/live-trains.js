import fs from 'node:fs'
import path from 'node:path'
import GtfsRealtimeBindings from 'gtfs-realtime-bindings'

const FEEDS = [
  'https://api-endpoint.mta.info/Dataservice/mtagtfsfeeds/nyct%2Fgtfs',
  'https://api-endpoint.mta.info/Dataservice/mtagtfsfeeds/nyct%2Fgtfs-ace',
  'https://api-endpoint.mta.info/Dataservice/mtagtfsfeeds/nyct%2Fgtfs-bdfm',
  'https://api-endpoint.mta.info/Dataservice/mtagtfsfeeds/nyct%2Fgtfs-g',
  'https://api-endpoint.mta.info/Dataservice/mtagtfsfeeds/nyct%2Fgtfs-jz',
  'https://api-endpoint.mta.info/Dataservice/mtagtfsfeeds/nyct%2Fgtfs-nqrw',
  'https://api-endpoint.mta.info/Dataservice/mtagtfsfeeds/nyct%2Fgtfs-l',
]

let stationMapCache = null
function getStationMap() {
  if (stationMapCache) return stationMapCache
  const candidates = [
    path.join(process.cwd(), 'public', 'data', 'stations.json'),
    path.join(process.cwd(), 'web', 'public', 'data', 'stations.json'),
  ]
  for (const p of candidates) {
    if (fs.existsSync(p)) {
      const list = JSON.parse(fs.readFileSync(p, 'utf8'))
      const m = new Map()
      for (const s of list) {
        if (s.id) m.set(s.id, s)
      }
      stationMapCache = m
      return m
    }
  }
  return new Map()
}

export async function fetchLiveTrainsData() {
  const stations = getStationMap()
  const nowSec = Math.floor(Date.now() / 1000)

  const results = await Promise.allSettled(
    FEEDS.map(async (url) => {
      const r = await fetch(url, { headers: { 'User-Agent': 'nycsubway.app/1.0' } })
      if (!r.ok) throw new Error(`HTTP ${r.status}`)
      const buf = Buffer.from(await r.arrayBuffer())
      return GtfsRealtimeBindings.transit_realtime.FeedMessage.decode(buf)
    })
  )

  const trainsByTrip = new Map()
  const nextArrivalByRouteDir = new Map()

  for (const res of results) {
    if (res.status !== 'fulfilled') continue
    const feed = res.value
    for (const ent of feed.entity || []) {
      if (ent.vehicle && ent.vehicle.trip?.routeId) {
        const v = ent.vehicle
        const tripId = v.trip.tripId || ent.id
        const route = v.trip.routeId
        const rawStop = v.stopId || ''
        const baseStop = rawStop.replace(/[NS]$/, '')
        const st = stations.get(baseStop)
        if (!st) continue

        const dir = rawStop.endsWith('N') ? 'N' : rawStop.endsWith('S') ? 'S' : ''
        trainsByTrip.set(tripId, {
          id: tripId,
          route,
          dir,
          stopId: baseStop,
          stopName: st.name,
          lat: st.lat,
          lon: st.lon,
          status: v.currentStatus === 1 ? 'STOPPED' : 'MOVING',
          ts: Number(v.timestamp || nowSec),
        })
      }

      if (ent.tripUpdate && ent.tripUpdate.trip?.routeId) {
        const tu = ent.tripUpdate
        const route = tu.trip.routeId
        const updates = tu.stopTimeUpdate || []
        const upcoming = updates.find((u) => {
          const t = Number(u.arrival?.time || u.departure?.time || 0)
          return t >= nowSec - 60
        })
        if (upcoming && upcoming.stopId) {
          const rawStop = upcoming.stopId
          const baseStop = rawStop.replace(/[NS]$/, '')
          const st = stations.get(baseStop)
          if (st) {
            const dir = rawStop.endsWith('N') ? 'N' : rawStop.endsWith('S') ? 'S' : ''
            const t = Number(upcoming.arrival?.time || upcoming.departure?.time || nowSec)
            const key = `${route}:${dir}`
            if (!nextArrivalByRouteDir.has(key)) nextArrivalByRouteDir.set(key, [])
            nextArrivalByRouteDir.get(key).push({ stopId: baseStop, stopName: st.name, ts: t, lat: st.lat, lon: st.lon })

            const tripId = tu.trip.tripId || ent.id
            if (!trainsByTrip.has(tripId)) {
              trainsByTrip.set(tripId, {
                id: tripId,
                route,
                dir,
                stopId: baseStop,
                stopName: st.name,
                lat: st.lat,
                lon: st.lon,
                status: 'MOVING',
                ts: t,
              })
            }
          }
        }
      }
    }
  }

  // Detect live bunching & service gaps per route+direction
  const warnings = []
  const routeGroups = new Map()
  for (const tr of trainsByTrip.values()) {
    if (!routeGroups.has(tr.route)) routeGroups.set(tr.route, [])
    routeGroups.get(tr.route).push(tr)
  }

  for (const [route, list] of routeGroups.entries()) {
    // Check same-stop bunching (2+ trains at same stop & direction)
    const byStopDir = new Map()
    for (const tr of list) {
      const k = `${tr.stopId}:${tr.dir}`
      byStopDir.set(k, (byStopDir.get(k) || 0) + 1)
    }
    let bunchedStops = 0
    for (const cnt of byStopDir.values()) {
      if (cnt >= 2) bunchedStops += 1
    }
    if (bunchedStops >= 2) {
      warnings.push({
        route,
        type: 'BUNCHING',
        detail: `${bunchedStops} stops with bunched ${route} trains right now`,
      })
    }
  }

  return {
    updatedAt: new Date().toISOString(),
    count: trainsByTrip.size,
    trains: Array.from(trainsByTrip.values()).slice(0, 650),
    warnings: warnings.slice(0, 12),
  }
}

export default async function handler(req, res) {
  try {
    const data = await fetchLiveTrainsData()
    res.setHeader('Cache-Control', 's-maxage=15, stale-while-revalidate=30')
    res.status(200).json(data)
  } catch (err) {
    res.status(500).json({ error: 'Failed to decode live MTA feeds', detail: String(err) })
  }
}
