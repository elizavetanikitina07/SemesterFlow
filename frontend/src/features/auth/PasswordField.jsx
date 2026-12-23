import { useState } from 'react'

export default function PasswordField({ id, label, value, onChange, autoComplete }) {
  const [visible, setVisible] = useState(false)

  return (
    <div className="auth-field">
      <label htmlFor={id}>{label}</label>
      <div className="auth-password">
        <input
          id={id}
          name={id}
          type={visible ? 'text' : 'password'}
          value={value}
          onChange={onChange}
          autoComplete={autoComplete}
          required
        />
        <button
          type="button"
          aria-controls={id}
          aria-label={`${visible ? 'Скрыть' : 'Показать'} поле «${label}»`}
          onClick={() => setVisible(!visible)}
        >
          {visible ? 'Скрыть' : 'Показать'}
        </button>
      </div>
    </div>
  )
}
