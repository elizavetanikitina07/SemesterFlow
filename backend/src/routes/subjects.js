const subjectBodySchema = {
  type: 'object',
  additionalProperties: false,
  properties: {
    name: { type: 'string', minLength: 1, maxLength: 150 },
    description: { type: 'string', maxLength: 2000 },
  },
}

const subjectIdSchema = {
  type: 'object',
  required: ['id'],
  properties: {
    id: { type: 'string', pattern: '^[1-9][0-9]*$', maxLength: 10 },
  },
}

const maxSubjectId = 2147483647
const missingUser = { message: 'Пользователь токена больше не существует' }
const missingSubject = { message: 'Дисциплина не найдена' }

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
  async function requireExistingUser(request, reply) {
    const user = await app.prisma.user.findUnique({
      where: { id: request.userId },
      select: { id: true },
    })
    if (!user) return reply.code(401).send(missingUser)
  }

  async function validateSubjectId(request, reply) {
    if (Number(request.params.id) > maxSubjectId) {
      return reply.code(400).send({ message: 'Идентификатор дисциплины вне допустимого диапазона' })
    }
  }

  const requireUser = [app.authenticate, requireExistingUser]
  const requireSubjectUser = [app.authenticate, validateSubjectId, requireExistingUser]

  app.get('/api/subjects', { preHandler: requireUser }, async (request) => {
    return app.prisma.subject.findMany({
      where: { userId: request.userId },
      orderBy: [{ name: 'asc' }, { id: 'asc' }],
    })
  })

  app.post('/api/subjects', {
    schema: { body: { ...subjectBodySchema, required: ['name'] } },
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

  app.patch('/api/subjects/:id', {
    schema: {
      params: subjectIdSchema,
      body: { ...subjectBodySchema, minProperties: 1 },
    },
    preValidation: normalizeSubject,
    preHandler: requireSubjectUser,
  }, async (request, reply) => {
    const { name, description } = request.body
    const data = {}
    if (name !== undefined) data.name = name
    if (description !== undefined) data.description = description.trim() || null

    try {
      return await app.prisma.subject.update({
        where: { id: Number(request.params.id), userId: request.userId },
        data,
      })
    } catch (error) {
      if (error.code === 'P2025') return reply.code(404).send(missingSubject)
      throw error
    }
  })

  app.delete('/api/subjects/:id', {
    schema: { params: subjectIdSchema },
    preHandler: requireSubjectUser,
  }, async (request, reply) => {
    try {
      await app.prisma.subject.delete({
        where: { id: Number(request.params.id), userId: request.userId },
      })
      return reply.code(204).send()
    } catch (error) {
      if (error.code === 'P2025') return reply.code(404).send(missingSubject)
      throw error
    }
  })
}
