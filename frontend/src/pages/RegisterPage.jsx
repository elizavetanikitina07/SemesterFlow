import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useRegisterMutation } from '../features/auth/authApi.js'
import { authErrorMessage, validateCredentials } from '../features/auth/authForm.js'
import PasswordField from '../features/auth/PasswordField.jsx'
import '../styles/auth.css'

export default function RegisterPage() {
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmation, setConfirmation] = useState('')
  const [error, setError] = useState('')
  const [register, { isLoading }] = useRegisterMutation()
  const navigate = useNavigate()

  async function handleSubmit(event) {
    event.preventDefault()
    if (isLoading) return

    const cleanName = name.trim()
    const cleanEmail = email.trim().toLowerCase()
    const nameLength = [...cleanName].length
    let validationError
    if (nameLength < 2 || nameLength > 100) {
      validationError = 'Имя должно содержать от 2 до 100 символов.'
    } else {
      validationError = validateCredentials(cleanEmail, password, 8)
      if (!validationError && password !== confirmation) {
        validationError = 'Пароли не совпадают.'
      }
    }

    setError(validationError)
    if (validationError) return

    try {
      await register({ name: cleanName, email: cleanEmail, password }).unwrap()
      navigate('/login', { replace: true, state: { registered: true } })
    } catch (requestError) {
      setError(authErrorMessage(requestError))
    }
  }

  return (
    <section className="auth-card" aria-labelledby="register-title">
      <h1 id="register-title">Регистрация</h1>
      <form noValidate onSubmit={handleSubmit} aria-busy={isLoading}>
        {error && <p className="auth-error" role="alert">{error}</p>}
        <fieldset disabled={isLoading} aria-label="Данные для регистрации">
          <div className="auth-field">
            <label htmlFor="register-name">Имя</label>
            <input id="register-name" name="name" autoComplete="name" value={name}
              onChange={(event) => setName(event.target.value)} required />
          </div>
          <div className="auth-field">
            <label htmlFor="register-email">Email</label>
            <input id="register-email" name="email" type="email" autoComplete="email" value={email}
              onChange={(event) => setEmail(event.target.value)} required />
          </div>
          <PasswordField id="register-password" label="Пароль" autoComplete="new-password"
            value={password} onChange={(event) => setPassword(event.target.value)} />
          <PasswordField id="register-confirmation" label="Подтверждение пароля" autoComplete="new-password"
            value={confirmation} onChange={(event) => setConfirmation(event.target.value)} />
          <button className="auth-submit" type="submit">
            {isLoading ? 'Регистрация…' : 'Зарегистрироваться'}
          </button>
        </fieldset>
      </form>
      <p className="auth-switch">Уже есть аккаунт? <Link to="/login">Войти</Link></p>
    </section>
  )
}
