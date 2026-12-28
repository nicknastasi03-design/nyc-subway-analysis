const INFO_URL = 'https://gbfs.citibikenyc.com/gbfs/en/station_information.json'
const STATUS_URL = 'https://gbfs.citibikenyc.com/gbfs/en/station_status.json'

export default async function handler(req, res) {
  try {
    const [infoRes, statusRes] = await Promise.all([
      fetch(INFO_URL, { headers: { 'User-Agent': 'NYCSubwayToolkit/1.0' } }),
      fetch(STATUS_URL, { headers: { 'User-Agent': 'NYCSubwayToolkit/1.0' } }),
    ])

    if (!infoRes.ok || !statusRes.ok) {
      return res.status(502).json({ error: 'Citi Bike GBFS feed temporarily unavailable' })
    }

    const [infoJson, statusJson] = await Promise.all([infoRes.json(), statusRes.json()])
    const infoList = infoJson?.data?.stations || []
    const statusMap = new Map()
    for (const s of statusJson?.data?.stations || []) {
      statusMap.set(s.station_id, s)
    }

    // docks that are listed but not set up on the street are left out
    const stations = infoList.filter((info) => statusMap.get(info.station_id)?.is_installed).map((info) => {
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

    res.setHeader('Cache-Control', 's-maxage=30, stale-while-revalidate=60')
    return res.status(200).json({
      updatedAt: new Date().toISOString(),
      stations,
    })
  } catch (err) {
    return res.status(500).json({
      error: err instanceof Error ? err.message : 'Failed to fetch Citi Bike status',
    })
  }
}
