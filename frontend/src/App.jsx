import { useEffect } from 'react'
import { useDispatch, useSelector } from 'react-redux'
import { Navigate, NavLink, Route, Routes, useNavigate } from 'react-router-dom'
import { useGetMeQuery } from './features/auth/authApi.js'
import { logout, selectCurrentUser, selectToken, setCredentials } from './features/auth/authSlice.js'
import ProtectedRoute from './features/auth/ProtectedRoute.jsx'
import DashboardPage from './pages/DashboardPage.jsx'
import LoginPage from './pages/LoginPage.jsx'
import RegisterPage from './pages/RegisterPage.jsx'
import SubjectsPage from './pages/SubjectsPage.jsx'
import TasksPage from './pages/TasksPage.jsx'
import NotFoundPage from './pages/NotFoundPage.jsx'

export default function App() {
  const dispatch = useDispatch()
  const navigate = useNavigate()
  const token = useSelector(selectToken)
  const user = useSelector(selectCurrentUser)
  const restoring = Boolean(token && !user)
  const { currentData, isError, isFetching, refetch } = useGetMeQuery(undefined, { skip: !restoring })

  useEffect(() => {
    if (restoring && currentData) {
      dispatch(setCredentials({ user: currentData, token }))
    }
  }, [currentData, dispatch, restoring, token])

  function handleLogout() {
    dispatch(logout())
    navigate('/login', { replace: true })
  }

  if (restoring) {
    return (
      <main className="app-intro">
        <h1>SemesterFlow</h1>
        {isError && !isFetching ? (
          <>
            <p role="alert">Не удалось проверить сессию. Повторите попытку или войдите заново.</p>
            <div className="session-actions">
              <button type="button" onClick={refetch}>Повторить</button>
              <button type="button" onClick={handleLogout}>Войти заново</button>
            </div>
          </>
        ) : <p role="status">Восстанавливаем сессию…</p>}
      </main>
    )
  }

  return (
    <>
      <nav className="app-nav" aria-label="Основная навигация">
        {user ? (
          <>
            <NavLink to="/" end>Главная</NavLink>
            <NavLink to="/subjects">Дисциплины</NavLink>
            <NavLink to="/tasks">Задачи</NavLink>
            <span className="app-nav-user">{user.name}</span>
            <button type="button" onClick={handleLogout}>Выйти</button>
          </>
        ) : (
          <>
            <NavLink to="/login">Вход</NavLink>
            <NavLink to="/register">Регистрация</NavLink>
          </>
        )}
      </nav>
      <main className="app-intro">
        <Routes>
          <Route element={<ProtectedRoute />}>
            <Route path="/" element={<DashboardPage />} />
            <Route path="/subjects" element={<SubjectsPage />} />
            <Route path="/tasks" element={<TasksPage />} />
          </Route>
          <Route path="/login" element={user ? <Navigate to="/" replace /> : <LoginPage />} />
          <Route path="/register" element={user ? <Navigate to="/" replace /> : <RegisterPage />} />
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </main>
    </>
  )
}
