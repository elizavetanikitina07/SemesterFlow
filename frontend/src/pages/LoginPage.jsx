import { useState } from 'react'
import { useDispatch } from 'react-redux'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { useLoginMutation } from '../features/auth/authApi.js'
import { authErrorMessage, validateCredentials } from '../features/auth/authForm.js'
import { setCredentials } from '../features/auth/authSlice.js'
import PasswordField from '../features/auth/PasswordField.jsx'
import '../styles/auth.css'

export default function LoginPage() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [login, { isLoading }] = useLoginMutation()
  const dispatch = useDispatch()
  const navigate = useNavigate()
  const { state } = useLocation()

  async function handleSubmit(event) {
    event.preventDefault()
    if (isLoading) return

    const cleanEmail = email.trim().toLowerCase()
    const validationError = validateCredentials(cleanEmail, password, 1)
    setError(validationError)
    if (validationError) return

    try {
      const { user, token } = await login({ email: cleanEmail, password }).unwrap()
      dispatch(setCredentials({ user, token }))
      navigate('/', { replace: true })
    } catch (requestError) {
      setError(authErrorMessage(requestError))
    }
  }

  return (
    <section className="auth-card" aria-labelledby="login-title">
      <h1 id="login-title">Вход</h1>
      {state?.registered && (
        <p className="auth-success" role="status">Регистрация прошла успешно. Теперь вы можете войти.</p>
      )}
      <form noValidate onSubmit={handleSubmit} aria-busy={isLoading}>
        {error && <p className="auth-error" role="alert">{error}</p>}
        <fieldset disabled={isLoading} aria-label="Данные для входа">
          <div className="auth-field">
            <label htmlFor="login-email">Email</label>
            <input id="login-email" name="email" type="email" autoComplete="username" value={email}
              onChange={(event) => setEmail(event.target.value)} required />
          </div>
          <PasswordField id="login-password" label="Пароль" autoComplete="current-password"
            value={password} onChange={(event) => setPassword(event.target.value)} />
          <button className="auth-submit" type="submit">
            {isLoading ? 'Вход…' : 'Войти'}
          </button>
        </fieldset>
      </form>
      <p className="auth-switch">Нет аккаунта? <Link to="/register">Зарегистрироваться</Link></p>
    </section>
  )
}
