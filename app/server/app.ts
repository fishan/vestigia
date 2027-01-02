import { existsSync } from 'node:fs'
import { join } from 'node:path'
import express from 'express'
import { createApi, type Services } from './http.ts'
import { assistantRoutes } from './assistant.ts'
import { branchRoutes } from './branches.ts'
import { shelfRoutes } from './shelf.ts'
import { themeRoutes } from './themes.ts'
import { noteRoutes } from './notes.ts'
import { adminRoutes } from './admin.ts'
import { memoryRoutes } from './memories.ts'
import { aboutRoutes } from './about.ts'
import { agentRoutes } from './agents.ts'
import { circleRoutes } from './circles.ts'
import { collectionRoutes } from './collections.ts'
import { exportRoutes } from './export.ts'
import { farewellRoutes } from './farewell.ts'
import { feedbackRoutes } from './feedback.ts'
import { legacyRoutes } from './legacy.ts'
import { lifeRoutes } from './life.ts'
import { createMcp } from './mcp.ts'
import { createReading, readingRoutes } from './reading.ts'
import { newsRoutes } from './news.ts'
import { overviewRoutes } from './overview.ts'
import { peopleRoutes } from './people.ts'
import { routes } from './routes.ts'

const CSP = "default-src 'none'; script-src 'self'; style-src 'self'; font-src 'self'; img-src 'self' blob:; media-src 'self' blob:; connect-src 'self'; manifest-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'"

export function createApp(services: Services) {
  const app = express()
  app.disable('x-powered-by')
  app.set('trust proxy', services.config.trustProxy)
  if (services.config.production) {
    app.use((_req, res, next) => {
      res.set('Strict-Transport-Security', 'max-age=31536000')
      // While only invited people come here, search engines have nothing to look for.
      if (services.config.registration === 'invited') res.set('X-Robots-Tag', 'noindex')
      next()
    })
  }
  const { phoneOrigin } = services.config
  if (phoneOrigin) {
    // In development a phone often opens this port first. Without https it would get no microphone, camera, or sign-in.
    app.use((req, res, next) => {
      if (req.hostname !== new URL(phoneOrigin).hostname || req.path.startsWith('/api/')) return next()
      res.redirect(302, `${phoneOrigin}${req.originalUrl}`)
    })
  }
  app.use('/api/v1', createApi(services, [...routes, ...memoryRoutes, ...branchRoutes, ...shelfRoutes, ...themeRoutes, ...noteRoutes, ...assistantRoutes, ...peopleRoutes, ...newsRoutes, ...agentRoutes, ...readingRoutes, ...overviewRoutes, ...aboutRoutes, ...collectionRoutes, ...circleRoutes, ...lifeRoutes, ...legacyRoutes, ...farewellRoutes, ...exportRoutes, ...feedbackRoutes, ...adminRoutes]))
  app.use(createReading(services))
  app.use(createMcp(services))

  const web = services.config.webDir
  if (existsSync(web)) {
    app.use((_req, res, next) => {
      res.set({ 'Content-Security-Policy': CSP, 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer', 'Permissions-Policy': 'camera=(self), microphone=(self), geolocation=()' })
      next()
    })
    app.use(express.static(web))
    // The panel is a page of the application, but people type its address.
    app.get('/admin', (_req, res) => res.redirect(302, '/#/admin'))
    app.get('/', (_req, res) => res.sendFile(join(web, 'index.html')))
  }
  return app
}
