import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { fetchLiveTrainsData } from './api/live-trains.js'
import fs from 'fs'

// Writes the questions in src/faq.json into the home page HTML, as text and as structured data.
function faqPlugin() {
  return {
    name: 'faq-html',
    transformIndexHtml(html) {
      if (!html.includes('<!--faq-->')) return html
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
