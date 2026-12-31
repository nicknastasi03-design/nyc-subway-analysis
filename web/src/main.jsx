import { StrictMode, useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import 'leaflet/dist/leaflet.css'
import './index.css'
import './motion.css'
import './motion.js'
import NycNowBar from './components/NycNowBar.jsx'

// Heavy code + 9.7 MB of MTA data load after first paint, in parallel.
const getJson = (u) => fetch(u).then((r) => { if (!r.ok) throw new Error(u); return r.json() })

function Root() {
  const [state, setState] = useState(null)
  const [error, setError] = useState(false)
  useEffect(() => {
    Promise.all([
      import('./App.jsx'),
      getJson(`${import.meta.env.BASE_URL}data/subwayData.json?v=22`),
      getJson(`${import.meta.env.BASE_URL}data/stations.json`),
      getJson(`${import.meta.env.BASE_URL}data/subwayLines.geojson`),
      getJson(`${import.meta.env.BASE_URL}data/safetyData.json?v=22`),
    ])
      .then(([mod, subwayData, stationsData, parsedGeojson, safetyData]) =>
        setState({ App: mod.default, subwayData, stationsData, parsedGeojson, safetyData }))
      .catch(() => setError(true))
  }, [])

  if (error || !state) {
    return (
      <div className="nn-hero nn-wait" data-cat="transit">
        <div className="nn-wrap">
          <p className="nn-big">{error ? 'The subway did not load.' : 'Checking the MTA.'}</p>
          <p className="nn-say">{error ? 'Check your connection and try again.' : 'Loading the map and line records.'}</p>
          {error && <button type="button" className="nn-solid" onClick={() => location.reload()}>Try again</button>}
          <img src={`${import.meta.env.BASE_URL}caps/subway-free.webp?v=1`} width="1200" height="1118" alt="" />
        </div>
      </div>
    )
  }
  const { App, ...data } = state
  return <App {...data} />
}

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <NycNowBar current="subway" />
    <Root />
  </StrictMode>,
)
