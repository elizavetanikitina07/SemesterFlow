import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { after, before, test } from 'node:test'
import { buildApp } from '../src/app.js'

const subjects = '/api/subjects'
const tasks = '/api/tasks'
const day = 24 * 60 * 60 * 1000
const runId = randomUUID()
let app

before(async () => {
  app = buildApp()
  app.log.level = 'silent'
  try {
    await app.ready()
    await app.prisma.$queryRaw`SELECT 1`
  } catch (error) {
    const code = /^P\d{4}$/.test(error.code ?? '') ? ` (${error.code})` : ''
    throw new Error(`Fastify or MySQL setup failed${code}`)
  }
})

after(async () => {
  await app?.close()
})

async function request(method, url, status, { payload, token } = {}) {
  const response = await app.inject({
    method,
    url,
    payload,
    headers: token ? { authorization: `Bearer ${token}` } : {},
  })
  assert.equal(response.statusCode, status, `${method} ${url.split('?')[0]}`)
  if (status === 204) {
    assert.equal(response.body, '')
    return
  }
  const body = response.json()
  assert.ok(!response.body.includes('"passwordHash"'))
  assert.ok(!response.body.includes('"password"'))
  return body
}

async function credentials(t) {
  const email = `sf-api-${runId}-${randomUUID()}@example.test`
  assert.equal(await app.prisma.user.count({ where: { email } }), 0)
  t.after(async () => {
    try {
      const user = await app.prisma.user.findUnique({ where: { email }, select: { id: true } })
      if (user) await app.prisma.user.delete({ where: { id: user.id, email } })
    } catch {
      throw new Error('Failed to clean up a temporary API test account')
    }
  })
  return { name: 'API test user', email, password: randomUUID() }
}

function register(payload, status = 201) {
  return request('POST', '/api/auth/register', status, { payload })
}

function login({ email, password }, status = 200) {
  return request('POST', '/api/auth/login', status, { payload: { email, password } })
}

async function account(t) {
  const input = await credentials(t)
  await register(input)
  return login(input)
}

function addSubject(token, name = 'Test subject') {
  return request('POST', subjects, 201, { token, payload: { name } })
}

function addTask(token, subjectId, fields = {}) {
  const payload = {
    subjectId,
    title: 'Test task',
    deadline: new Date(Date.now() + day).toISOString(),
    ...fields,
  }
  return request('POST', tasks, 201, { token, payload })
}

async function taskIds(token, query = {}) {
  const rows = await request('GET', `${tasks}?${new URLSearchParams(query)}`, 200, { token })
  return rows.map(({ id }) => id)
}

test('health endpoint', async () => {
  assert.deepEqual(await request('GET', '/api/health', 200), { status: 'ok' })
})

test('registration normalizes and returns public fields', async (t) => {
  const input = await credentials(t)
  const user = await register({ ...input, email: ` ${input.email.toUpperCase()} ` })
  assert.deepEqual(Object.keys(user).sort(), ['createdAt', 'email', 'id', 'name'])
  assert.equal(user.email, input.email)
  assert.equal(user.name, input.name)
})

test('duplicate registration returns 409', async (t) => {
  const input = await credentials(t)
  await register(input)
  await register({ ...input, email: input.email.toUpperCase() }, 409)
})

test('invalid registration returns 400', async () => {
  await register({ name: ' ', email: 'invalid' }, 400)
})

test('login returns a signed JWT for the registered user', async (t) => {
  const { token, user } = await account(t)
  assert.ok(typeof token === 'string' && token.split('.').length === 3)
  let claims
  try {
    claims = app.jwt.verify(token)
  } catch {
    assert.fail('Login token failed signature verification')
  }
  assert.equal(claims.sub, String(user.id))
  assert.equal(claims.exp - claims.iat, 86400)
})

test('login with the wrong password returns 401', async (t) => {
  const input = await credentials(t)
  await register(input)
  await login({ ...input, password: randomUUID() }, 401)
})

test('current user endpoint returns the authenticated profile', async (t) => {
  const { token, user } = await account(t)
  assert.deepEqual(await request('GET', '/api/auth/me', 200, { token }), user)
})

