import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { fetchLiveTrainsData } from './api/live-trains.js'
import fs from 'fs'

// The per-line table in the home page HTML, from the same data file the app loads.
function lineTable() {
  const d = JSON.parse(fs.readFileSync(new URL('./public/data/subwayData.json', import.meta.url), 'utf8'))
  const [from, to] = d.data_window_ttm.split(' - ')
  const nice = (l) => ({ JZ: 'J/Z', 'S Rock': 'Rockaway Park Shuttle', 'S Fkln': 'Franklin Av Shuttle', 'S 42nd': '42 St Shuttle' })[l] || l
  const pct = (x) => (x * 100).toFixed(1) + '%'
  const rows = [...d.lines].sort((a, b) => a.otp_pct - b.otp_pct)
    .map((l) => `<tr class="border-b border-zinc-800"><th scope="row" class="py-1 text-left">${nice(l.line)}</th><td class="py-1 text-right">${pct(l.otp_pct)}</td><td class="py-1 text-right">${pct(d.line_monthly[l.line].at(-1).otp)}</td><td class="py-1 text-right">${l.ttm_delays.toLocaleString('en-US')}</td></tr>`)
    .join('')
  return `<h2 class="mt-8 text-lg font-bold text-zinc-100">How often each subway line is on time</h2><table class="mt-3 w-full text-sm"><thead><tr class="border-b border-zinc-800"><th scope="col" class="py-1 text-left">Line</th><th scope="col" class="py-1 text-right">12 months</th><th scope="col" class="py-1 text-right">${to}</th><th scope="col" class="py-1 text-right">Delayed trains, 12 months</th></tr></thead><tbody>${rows}</tbody></table><p class="mt-2 text-xs">12 months is ${from} to ${to}. A train is on time if it reaches its last stop within five minutes of schedule and skips no planned stop. Source: MTA open data on <a class="underline" href="https://data.ny.gov">data.ny.gov</a> (<a class="underline" href="https://data.ny.gov/resource/f6rf-2a3t.json">on-time trips</a>, <a class="underline" href="https://data.ny.gov/resource/9zbp-wz3y.json">delayed trains</a>). NYC Subway App is not the MTA.</p>`
}

// Writes the questions in src/faq.json into the home page HTML, as text and as structured data.
function faqPlugin() {
  return {
    name: 'faq-html',
    transformIndexHtml(html) {
      if (!html.includes('<!--faq-->')) return html
      html = html.replace('<!--lines-->', () => lineTable())
      const faq = JSON.parse(fs.readFileSync(new URL('./src/faq.json', import.meta.url), 'utf8'))
      const esc = (t) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;')
      const ld = { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: faq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) }
      return html
        .replace('<!--faq-->', () => `<h2 class="mt-8 text-lg font-bold text-zinc-100">Questions</h2>${faq.map(([q, a]) => `<h3 class="mt-4 text-sm font-bold text-zinc-100">${esc(q)}</h3><p class="mt-1 text-sm">${esc(a)}</p>`).join('')}`)
        .replace('</head>', () => `<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, '\\u003c')}</script></head>`)
    },
  }
}

function liveTrainsDevPlugin() {
  return {
    name: 'live-trains-dev-api',
    configureServer(server) {
      server.middlewares.use('/subway/api/live-trains', async (req, res) => {
        try {
          const data = await fetchLiveTrainsData()
          res.setHeader('Content-Type', 'application/json')
          res.end(JSON.stringify(data))
        } catch (err) {
          res.statusCode = 500
          res.end(JSON.stringify({ error: String(err) }))
        }
      })
    },
  }
}

export default defineConfig({
  // Served at nycnow.app/subway (hub proxy); vercel.json maps /subway/* back to the root files.
  base: '/subway/',
  // The app, plus the plain ranking page at /lines that search engines can read.
  build: { rollupOptions: { input: ['index.html', 'lines/index.html'] } },
  plugins: [faqPlugin(), react(), tailwindcss(), liveTrainsDevPlugin()],
  server: {
    port: 5173,
    proxy: {
      '/subway/api/mta-alerts': {
        target: 'https://api-endpoint.mta.info',
        changeOrigin: true,
        rewrite: () => '/Dataservice/mtagtfsfeeds/camsys%2Fsubway-alerts.json',
      },
    },
  },
})
