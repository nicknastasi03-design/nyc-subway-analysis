import { StrictMode, useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import 'leaflet/dist/leaflet.css'
import './index.css'
import NycNowBar from './components/NycNowBar.jsx'

// Heavy code + 9.7 MB of MTA data load after first paint, in parallel.
const getJson = (u) => fetch(u).then((r) => { if (!r.ok) throw new Error(u); return r.json() })

function Root() {
  const [state, setState] = useState(null)
  const [error, setError] = useState(false)
  useEffect(() => {
    Promise.all([
      import('./App.jsx'),
      getJson(`${import.meta.env.BASE_URL}data/subwayData.json?v=21`),
      getJson(`${import.meta.env.BASE_URL}data/stations.json`),
      getJson(`${import.meta.env.BASE_URL}data/subwayLines.geojson`),
      getJson(`${import.meta.env.BASE_URL}data/safetyData.json?v=21`),
    ])
      .then(([mod, subwayData, stationsData, parsedGeojson, safetyData]) =>
        setState({ App: mod.default, subwayData, stationsData, parsedGeojson, safetyData }))
      .catch(() => setError(true))
  }, [])

  if (error) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-3 text-zinc-300">
        <p>Couldn't load the subway data.</p>
        <button className="rounded border border-zinc-700 px-3 py-1.5" onClick={() => location.reload()}>Retry</button>
      </div>
    )
  }
  if (!state) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-3 text-zinc-400">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-zinc-700 border-t-rose-500" />
        <p className="text-sm">Loading MTA data…</p>
      </div>
    )
  }
  const { App, ...data } = state
  return <App {...data} />
}

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <NycNowBar current="subway" />
    <div style={{ height: 'calc(100% - 2.25rem)' }}>
      <Root />
    </div>
  </StrictMode>,
)