test('protected routes reject requests without a token', async () => {
  for (const url of ['/api/auth/me', subjects, tasks, `${tasks}/upcoming`]) {
    await request('GET', url, 401)
  }
})

test('subjects can be created, listed, updated and deleted', async (t) => {
  const { token } = await account(t)
  assert.deepEqual(await request('GET', subjects, 200, { token }), [])
  const subject = await addSubject(token)
  assert.deepEqual(await request('GET', subjects, 200, { token }), [subject])
  const url = `${subjects}/${subject.id}`
  const updated = await request('PATCH', url, 200, { token, payload: { name: 'Renamed' } })
  assert.equal(updated.name, 'Renamed')
  await request('DELETE', url, 204, { token })
  await request('DELETE', url, 404, { token })
  assert.deepEqual(await request('GET', subjects, 200, { token }), [])
})

test('tasks can be created, listed, updated and deleted', async (t) => {
  const { token } = await account(t)
  const subject = await addSubject(token)
  const task = await addTask(token, subject.id)
  assert.equal(task.status, 'TODO')
  assert.equal(task.grade, null)
  assert.deepEqual(task.subject, { id: subject.id, name: subject.name })
  assert.deepEqual(await taskIds(token), [task.id])
  const url = `${tasks}/${task.id}`
  const updated = await request('PATCH', url, 200, { token, payload: { title: 'Updated task' } })
  assert.equal(updated.title, 'Updated task')
  assert.equal(updated.deadline, task.deadline)
  await request('DELETE', url, 204, { token })
  await request('DELETE', url, 404, { token })
  assert.deepEqual(await taskIds(token), [])
})

test('task status and grade can be changed and grade can be cleared', async (t) => {
  const { token } = await account(t)
  const subject = await addSubject(token)
  const task = await addTask(token, subject.id)
  const url = `${tasks}/${task.id}`
  const completed = await request('PATCH', url, 200, { token, payload: { status: 'COMPLETED', grade: 5 } })
  assert.equal(completed.status, 'COMPLETED')
  assert.equal(completed.grade, 5)
  const cleared = await request('PATCH', url, 200, { token, payload: { grade: null } })
  assert.equal(cleared.grade, null)
  assert.equal(cleared.status, 'COMPLETED')
})

test('invalid subject and task data are rejected', async (t) => {
  const { token } = await account(t)
  await request('POST', subjects, 400, { token, payload: { name: '  ' } })
  await request('POST', subjects, 400, { token, payload: { name: 'Invalid owner', userId: 1 } })
  const subject = await addSubject(token)
  const task = await addTask(token, subject.id)
  for (const payload of [{}, { grade: 6 }, { grade: '5' }, { status: 'INVALID' }, { deadline: '2025-02-29T00:00:00Z' }]) {
    await request('PATCH', `${tasks}/${task.id}`, 400, { token, payload })
  }
  await request('DELETE', `${tasks}/2147483648`, 400, { token })
  await request('GET', `${tasks}?status=TODO&status=COMPLETED`, 400, { token })
})

test('title search is case-insensitive and treats percent and underscore literally', async (t) => {
  const { token } = await account(t)
  const subject = await addSubject(token)
  const matching = await addTask(token, subject.id, { title: 'СЕТИ 50% unit_A' })
  const similar = await addTask(token, subject.id, { title: 'Сети 50X unitXA' })
  assert.deepEqual(await taskIds(token, { search: '  сети  ' }), [matching.id, similar.id])
  assert.deepEqual(await taskIds(token, { search: '50%' }), [matching.id])
  assert.deepEqual(await taskIds(token, { search: 'unit_' }), [matching.id])
  assert.deepEqual(await taskIds(token, { search: 'absent phrase' }), [])
})

