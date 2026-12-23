import { NavLink, Route, Routes } from 'react-router-dom'
import DashboardPage from './pages/DashboardPage.jsx'
import LoginPage from './pages/LoginPage.jsx'
import RegisterPage from './pages/RegisterPage.jsx'
import SubjectsPage from './pages/SubjectsPage.jsx'
import TasksPage from './pages/TasksPage.jsx'
import NotFoundPage from './pages/NotFoundPage.jsx'

export default function App() {
  return (
    <>
      <nav className="app-nav" aria-label="Основная навигация">
        <NavLink to="/" end>Главная</NavLink>
        <NavLink to="/login">Вход</NavLink>
        <NavLink to="/register">Регистрация</NavLink>
        <NavLink to="/subjects">Дисциплины</NavLink>
        <NavLink to="/tasks">Задачи</NavLink>
      </nav>
      <main className="app-intro">
        <Routes>
          <Route path="/" element={<DashboardPage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/subjects" element={<SubjectsPage />} />
          <Route path="/tasks" element={<TasksPage />} />
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </main>
    </>
  )
}
