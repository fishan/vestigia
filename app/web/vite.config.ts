import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [react(), {
    // Sign-in works only at the address known to the server, so the twin address leads there.
    name: 'one-address',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        if (!req.headers.host?.startsWith('127.0.0.1')) return next()
        res.writeHead(302, { Location: `http://localhost:5173${req.url}` }).end()
      })
    },
  }],
  build: { outDir: 'dist', emptyOutDir: true, assetsInlineLimit: 0 },
  server: { port: 5173, strictPort: true, fs: { allow: ['.', '../node_modules', '../../docs'] }, proxy: { '/api': { target: 'http://127.0.0.1:3000', changeOrigin: false, xfwd: true }, '/SKILL.md': 'http://127.0.0.1:3000' } },
})
