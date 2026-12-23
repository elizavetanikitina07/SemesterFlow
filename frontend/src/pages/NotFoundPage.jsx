import { Link } from 'react-router-dom'

export default function NotFoundPage() {
  return (
    <>
      <h1>Страница не найдена</h1>
      <p>Проверьте адрес или вернитесь на главную.</p>
      <Link to="/">Вернуться на главную</Link>
    </>
  )
}
