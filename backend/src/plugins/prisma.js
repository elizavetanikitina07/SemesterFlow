import { fileURLToPath } from 'node:url'
import { PrismaMariaDb } from '@prisma/adapter-mariadb'
import { config } from 'dotenv'
import { PrismaClient } from '../generated/prisma/client.ts'

config({ path: fileURLToPath(new URL('../../.env', import.meta.url)), quiet: true })

export function attachPrisma(app) {
  const databaseUrl = process.env.DATABASE_URL
  if (!databaseUrl) {
    throw new Error('DATABASE_URL is required')
  }

  const url = new URL(databaseUrl)
  url.searchParams.set('allowPublicKeyRetrieval', 'true')

  const adapter = new PrismaMariaDb(url.toString())
  const prisma = new PrismaClient({ adapter })

  app.decorate('prisma', prisma)
  app.addHook('onClose', async () => {
    await prisma.$disconnect()
  })
}
