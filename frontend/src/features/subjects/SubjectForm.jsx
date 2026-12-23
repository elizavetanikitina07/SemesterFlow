import { useId, useState } from 'react'
import { useCreateSubjectMutation, useUpdateSubjectMutation } from './subjectsApi.js'

export default function SubjectForm({ subject, onClose }) {
  const formId = useId()
  const [name, setName] = useState(subject?.name ?? '')
  const [description, setDescription] = useState(subject?.description ?? '')
  const [error, setError] = useState('')
  const [createSubject, { isLoading: isCreating }] = useCreateSubjectMutation()
  const [updateSubject, { isLoading: isUpdating }] = useUpdateSubjectMutation()
  const isSaving = isCreating || isUpdating

  async function handleSubmit(event) {
    event.preventDefault()
    if (isSaving) return

    const cleanName = name.trim()
    if (!cleanName || [...cleanName].length > 150) {
      setError('Название должно содержать от 1 до 150 символов.')
      return
    }
    if ([...description].length > 2000) {
      setError('Описание должно содержать не более 2000 символов.')
      return
    }

    setError('')
    const fields = { name: cleanName, description }
    try {
      if (subject) await updateSubject({ id: subject.id, ...fields }).unwrap()
      else await createSubject(fields).unwrap()
      onClose()
    } catch (requestError) {
      if (requestError?.status === 404) {
        setError('Дисциплина больше недоступна.')
      } else {
        setError('Не удалось сохранить дисциплину. Проверьте данные и повторите попытку.')
      }
    }
  }

  return (
    <section className="subject-form-panel" aria-labelledby={`${formId}-heading`}>
      <h2 id={`${formId}-heading`}>{subject ? 'Редактировать дисциплину' : 'Новая дисциплина'}</h2>
      <form noValidate onSubmit={handleSubmit} aria-busy={isSaving}>
        {error && <p className="subjects-error" role="alert">{error}</p>}
        <fieldset disabled={isSaving}>
          <label htmlFor={`${formId}-name`}>Название</label>
          <input
            id={`${formId}-name`}
            value={name}
            onChange={(event) => setName(event.target.value)}
            required
          />
          <label htmlFor={`${formId}-description`}>Описание</label>
          <textarea
            id={`${formId}-description`}
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            rows={4}
          />
          <div className="subject-actions">
            <button type="submit" className="subjects-primary">{isSaving ? 'Сохранение…' : 'Сохранить'}</button>
            <button type="button" onClick={onClose}>Отмена</button>
          </div>
        </fieldset>
      </form>
    </section>
  )
}
