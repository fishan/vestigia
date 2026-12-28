import { existsSync } from 'node:fs'
import { join } from 'node:path'
import express from 'express'
import { createApi, type Services } from './http.ts'
import { routes } from './routes.ts'

const CSP = "default-src 'none'; script-src 'self'; style-src 'self'; font-src 'self'; img-src 'self'; connect-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'"

export function createApp(services: Services) {
  const app = express()
  app.disable('x-powered-by')
  app.set('trust proxy', services.config.trustProxy)
  app.use('/api/v1', createApi(services, routes))

  const web = join(import.meta.dirname, '../web/dist')
  if (existsSync(web)) {
    app.use((_req, res, next) => {
      res.set({ 'Content-Security-Policy': CSP, 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer' })
      next()
    })
    app.use(express.static(web))
    app.get('/', (_req, res) => res.sendFile(join(web, 'index.html')))
  }
  return app
}
