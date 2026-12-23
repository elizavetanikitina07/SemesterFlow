const taskFieldTypes = {
  subjectId: 'number',
  title: 'string',
  deadline: 'string',
  description: 'string',
  status: 'string',
  grade: 'number',
}

const createTaskSchema = {
  body: {
    type: 'object',
    required: ['subjectId', 'title', 'deadline'],
    additionalProperties: false,
    properties: {
      subjectId: { type: 'integer', minimum: 1, maximum: 2147483647 },
      title: { type: 'string', minLength: 1, maxLength: 200 },
      deadline: { type: 'string' },
      description: { type: 'string', maxLength: 2000 },
      status: { type: 'string', enum: ['TODO', 'IN_PROGRESS', 'COMPLETED'] },
      grade: { type: ['integer', 'null'], minimum: 1, maximum: 5 },
    },
  },
}

const includeSubject = { subject: { select: { id: true, name: true } } }
const deadlinePattern = /^(\d{4}-\d{2}-\d{2})T((?:[01]\d|2[0-3]):[0-5]\d)(?::([0-5]\d)(?:[.,](\d+))?)?(Z|[+-](?:[01]\d|2[0-3])(?::?[0-5]\d)?)$/

function parseDeadline(value) {
  const match = deadlinePattern.exec(value)
  if (!match) return null

  const [, day, time, seconds = '00', fraction = '', zone] = match
  const calendarDay = new Date(`${day}T00:00:00.000Z`)
  if (!Number.isFinite(calendarDay.getTime()) || calendarDay.toISOString().slice(0, 10) !== day) {
    return null
  }

  const milliseconds = fraction.slice(0, 3).padEnd(3, '0')
  const offset = zone === 'Z' ? zone : zone.replace(':', '').padEnd(5, '0')
  const deadline = new Date(`${day}T${time}:${seconds}.${milliseconds}${offset}`)
  const year = deadline.getUTCFullYear()
  return year >= 1000 && year <= 9999 ? deadline : null
}

async function normalizeTask(request, reply) {
  const body = request.body
  if (!body || typeof body !== 'object' || Array.isArray(body)) return

  for (const [field, value] of Object.entries(body)) {
    if (!Object.hasOwn(taskFieldTypes, field)) {
      return reply.code(400).send({ message: 'Запрос содержит недопустимое поле' })
    }
    if (typeof value !== taskFieldTypes[field] && !(field === 'grade' && value === null)) {
      return reply.code(400).send({ message: `Неверный тип поля ${field}` })
    }
  }

  if (body.title !== undefined) body.title = body.title.trim()
}

export async function taskRoutes(app) {
  async function requireExistingUser(request, reply) {
    const user = await app.prisma.user.findUnique({
      where: { id: request.userId },
      select: { id: true },
    })
    if (!user) return reply.code(401).send({ message: 'Пользователь токена больше не существует' })
  }

  const requireUser = [app.authenticate, requireExistingUser]

  app.get('/api/tasks', { preHandler: requireUser }, async (request) => {
    return app.prisma.task.findMany({
      where: { subject: { userId: request.userId } },
      orderBy: [{ deadline: 'asc' }, { id: 'asc' }],
      include: includeSubject,
    })
  })

  app.post('/api/tasks', {
    schema: createTaskSchema,
    preValidation: normalizeTask,
    preHandler: requireUser,
  }, async (request, reply) => {
    const { subjectId, title, description, status = 'TODO', grade = null } = request.body
    const deadline = parseDeadline(request.body.deadline)
    if (!deadline) {
      return reply.code(400).send({ message: 'Укажите корректный дедлайн в формате ISO 8601 с часовым поясом' })
    }

    try {
      const task = await app.prisma.task.create({
        data: {
          title,
          description: description?.trim() || null,
          deadline,
          status,
          grade,
          subject: { connect: { id: subjectId, userId: request.userId } },
        },
        include: includeSubject,
      })
      return reply.code(201).send(task)
    } catch (error) {
      if (['P2003', 'P2018', 'P2025'].includes(error.code)) {
        return reply.code(404).send({ message: 'Дисциплина не найдена' })
      }
      throw error
    }
  })
}
