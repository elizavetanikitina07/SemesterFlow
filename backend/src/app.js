import Fastify from 'fastify'
import jwt from '@fastify/jwt'
import { attachAuth } from './plugins/auth.js'
import { attachPrisma } from './plugins/prisma.js'
import { authRoutes } from './routes/auth.js'
import { subjectRoutes } from './routes/subjects.js'
import { taskRoutes } from './routes/tasks.js'

export function buildApp() {
  const secret = process.env.JWT_SECRET
  if (!secret?.trim()) {
    throw new Error('JWT_SECRET is required')
  }

  const app = Fastify({ logger: true })

  attachPrisma(app)
  app.register(jwt, {
    secret,
    sign: { expiresIn: '24h' },
    verify: { requiredClaims: ['exp'] },
  })
  attachAuth(app)
  app.register(authRoutes)
  app.register(subjectRoutes)
  app.register(taskRoutes)
  app.get('/api/health', async () => ({ status: 'ok' }))

  return app
}
