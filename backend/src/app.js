import Fastify from 'fastify'
import { attachPrisma } from './plugins/prisma.js'

export function buildApp() {
  const app = Fastify({ logger: true })

  attachPrisma(app)
  app.get('/api/health', async () => ({ status: 'ok' }))

  return app
}
