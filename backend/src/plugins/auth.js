export function attachAuth(app) {
  app.decorateRequest('userId', null)

  app.decorate('authenticate', async function authenticate(request, reply) {
    let claims
    try {
      claims = await request.jwtVerify()
    } catch (error) {
      if (error.code === 'FST_JWT_NO_AUTHORIZATION_IN_HEADER') {
        return reply.code(401).send({ message: 'Требуется токен авторизации' })
      }
      if (error.code === 'FST_JWT_AUTHORIZATION_TOKEN_EXPIRED') {
        return reply.code(401).send({ message: 'Срок действия токена истёк' })
      }
      return reply.code(401).send({ message: 'Недействительный токен авторизации' })
    }

    const sub = claims?.sub
    const userId = Number(sub)
    if (typeof sub !== 'string' || !/^[1-9][0-9]*$/.test(sub) ||
        !Number.isInteger(userId) || userId > 2147483647) {
      return reply.code(401).send({ message: 'Недействительный идентификатор пользователя в токене' })
    }

    request.userId = userId
  })
}
