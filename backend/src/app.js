import Fastify from 'fastify'
import { attachPrisma } from './plugins/prisma.js'
import { authRoutes } from './routes/auth.js'

export function buildApp() {
  const app = Fastify({ logger: true })

  attachPrisma(app)
  app.register(authRoutes)
  app.get('/api/health', async () => ({ status: 'ok' }))

  return app
}
