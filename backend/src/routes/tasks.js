const taskFieldTypes = {
  subjectId: 'number',
  title: 'string',
  deadline: 'string',
  description: 'string',
  status: 'string',
  grade: 'number',
}

const maxMysqlInt = 2147483647
const taskStatuses = ['TODO', 'IN_PROGRESS', 'COMPLETED']
const taskBodySchema = {
  type: 'object',
  additionalProperties: false,
  properties: {
    subjectId: { type: 'integer', minimum: 1, maximum: maxMysqlInt },
    title: { type: 'string', minLength: 1, maxLength: 200 },
    deadline: { type: 'string' },
    description: { type: 'string', maxLength: 2000 },
    status: { type: 'string', enum: taskStatuses },
    grade: { type: ['integer', 'null'], minimum: 1, maximum: 5 },
  },
}

const taskIdSchema = {
  type: 'object',
  required: ['id'],
  properties: {
    id: { type: 'string', pattern: '^[1-9][0-9]*$', maxLength: 10 },
  },
}

const taskQuerySchema = {
  type: 'object',
  additionalProperties: false,
  properties: {
    search: { type: 'string', maxLength: 200 },
    subjectId: taskIdSchema.properties.id,
    status: { type: 'string', enum: taskStatuses },
    deadlineFrom: { type: 'string' },
    deadlineTo: { type: 'string' },
  },
}

const includeSubject = { subject: { select: { id: true, name: true } } }
const invalidDeadline = { message: 'Укажите корректный дедлайн в формате ISO 8601 с часовым поясом' }
const missingTask = { message: 'Задача не найдена' }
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

async function validateTaskId(request, reply) {
  if (Number(request.params.id) > maxMysqlInt) {
    return reply.code(400).send({ message: 'Идентификатор задачи вне допустимого диапазона' })
  }
}

async function normalizeTaskQuery(request, reply) {
  const query = request.query
  for (const [field, value] of Object.entries(query)) {
    if (!Object.hasOwn(taskQuerySchema.properties, field)) {
      return reply.code(400).send({ message: 'Неизвестный параметр запроса' })
    }
    if (typeof value !== 'string') {
      return reply.code(400).send({ message: `Параметр ${field} должен быть указан один раз` })
    }
  }

  if (query.search !== undefined) query.search = query.search.trim()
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
  const requireTaskUser = [app.authenticate, validateTaskId, requireExistingUser]

  app.get('/api/tasks/upcoming', { preHandler: requireUser }, async (request) => {
    const now = new Date()
    const sevenDaysLater = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000)

    return app.prisma.task.findMany({
      where: {
        subject: { userId: request.userId },
        status: { in: ['TODO', 'IN_PROGRESS'] },
        deadline: { gte: now, lte: sevenDaysLater },
      },
      orderBy: [{ deadline: 'asc' }, { id: 'asc' }],
      include: includeSubject,
    })
  })

  app.get('/api/tasks', {
    schema: { querystring: taskQuerySchema },
    preValidation: normalizeTaskQuery,
    preHandler: requireUser,
  }, async (request, reply) => {
    const { search, subjectId, status, deadlineFrom, deadlineTo } = request.query
    const where = { subject: { userId: request.userId } }

    if (search) where.title = { contains: search.replace(/[\\%_]/g, '\\$&') }
    if (subjectId !== undefined) {
      const id = Number(subjectId)
      if (id > maxMysqlInt) {
        return reply.code(400).send({ message: 'Идентификатор дисциплины вне допустимого диапазона' })
      }
      where.subjectId = id
    }
    if (status !== undefined) where.status = status

    const deadline = {}
    if (deadlineFrom !== undefined) {
      deadline.gte = parseDeadline(deadlineFrom)
      if (!deadline.gte) return reply.code(400).send(invalidDeadline)
    }
    if (deadlineTo !== undefined) {
      deadline.lte = parseDeadline(deadlineTo)
      if (!deadline.lte) return reply.code(400).send(invalidDeadline)
    }
    if (deadline.gte && deadline.lte && deadline.gte > deadline.lte) {
      return reply.code(400).send({ message: 'Начало диапазона дедлайнов позже его окончания' })
    }
    if (deadline.gte || deadline.lte) where.deadline = deadline

    return app.prisma.task.findMany({
      where,
      orderBy: [{ deadline: 'asc' }, { id: 'asc' }],
      include: includeSubject,
    })
  })

  app.post('/api/tasks', {
    schema: { body: { ...taskBodySchema, required: ['subjectId', 'title', 'deadline'] } },
    preValidation: normalizeTask,
    preHandler: requireUser,
  }, async (request, reply) => {
    const { subjectId, title, description, status = 'TODO', grade = null } = request.body
    const deadline = parseDeadline(request.body.deadline)
    if (!deadline) {
      return reply.code(400).send(invalidDeadline)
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

  app.patch('/api/tasks/:id', {
    schema: {
      params: taskIdSchema,
      body: { ...taskBodySchema, minProperties: 1 },
    },
    preValidation: normalizeTask,
    preHandler: requireTaskUser,
  }, async (request, reply) => {
    const { subjectId, title, description, deadline, status, grade } = request.body
    const data = {}
    if (title !== undefined) data.title = title
    if (description !== undefined) data.description = description.trim() || null
    if (status !== undefined) data.status = status
    if (grade !== undefined) data.grade = grade
    if (deadline !== undefined) {
      const parsedDeadline = parseDeadline(deadline)
      if (!parsedDeadline) return reply.code(400).send(invalidDeadline)
      data.deadline = parsedDeadline
    }

    const userId = request.userId
    if (subjectId !== undefined) {
      data.subject = { connect: { id: subjectId, userId } }
    }

    try {
      return await app.prisma.task.update({
        where: { id: Number(request.params.id), subject: { userId } },
        data,
        include: includeSubject,
      })
    } catch (error) {
      if (['P2003', 'P2018', 'P2025'].includes(error.code)) {
        return reply.code(404).send({ message: 'Задача или дисциплина не найдена' })
      }
      throw error
    }
  })

  app.delete('/api/tasks/:id', {
    schema: { params: taskIdSchema },
    preHandler: requireTaskUser,
  }, async (request, reply) => {
    try {
      await app.prisma.task.delete({
        where: { id: Number(request.params.id), subject: { userId: request.userId } },
      })
      return reply.code(204).send()
    } catch (error) {
      if (error.code === 'P2025') return reply.code(404).send(missingTask)
      throw error
    }
  })
}
