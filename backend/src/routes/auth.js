import bcrypt from 'bcrypt'

const publicUserProperties = {
  id: { type: 'integer' },
  name: { type: 'string' },
  email: { type: 'string' },
  createdAt: { type: 'string', format: 'date-time' },
}

const publicUserSelect = { id: true, name: true, email: true, createdAt: true }
const emailSchema = { type: 'string', format: 'email', maxLength: 254 }

const registerSchema = {
  body: {
    type: 'object',
    required: ['name', 'email', 'password'],
    properties: {
      name: { type: 'string', minLength: 2, maxLength: 100 },
      email: emailSchema,
      password: { type: 'string', minLength: 8 },
    },
  },
  response: {
    201: {
      type: 'object',
      properties: publicUserProperties,
    },
  },
}

const loginSchema = {
  body: {
    type: 'object',
    required: ['email', 'password'],
    properties: {
      email: emailSchema,
      password: { type: 'string', minLength: 1 },
    },
  },
  response: {
    200: {
      type: 'object',
      properties: {
        token: { type: 'string' },
        user: { type: 'object', properties: publicUserProperties },
      },
    },
  },
}

async function normalizeAuthFields(request, reply) {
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
    preValidation: normalizeAuthFields,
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
        select: publicUserSelect,
      })
      return reply.code(201).send(user)
    } catch (error) {
      if (error.code === 'P2002') return reply.code(409).send(conflict)
      throw error
    }
  })

  app.post('/api/auth/login', {
    schema: loginSchema,
    preValidation: normalizeAuthFields,
  }, async (request, reply) => {
    const { email, password } = request.body
    if (Buffer.byteLength(password, 'utf8') > 72) {
      return reply.code(400).send({ message: 'Пароль не должен превышать 72 байта' })
    }

    const account = await app.prisma.user.findUnique({
      where: { email },
      select: { ...publicUserSelect, passwordHash: true },
    })
    if (!account || !(await bcrypt.compare(password, account.passwordHash))) {
      return reply.code(401).send({ message: 'Неверный email или пароль' })
    }

    const { id, name, createdAt } = account
    const token = app.jwt.sign({ sub: String(id) })
    return reply.code(200).send({
      token,
      user: { id, name, email: account.email, createdAt },
    })
  })

  app.get('/api/auth/me', {
    preHandler: app.authenticate,
    schema: {
      response: {
        200: { type: 'object', properties: publicUserProperties },
      },
    },
  }, async (request, reply) => {
    const user = await app.prisma.user.findUnique({
      where: { id: request.userId },
      select: publicUserSelect,
    })
    if (!user) {
      return reply.code(401).send({ message: 'Пользователь токена больше не существует' })
    }
    return user
  })
}