async function filterFixture(t) {
  const { token } = await account(t)
  const first = await addSubject(token, 'First subject')
  const second = await addSubject(token, 'Second subject')
  const now = Date.now()
  const from = new Date(now + day).toISOString()
  const to = new Date(now + 2 * day).toISOString()
  const matching = await addTask(token, first.id, { title: 'Physics laboratory', status: 'IN_PROGRESS', deadline: from })
  const later = await addTask(token, first.id, { title: 'Physics report', deadline: to })
  const foreignSubject = await addTask(token, second.id, { title: 'Chemistry laboratory', status: 'IN_PROGRESS', deadline: from })
  return { token, first, from, to, matching, later, foreignSubject }
}

test('filters by subject, status and inclusive deadline separately', async (t) => {
  const { token, first, from, to, matching, later, foreignSubject } = await filterFixture(t)
  assert.deepEqual(await taskIds(token, { subjectId: first.id }), [matching.id, later.id])
  assert.deepEqual(await taskIds(token, { status: 'IN_PROGRESS' }), [matching.id, foreignSubject.id])
  assert.deepEqual(await taskIds(token, { deadlineFrom: to }), [later.id])
  assert.deepEqual(await taskIds(token, { deadlineTo: from }), [matching.id, foreignSubject.id])
  await request('GET', `${tasks}?${new URLSearchParams({ deadlineFrom: to, deadlineTo: from })}`, 400, { token })
})

test('combines search, subject, status and deadline filters', async (t) => {
  const { token, first, from, to, matching } = await filterFixture(t)
  assert.deepEqual(await taskIds(token, {
    search: 'physics', subjectId: first.id, status: 'IN_PROGRESS', deadlineFrom: from, deadlineTo: to,
  }), [matching.id])
})

test('upcoming deadlines include both boundaries and exclude completed and out-of-range tasks', async (t) => {
  const { token } = await account(t)
  const subject = await addSubject(token)
  const now = Date.now()
  const week = 7 * day
  const create = (offset, status = 'TODO') => addTask(token, subject.id, {
    deadline: new Date(now + offset).toISOString(), status,
  })
  const upper = await create(week, 'IN_PROGRESS')
  const lower = await create(0)
  const sameDeadline = await create(0, 'IN_PROGRESS')
  await create(-1)
  await create(week + 1)
  await create(day, 'COMPLETED')

  t.mock.timers.enable({ apis: ['Date'], now })
  try {
    assert.deepEqual(await request('GET', `${tasks}/upcoming`, 200, { token }), [lower, sameDeadline, upper])
  } finally {
    t.mock.timers.reset()
  }
})

test('two users are isolated in lists, filters and write operations', async (t) => {
  const { token: owner } = await account(t)
  const { token: other } = await account(t)
  const owned = await addSubject(owner, 'Owner subject')
  const separate = await addSubject(other, 'Other subject')
  const task = await addTask(owner, owned.id)
  const otherTask = await addTask(other, separate.id)
  assert.deepEqual(await request('GET', subjects, 200, { token: other }), [separate])
  assert.deepEqual(await taskIds(other, { search: 'Test task' }), [otherTask.id])
  assert.deepEqual(await taskIds(other, { subjectId: owned.id }), [])
  assert.deepEqual(await request('GET', `${tasks}/upcoming`, 200, { token: other }), [otherTask])
  await request('PATCH', `${subjects}/${owned.id}`, 404, { token: other, payload: { name: 'Forbidden' } })
  await request('DELETE', `${subjects}/${owned.id}`, 404, { token: other })
  await request('PATCH', `${tasks}/${task.id}`, 404, { token: other, payload: { title: 'Forbidden' } })
  await request('DELETE', `${tasks}/${task.id}`, 404, { token: other })
  await request('PATCH', `${tasks}/${task.id}`, 404, { token: owner, payload: { subjectId: separate.id } })
  assert.deepEqual(await request('GET', tasks, 200, { token: owner }), [task])
})

test('deleting a subject cascades to its tasks in MySQL', async (t) => {
  const { token } = await account(t)
  const subject = await addSubject(token)
  const task = await addTask(token, subject.id)
  assert.deepEqual(await taskIds(token), [task.id])
  await request('DELETE', `${subjects}/${subject.id}`, 204, { token })
  const stored = await app.prisma.task.findUnique({ where: { id: task.id }, select: { id: true } })
  assert.equal(stored, null)
})
