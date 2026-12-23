const emailPattern = /^[a-z0-9.!#$%&'*+/=?^_\x60{|}~-]+@[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)*$/i

export function validateCredentials(email, password, minPasswordLength) {
  if ([...email].length > 254 || !emailPattern.test(email)) {
    return 'Введите корректный email длиной не более 254 символов.'
  }
  if ([...password].length < minPasswordLength) {
    return minPasswordLength === 1 ? 'Введите пароль.' : 'Пароль должен содержать не менее 8 символов.'
  }
  if (new TextEncoder().encode(password).length > 72) {
    return 'Пароль не должен превышать 72 байта.'
  }
  return ''
}

export function authErrorMessage(error) {
  const status = error?.originalStatus ?? error?.status
  if (status === 'FETCH_ERROR' || status === 'TIMEOUT_ERROR' || status === 502 || status === 504) {
    return 'Не удалось связаться с сервером. Проверьте подключение и повторите попытку.'
  }
  if (status === 400) return 'Проверьте введённые данные и повторите попытку.'
  if (status === 401) return 'Неверный email или пароль.'
  if (status === 409) return 'Пользователь с таким email уже существует.'
  return 'Сервер не смог обработать запрос. Попробуйте позже.'
}
