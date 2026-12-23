import { useState } from 'react'
import SubjectForm from '../features/subjects/SubjectForm.jsx'
import { useDeleteSubjectMutation, useGetSubjectsQuery } from '../features/subjects/subjectsApi.js'
import '../styles/subjects.css'

export default function SubjectsPage() {
  const { data: subjects, isLoading, isFetching, isError, refetch } = useGetSubjectsQuery()
  const [deleteSubject, { isLoading: isDeleting }] = useDeleteSubjectMutation()
  const [editor, setEditor] = useState(null)
  const [deletingId, setDeletingId] = useState(null)
  const [deleteError, setDeleteError] = useState('')

  async function handleDelete(subject) {
    if (isDeleting) return
    const confirmed = window.confirm(
      `Удалить дисциплину «${subject.name}»? Все связанные с ней задачи будут удалены.`,
    )
    if (!confirmed) return

    setDeletingId(subject.id)
    setDeleteError('')
    try {
      await deleteSubject(subject.id).unwrap()
    } catch {
      setDeleteError('Не удалось удалить дисциплину. Повторите попытку.')
    } finally {
      setDeletingId(null)
    }
  }

  return (
    <section className="subjects-page" aria-labelledby="subjects-heading">
      <header className="subjects-header">
        <h1 id="subjects-heading">Дисциплины</h1>
        <button type="button" className="subjects-primary"
          disabled={Boolean(editor) || isDeleting} onClick={() => setEditor({ subject: null })}>
          Добавить дисциплину
        </button>
      </header>

      {editor && (
        <SubjectForm key={editor.subject?.id ?? 'new'} subject={editor.subject} onClose={() => setEditor(null)} />
      )}
      {deleteError && <p className="subjects-error" role="alert">{deleteError}</p>}
      {isLoading && <p role="status">Загружаем дисциплины…</p>}
      {isError && (
        <div className="subjects-feedback">
          <p role="alert">Не удалось загрузить дисциплины.</p>
          <button type="button" disabled={isFetching} onClick={() => refetch()}>
            {isFetching ? 'Загрузка…' : 'Повторить'}
          </button>
        </div>
      )}
      {!isLoading && !isError && subjects?.length === 0 && (
        <p role="status">Дисциплин пока нет. Добавьте первую дисциплину семестра.</p>
      )}
      {subjects?.length > 0 && (
        <ul className="subjects-grid" aria-busy={isFetching}>
          {subjects.map((subject) => (
            <li className="subject-card" key={subject.id}>
              <h2>{subject.name}</h2>
              {subject.description && <p>{subject.description}</p>}
              <div className="subject-actions">
                <button type="button" disabled={Boolean(editor) || isDeleting}
                  onClick={() => { setDeleteError(''); setEditor({ subject }) }}>
                  Редактировать
                </button>
                <button type="button" className="subjects-danger" disabled={Boolean(editor) || isDeleting}
                  onClick={() => handleDelete(subject)}>
                  {deletingId === subject.id ? 'Удаление…' : 'Удалить'}
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
