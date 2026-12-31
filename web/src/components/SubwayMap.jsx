import React, { useEffect, useRef } from 'react'
import L from 'leaflet'

function getSeverityColor(val, min, max) {
  const ratio = Math.max(0, Math.min(1, (val - min) / (max - min || 1)))
  if (ratio < 0.33) return '#23a77c' // green
  if (ratio < 0.66) return '#e6b800' // amber
  return '#b8352b' // red
}

const ROUTE_COLORS = {
  '1': '#EE352E', '2': '#EE352E', '3': '#EE352E',
  '4': '#00933C', '5': '#00933C', '6': '#00933C',
  '7': '#B933AD',
  'A': '#0039A6', 'C': '#0039A6', 'E': '#0039A6',
  'B': '#FF6319', 'D': '#FF6319', 'F': '#FF6319', 'M': '#FF6319',
  'G': '#6CBE45',
  'J': '#996633', 'Z': '#996633',
  'L': '#A7A9AC',
  'N': '#FCCC0A', 'Q': '#FCCC0A', 'R': '#FCCC0A', 'W': '#FCCC0A',
}

export default function SubwayMap({
  geojson,
  stations,
  lineStatsMap,
  novelFixes,
  activeFixes,
  selectedLine,
  selectedFix,
  selectedStation,
  resetViewTick,
  topInset = 0,
  bottomInset = 0,
  mapMode,
  showStations,
  showFixes,
  liveTrains = [],
  showTrains = true,
  liveAlertPins = [],
  selectedAlert = null,
  stationSafetyMap = {},
  bikeDocks = [],
  showBikeDocks = false,
  selectedBikeDock = null,
  bikeCenter = null,
  onSelectLine,
  onSelectFix,
  onSelectAlert,
  onSelectBikeDock,
}) {
  const mapContainerRef = useRef(null)
  const mapRef = useRef(null)
  const linesLayerRef = useRef(null)
  const stationsLayerRef = useRef(null)
  const trainsLayerRef = useRef(null)
  const alertsLayerRef = useRef(null)
  const fixesLayerRef = useRef(null)
  const bikeLanesLayerRef = useRef(null)
  const bikesLayerRef = useRef(null)
  const bikeLanesCacheRef = useRef(null)
  const wasBikeModeRef = useRef(false)
  // Space covered by overlaid UI (mobile header / bottom sheet), so targets land in the visible map area.
  const insetRef = useRef({ top: 0, bottom: 0 })
  insetRef.current = { top: topInset, bottom: bottomInset }
  useEffect(() => {
    L.Popup.prototype.options.autoPanPaddingTopLeft = L.point(12, topInset + 12)
    L.Popup.prototype.options.autoPanPaddingBottomRight = L.point(12, bottomInset + 12)
  }, [topInset, bottomInset])
  const flyVisible = (map, latlng, zoom, opts) => {
    const { top, bottom } = insetRef.current
    if (!top && !bottom) return map.flyTo(latlng, zoom, opts)
    const pt = map.project(latlng, zoom).add([0, (bottom - top) / 2])
    return map.flyTo(map.unproject(pt, zoom), zoom, opts)
  }

  useEffect(() => {
    if (mapRef.current) return
    const map = L.map(mapContainerRef.current, {
      center: [40.7306, -73.965],
      zoom: 12,
      minZoom: 10,
      maxZoom: 16,
      zoomControl: false,
      preferCanvas: true,
      scrollWheelZoom: false, // the page scrolls over the map; a click turns wheel zoom on
      // On a touch screen one finger scrolls the page. Two fingers move and zoom the map.
      dragging: !window.matchMedia('(pointer: coarse)').matches,
    })

    map.on('click focus', () => map.scrollWheelZoom.enable())
    map.on('mouseout blur', () => map.scrollWheelZoom.disable())
    L.control.zoom({ position: 'bottomright' }).addTo(map)
    map.attributionControl.setPrefix(false)

    // Native dark basemap (crisper than inverting light tiles) + label overlay.
    const esri = 'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/'
    L.tileLayer(esri + 'World_Light_Gray_Base/MapServer/tile/{z}/{y}/{x}', {
      attribution: '&copy; Esri, HERE, Garmin &middot; &copy; OpenStreetMap',
      maxZoom: 16,
      maxNativeZoom: 16,
      className: 'nn-base',
    }).addTo(map)
    L.tileLayer(esri + 'World_Light_Gray_Reference/MapServer/tile/{z}/{y}/{x}', {
      maxZoom: 16,
      opacity: 0.8,
      className: 'nn-ref',
    }).addTo(map)

    linesLayerRef.current = L.layerGroup().addTo(map)
    stationsLayerRef.current = L.layerGroup().addTo(map)
    trainsLayerRef.current = L.layerGroup().addTo(map)
    alertsLayerRef.current = L.layerGroup().addTo(map)
    fixesLayerRef.current = L.layerGroup().addTo(map)
    bikeLanesLayerRef.current = L.layerGroup().addTo(map)
    bikesLayerRef.current = L.layerGroup().addTo(map)

    mapRef.current = map
    return () => {
      map.remove()
      mapRef.current = null
    }
  }, [])

  // Render Subway Lines GeoJSON
  useEffect(() => {
    const map = mapRef.current
    const layer = linesLayerRef.current
    if (!map || !layer || !geojson) return

    layer.clearLayers()

    L.geoJSON(geojson, {
      interactive: !showBikeDocks,
      style: (feature) => {
        if (showBikeDocks) {
          return { color: '#475569', weight: 1.5, opacity: 0.06 }
        }
        const statKey = feature.properties.stat_key
        const stats = lineStatsMap[statKey]
        const alertRoutes = selectedAlert?.routes || []
        const matchesAlert =
          alertRoutes.length > 0 &&
          (alertRoutes.includes(statKey) ||
            (statKey === 'JZ' && (alertRoutes.includes('J') || alertRoutes.includes('Z'))))
        const isSelected = selectedAlert ? matchesAlert : !selectedLine || statKey === selectedLine

        let color = feature.properties.color || '#64748b'
        let weight = isSelected ? (matchesAlert ? 6 : 4) : 2
        let opacity = isSelected ? (matchesAlert ? 0.98 : 0.88) : 0.14

        if (mapMode === 'delays' && stats) {
          color = getSeverityColor(stats.ttm_delays, 10000, 41000)
          weight = isSelected ? 2.5 + (stats.ttm_delays / 41000) * 4 : 2
        } else if (mapMode === 'downtime' && stats) {
          color = getSeverityColor(stats.planned_row_delays, 1500, 9600)
          weight = isSelected ? 2.5 + (stats.planned_row_delays / 9600) * 4 : 2
        } else if (mapMode === 'otp' && stats) {
          color = getSeverityColor(1 - stats.otp_pct, 0.10, 0.29)
          weight = isSelected ? 4.5 : 2
        } else if (mapMode === 'safety' && stats) {
          color = getSeverityColor(stats.police_medical_delays, 800, 5200)
          weight = isSelected ? 2.5 + (stats.police_medical_delays / 5200) * 4 : 2
        }

        if (matchesAlert) {
          color = '#e6b800'
          weight = 6
          opacity = 0.98
        }

        return { color, weight, opacity }
      },
      onEachFeature: (feature, lyr) => {
        if (showBikeDocks) return
        const statKey = feature.properties.stat_key
        const stats = lineStatsMap[statKey]
        lyr.on('click', () => {
          onSelectLine(statKey)
        })
        if (stats) {
          lyr.bindTooltip(
            `<div class="text-xs font-sans">
              <div class="font-bold text-zinc-100">${stats.name}</div>
              <div class="text-slate-300">Delayed trains (1 yr): <span class="text-rose-300 font-semibold">${stats.ttm_delays.toLocaleString()}</span></div>
              <div class="text-slate-300">On-time rate: <span class="text-amber-300 font-semibold">${(stats.otp_pct * 100).toFixed(0)}%</span></div>
              <div class="text-slate-300">Police and medical delays: <span class="text-sky-300 font-semibold">${stats.police_medical_delays.toLocaleString()}</span></div>
            </div>`,
            { sticky: true, direction: 'top', opacity: 0.95 }
          )
        }
      },
    }).addTo(layer)
  }, [geojson, lineStatsMap, selectedLine, selectedAlert, mapMode, showBikeDocks, onSelectLine])

  // Render Stations
  useEffect(() => {
    const layer = stationsLayerRef.current
    if (!layer || !stations) return
    layer.clearLayers()
    if (!showStations || showBikeDocks) return

    stations.forEach((st) => {
      const matchesLine =
        !selectedLine ||
        st.routes.includes(selectedLine) ||
        (selectedLine === 'JZ' && (st.routes.includes('J') || st.routes.includes('Z'))) ||
        (selectedLine.startsWith('S ') && st.routes.includes('S'))

      if (selectedLine && !matchesLine) return

      const isHub = st.routes.length >= 3
      const safetyInfo = stationSafetyMap[st.id]
      const safetyScore = safetyInfo?.safetyScore
      const safetyColor =
        safetyScore >= 8.0 ? '#23a77c' : safetyScore >= 6.2 ? '#e6b800' : '#b8352b'
      const isSafetyMode = mapMode === 'safety' && safetyInfo

      const marker = L.circleMarker([st.lat, st.lon], {
        radius: isSafetyMode ? (isHub ? 6 : 4.5) : isHub ? 4.5 : 2.8,
        color: isSafetyMode ? '#f7f7f5' : '#2e3132',
        weight: isHub ? 1.5 : 1,
        fillColor: isSafetyMode ? safetyColor : isHub ? '#23a77c' : '#f7f7f5',
        fillOpacity: isSafetyMode || selectedLine ? 0.95 : 0.72,
      })

      marker.bindPopup(
        `<div class="text-xs space-y-1 min-w-[190px]">
          <div class="font-bold text-sm text-zinc-100">${st.name}</div>
          <div class="text-slate-400">${st.line_name} • ${st.structure}</div>
          ${
            safetyInfo
              ? `<div class="flex items-center justify-between pt-1 border-t border-slate-800">
                   <span class="text-slate-300">Safety score:</span>
                   <span class="font-bold" style="color:${safetyColor}">${safetyInfo.safetyScore} / 10 (${safetyInfo.safetyLabel})</span>
                 </div>`
              : ''
          }
          <div class="flex flex-wrap gap-1 pt-1">
            ${st.routes.map((r) => `<span class="px-1.5 py-0.5 rounded bg-slate-800 text-slate-100 font-bold">${r}</span>`).join('')}
          </div>
          <div class="text-[0.6875rem] text-slate-300 pt-1">
            ADA accessible: <span class="${st.ada ? 'text-emerald-400' : 'text-rose-400'} font-semibold">${st.ada ? 'Yes' : 'No'}</span>
          </div>
        </div>`
      )
      marker.addTo(layer)
    })
  }, [stations, selectedLine, showStations, mapMode, stationSafetyMap, showBikeDocks])

  // Render Live Moving Trains (GTFS-RT)
  useEffect(() => {
    const layer = trainsLayerRef.current
    if (!layer) return
    layer.clearLayers()
    if (!showTrains || showBikeDocks || !liveTrains.length) return

    liveTrains.forEach((tr) => {
      const matchesLine =
        !selectedLine ||
        tr.route === selectedLine ||
        (selectedLine === 'JZ' && (tr.route === 'J' || tr.route === 'Z')) ||
        (selectedLine.startsWith('S ') && tr.route.includes('S'))

      if (!matchesLine) return

      const bg = ROUTE_COLORS[tr.route] || '#71717a'
      const isYellow = ['N', 'Q', 'R', 'W'].includes(tr.route)
      const marker = L.circleMarker([tr.lat, tr.lon], {
        radius: selectedLine ? 6 : 4.5,
        color: '#ffffff',
        weight: 1.5,
        fillColor: bg,
        fillOpacity: 0.95,
      })

      marker.bindTooltip(
        `<div class="text-xs font-sans">
          <div class="font-bold" style="color:${isYellow ? 'var(--nn-yellow)' : 'var(--nn-ink)'}">${tr.route} Train (${tr.dir === 'N' ? 'Northbound' : tr.dir === 'S' ? 'Southbound' : 'Live'})</div>
          <div class="text-slate-300">${tr.status === 'STOPPED' ? 'At' : 'Approaching'} ${tr.stopName}</div>
        </div>`,
        { direction: 'top', offset: [0, -6] }
      )
      marker.addTo(layer)
    })
  }, [liveTrains, showTrains, selectedLine, showBikeDocks])

  // Render Live Police / Track / Emergency Alert Pins
  useEffect(() => {
    const map = mapRef.current
    const layer = alertsLayerRef.current
    if (!layer) return
    layer.clearLayers()
    if (showBikeDocks || !liveAlertPins.length) return

    let focusedMarker = null
    let focusedCoords = null

    liveAlertPins.forEach((pin) => {
      const isPolice = pin.isPolice
      const isHighlighted = selectedAlert && pin.alertId === selectedAlert.id
      const iconHtml = `
        <div class="flex items-center justify-center w-8 h-8 -ml-4 -mt-4 cursor-pointer">
          <span class="inline-flex items-center justify-center rounded-md font-extrabold shadow-md border transition-transform ${
            isHighlighted
              ? 'w-7 h-7 text-xs scale-110 ring-4 ring-amber-400/70 border-white ' +
                (isPolice ? 'bg-rose-500 text-white' : 'bg-amber-400 text-zinc-950')
              : 'w-5 h-5 text-[0.625rem] border-white ' +
                (isPolice ? 'bg-rose-600 text-white' : 'bg-amber-500 text-zinc-950')
          }">!</span>
        </div>
      `
      const icon = L.divIcon({
        html: iconHtml,
        className: '',
        iconSize: [32, 32],
        iconAnchor: [16, 16],
      })
      const marker = L.marker([pin.lat, pin.lon], {
        icon,
        zIndexOffset: isHighlighted ? 900 : 450,
      })
      marker.on('click', () => {
        onSelectAlert?.(pin)
      })
      marker.bindPopup(
        `<div class="text-xs space-y-1 max-w-[240px]">
          <div class="font-bold ${isPolice ? 'text-rose-400' : 'text-amber-300'}">${isPolice ? 'Live police or track incident' : 'Live service alert'}</div>
          <div class="text-zinc-100 font-semibold">${pin.stationName} (${pin.routes.join(', ')})</div>
          <div class="text-slate-300 leading-relaxed">${pin.header}</div>
        </div>`
      )
      marker.addTo(layer)

      if (isHighlighted && !focusedMarker) {
        focusedMarker = marker
        focusedCoords = [pin.lat, pin.lon]
      }
    })

    if (map && focusedMarker && focusedCoords) {
      flyVisible(map, focusedCoords, 14, { duration: 0.75 })
      focusedMarker.openPopup()
    }
  }, [liveAlertPins, selectedAlert, showBikeDocks, onSelectAlert])

  // Render Novel Engineering Fixes Pins
  useEffect(() => {
    const map = mapRef.current
    const layer = fixesLayerRef.current
    if (!map || !layer || !novelFixes) return
    layer.clearLayers()
    if (!showFixes || showBikeDocks) return

    novelFixes.forEach((fx) => {
      const isEnabled = !!activeFixes[fx.id]
      const isFocused = selectedFix?.id === fx.id

      const iconHtml = `
        <div class="relative flex items-center justify-center w-7 h-7 -ml-3.5 -mt-3.5 cursor-pointer transition-transform hover:scale-110">
          <span class="inline-flex items-center justify-center rounded-full w-6 h-6 text-[0.625rem] font-bold shadow-md border ${
            isEnabled
              ? 'bg-emerald-500 text-zinc-950 border-white'
              : isFocused
              ? 'nn-pin-on'
              : 'bg-zinc-900 text-zinc-100 border-zinc-400'
          }">
            ${fx.id.replace('FIX-', '')}
          </span>
        </div>
      `

      const icon = L.divIcon({
        html: iconHtml,
        className: '',
        iconSize: [32, 32],
        iconAnchor: [16, 16],
      })

      const marker = L.marker([fx.lat, fx.lon], { icon, zIndexOffset: 500 })
      marker.on('click', () => {
        onSelectFix(fx)
        flyVisible(map, [fx.lat, fx.lon], 14, { duration: 0.75 })
      })
      marker.bindTooltip(
        `<div class="text-xs max-w-[240px]">
          <div class="font-bold text-cyan-300">${fx.id}: ${fx.title}</div>
          <div class="text-slate-300 mt-0.5">${fx.location}</div>
          <div class="text-emerald-400 font-semibold mt-1">Our estimate: ${(fx.est_delay_reduction_pct * 100).toFixed(0)}% fewer delays</div>
        </div>`,
        { direction: 'top', offset: [0, -12] }
      )
      marker.addTo(layer)
    })
  }, [novelFixes, activeFixes, selectedFix, showFixes, showBikeDocks, onSelectFix])

  const firstFixRef = useRef(selectedFix)
  useEffect(() => {
    const map = mapRef.current
    if (!map || !selectedFix || selectedFix === firstFixRef.current) return
    firstFixRef.current = null
    flyVisible(map, [selectedFix.lat, fxLat(selectedFix)], 14, { duration: 0.75 })
  }, [selectedFix])

  useEffect(() => {
    const map = mapRef.current
    if (!map || !selectedStation) return
    flyVisible(map, [selectedStation.lat, selectedStation.lon], 15, { duration: 0.8 })
  }, [selectedStation])

  useEffect(() => {
    const map = mapRef.current
    if (!map || !resetViewTick) return
    flyVisible(map, [40.7306, -73.965], 12, { duration: 0.75 })
  }, [resetViewTick])

  // Render NYC DOT Bike Lanes when Citi Bike mode is active
  useEffect(() => {
    const map = mapRef.current
    const layer = bikeLanesLayerRef.current
    if (!layer) return
    layer.clearLayers()
    if (!showBikeDocks) {
      wasBikeModeRef.current = false
      return
    }

    if (map && bikeCenter && wasBikeModeRef.current !== bikeCenter) {
      wasBikeModeRef.current = bikeCenter
      flyVisible(map, [bikeCenter.lat, bikeCenter.lon], 15, { duration: 0.75 })
    }

    let cancelled = false
    const renderLanes = (fc) => {
      if (cancelled || !bikeLanesLayerRef.current) return
      bikeLanesLayerRef.current.clearLayers()
      L.geoJSON(fc, {
        style: (feature) => {
          const cls = feature.properties?.facilitycl
          if (cls === 'I') return { color: '#23a77c', weight: 2.6, opacity: 0.88 }
          if (cls === 'II') return { color: '#2e7d9a', weight: 1.9, opacity: 0.78 }
          return { color: '#6b6fb5', weight: 1.3, opacity: 0.55, dashArray: '4 4' }
        },
        onEachFeature: (feature, lyr) => {
          const p = feature.properties || {}
          const clsLabel =
            p.facilitycl === 'I'
              ? 'Protected or greenway (class I)'
              : p.facilitycl === 'II'
              ? 'Striped bike lane (class II)'
              : 'Shared or signed route'
          const street = p.street || 'NYC bike route'
          const span = p.fromstreet && p.tostreet ? `${p.fromstreet} → ${p.tostreet}` : ''
          lyr.bindTooltip(
            `<div class="text-xs">
              <div class="font-bold text-emerald-300">${street}</div>
              <div class="text-slate-200">${p.ft_facilit || clsLabel}</div>
              ${span ? `<div class="text-slate-400 text-[0.6875rem]">${span}</div>` : ''}
            </div>`,
            { sticky: true, direction: 'top', opacity: 0.95 }
          )
        },
      }).addTo(bikeLanesLayerRef.current)
    }

    if (bikeLanesCacheRef.current) {
      renderLanes(bikeLanesCacheRef.current)
      return
    }

    fetch(
      "https://data.cityofnewyork.us/resource/mzxg-pwib.geojson?$where=status='Current'&$select=the_geom,facilitycl,street,fromstreet,tostreet,ft_facilit&$limit=6000"
    )
      .then((r) => (r.ok ? r.json() : null))
      .then((fc) => {
        if (fc?.features?.length) {
          bikeLanesCacheRef.current = fc
          renderLanes(fc)
        }
      })
      .catch(() => {})

    return () => {
      cancelled = true
    }
  }, [showBikeDocks, bikeCenter])

  // Render Citi Bike Docks when Bikes tab is active
  useEffect(() => {
    const map = mapRef.current
    const layer = bikesLayerRef.current
    if (!layer) return
    layer.clearLayers()
    if (!showBikeDocks || !bikeDocks.length) return

    let focusedMarker = null
    let focusedCoords = null

    bikeDocks.forEach((dock) => {
      const isSelected = selectedBikeDock?.id === dock.id
      const isHigh = dock.renting === 1 && dock.ebikes >= 2 && dock.disabled <= 2
      const isWarn = dock.renting === 1 && dock.ebikes >= 1 && !isHigh
      const fill = isHigh ? '#23a77c' : isWarn ? '#e6b800' : '#6a6e70'

      const marker = L.circleMarker([dock.lat, dock.lon], {
        radius: isSelected ? 10 : isHigh ? 7.5 : 5.5,
        color: isSelected ? getComputedStyle(document.documentElement).getPropertyValue('--nn-ink').trim() : '#f7f7f5',
        weight: isSelected ? 2.5 : 1.5,
        fillColor: fill,
        fillOpacity: 0.95,
      })

      marker.on('click', () => onSelectBikeDock?.(dock))
      marker.bindPopup(
        `<div class="text-xs space-y-1 min-w-[200px]">
          <div class="font-bold text-sm text-zinc-100">${dock.name}</div>
          <div class="flex items-center justify-between pt-1">
            <span class="text-slate-300">Working e-bikes:</span>
            <span class="font-bold" style="color:${fill}">${dock.ebikes}</span>
          </div>
          <div class="flex items-center justify-between">
            <span class="text-slate-400">Total bikes and open docks:</span>
            <span class="text-slate-200">${dock.bikes} / ${dock.docks}</span>
          </div>
          <div class="flex items-center justify-between">
            <span class="text-slate-400">Disabled bikes flagged:</span>
            <span class="${dock.disabled > 0 ? 'text-rose-400 font-semibold' : 'text-emerald-400'}">${dock.disabled}</span>
          </div>
        </div>`
      )
      marker.addTo(layer)

      if (isSelected) {
        focusedMarker = marker
        focusedCoords = [dock.lat, dock.lon]
      }
    })

    if (map && focusedMarker && focusedCoords) {
      flyVisible(map, focusedCoords, 15, { duration: 0.75 })
      focusedMarker.openPopup()
    }
  }, [bikeDocks, showBikeDocks, selectedBikeDock, onSelectBikeDock])

  // The screen changes size when the panel opens or the strip wraps, so the map has to be told.
  useEffect(() => {
    const el = mapContainerRef.current
    if (!el || typeof ResizeObserver === 'undefined') return
    const ro = new ResizeObserver(() => mapRef.current?.invalidateSize({ pan: false }))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  return <div ref={mapContainerRef} className="w-full h-full z-0" />
}

function fxLat(fx) {
  return fx.lon
}
