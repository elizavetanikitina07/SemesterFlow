const createSubjectSchema = {
  body: {
    type: 'object',
    required: ['name'],
    additionalProperties: false,
    properties: {
      name: { type: 'string', minLength: 1, maxLength: 150 },
      description: { type: 'string', maxLength: 2000 },
    },
  },
}

const missingUser = { message: 'Пользователь токена больше не существует' }

async function normalizeSubject(request, reply) {
  const body = request.body
  if (!body || typeof body !== 'object' || Array.isArray(body)) return

  for (const [field, value] of Object.entries(body)) {
    if (field !== 'name' && field !== 'description') {
      return reply.code(400).send({ message: 'Допустимы только поля name и description' })
    }
    if (typeof value !== 'string') {
      return reply.code(400).send({ message: 'Название и описание должны быть строками' })
    }
  }

  if (body.name !== undefined) body.name = body.name.trim()
}

export async function subjectRoutes(app) {
  app.get('/api/subjects', { preHandler: app.authenticate }, async (request, reply) => {
    const userId = request.userId
    const user = await app.prisma.user.findUnique({ where: { id: userId }, select: { id: true } })
    if (!user) return reply.code(401).send(missingUser)

    return app.prisma.subject.findMany({
      where: { userId },
      orderBy: [{ name: 'asc' }, { id: 'asc' }],
    })
  })

  app.post('/api/subjects', {
    schema: createSubjectSchema,
    preValidation: normalizeSubject,
    preHandler: app.authenticate,
  }, async (request, reply) => {
    const { name, description } = request.body
    try {
      const subject = await app.prisma.subject.create({
        data: {
          name,
          description: description?.trim() || null,
          user: { connect: { id: request.userId } },
        },
      })
      return reply.code(201).send(subject)
    } catch (error) {
      if (error.code === 'P2025' || error.code === 'P2003') {
        return reply.code(401).send(missingUser)
      }
      throw error
    }
  })
}
