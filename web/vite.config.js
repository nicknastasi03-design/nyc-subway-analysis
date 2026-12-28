import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { fetchLiveTrainsData } from './api/live-trains.js'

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
  plugins: [react(), tailwindcss(), liveTrainsDevPlugin()],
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
