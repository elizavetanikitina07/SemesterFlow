import bcrypt from 'bcrypt'

const registerSchema = {
  body: {
    type: 'object',
    required: ['name', 'email', 'password'],
    properties: {
      name: { type: 'string', minLength: 2, maxLength: 100 },
      email: { type: 'string', format: 'email', maxLength: 254 },
      password: { type: 'string', minLength: 8 },
    },
  },
  response: {
    201: {
      type: 'object',
      properties: {
        id: { type: 'integer' },
        name: { type: 'string' },
        email: { type: 'string' },
        createdAt: { type: 'string', format: 'date-time' },
      },
    },
  },
}

async function normalizeRegistration(request, reply) {
  const body = request.body
  if (!body || typeof body !== 'object' || Array.isArray(body)) return

  for (const field of ['name', 'email', 'password']) {
    if (Object.hasOwn(body, field) && typeof body[field] !== 'string') {
      return reply.code(400).send({ message: 'Имя, email и пароль должны быть строками' })
    }
  }

  if (body.name !== undefined) body.name = body.name.trim()
  if (body.email !== undefined) body.email = body.email.trim().toLowerCase()
}

export async function authRoutes(app) {
  app.post('/api/auth/register', {
    schema: registerSchema,
    preValidation: normalizeRegistration,
  }, async (request, reply) => {
    const { name, email, password } = request.body
    if (Buffer.byteLength(password, 'utf8') > 72) {
      return reply.code(400).send({ message: 'Пароль не должен превышать 72 байта' })
    }

    const conflict = { message: 'Пользователь с таким email уже существует' }
    const existing = await app.prisma.user.findUnique({ where: { email }, select: { id: true } })
    if (existing) return reply.code(409).send(conflict)

    const passwordHash = await bcrypt.hash(password, 12)
    try {
      const user = await app.prisma.user.create({
        data: { name, email, passwordHash },
        select: { id: true, name: true, email: true, createdAt: true },
      })
      return reply.code(201).send(user)
    } catch (error) {
      if (error.code === 'P2002') return reply.code(409).send(conflict)
      throw error
    }
  })
}
