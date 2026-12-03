import { useId, type InputHTMLAttributes, type ReactNode, type TextareaHTMLAttributes } from 'react'
import { AlertIcon } from '../landing/icons'

export const controlClass = (invalid: boolean) =>
  `w-full rounded-[12px] border bg-white/[0.03] px-3.5 text-[15px] text-ink placeholder:text-muted transition-[border-color,background-color,box-shadow] duration-200 hover:border-white/20 focus:border-rose/60 focus:bg-white/[0.05] focus:shadow-[0_0_0_3px_rgba(232,166,182,0.14)] focus:outline-none focus-visible:outline-none disabled:opacity-50 ${
    invalid ? 'border-danger/60' : 'border-line-strong'
  }`

export function FieldError({ id, children }: { id?: string; children?: ReactNode }) {
  if (!children) return null
  return (
    <p id={id} className="mt-2 flex items-start gap-1.5 text-[13px] leading-snug text-danger">
      <AlertIcon size={14} className="mt-px shrink-0" />
      <span>{children}</span>
    </p>
  )
}

interface FieldShellProps {
  label: string
  hint?: ReactNode
  error?: string
  aside?: ReactNode
  children: (ids: { id: string; describedBy?: string }) => ReactNode
}

export function FieldShell({ label, hint, error, aside, children }: FieldShellProps) {
  const id = useId()
  const hintId = hint ? `${id}-hint` : undefined
  const errorId = error ? `${id}-error` : undefined
  const describedBy = [hintId, errorId].filter(Boolean).join(' ') || undefined
  return (
    <div>
      <div className="flex items-baseline justify-between gap-3">
        <label htmlFor={id} className="text-[13.5px] font-medium text-soft">
          {label}
        </label>
        {aside}
      </div>
      <div className="mt-2">{children({ id, describedBy })}</div>
      {hint && !error && (
        <p id={hintId} className="mt-2 text-[12.5px] leading-snug text-muted">
          {hint}
        </p>
      )}
      <FieldError id={errorId}>{error}</FieldError>
    </div>
  )
}

type InputProps = InputHTMLAttributes<HTMLInputElement> & {
  label: string
  hint?: ReactNode
  error?: string
  aside?: ReactNode
}

export function TextField({ label, hint, error, aside, className = '', ...rest }: InputProps) {
  return (
    <FieldShell label={label} hint={hint} error={error} aside={aside}>
      {({ id, describedBy }) => (
        <input
          id={id}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
          className={`h-11 ${controlClass(!!error)} ${className}`}
          {...rest}
        />
      )}
    </FieldShell>
  )
}

type AreaProps = TextareaHTMLAttributes<HTMLTextAreaElement> & {
  label: string
  hint?: ReactNode
  error?: string
  aside?: ReactNode
}

export function TextAreaField({ label, hint, error, aside, className = '', ...rest }: AreaProps) {
  return (
    <FieldShell label={label} hint={hint} error={error} aside={aside}>
      {({ id, describedBy }) => (
        <textarea
          id={id}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
          className={`min-h-[5.5rem] resize-none py-3 leading-snug ${controlClass(!!error)} ${className}`}
          {...rest}
        />
      )}
    </FieldShell>
  )
}

export function FormAlert({ children }: { children?: ReactNode }) {
  if (!children) return null
  return (
    <div
      role="alert"
      className="flex items-start gap-2.5 rounded-[12px] border border-danger/30 bg-danger/[0.07] px-3.5 py-3 text-[13.5px] leading-snug text-ink"
    >
      <AlertIcon size={16} className="mt-px shrink-0 text-danger" />
      <span>{children}</span>
    </div>
  )
}
