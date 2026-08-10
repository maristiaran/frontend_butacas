import { useEffect, useRef } from 'react'
import { useDispatch } from 'react-redux'
import { useQueryClient } from '@tanstack/react-query'
import { closeErrorModal } from '../store/uiSlice'

interface ConflictModalProps {
  isOpen: boolean
  title: string
  message: string
  affectedIds: number[]
  onConfirm?: () => void
}

export function ConflictModal({ isOpen, title, message, affectedIds, onConfirm }: ConflictModalProps) {
  const dispatch = useDispatch()
  const queryClient = useQueryClient()
  const modalRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!isOpen || !modalRef.current) {
      return
    }

    modalRef.current.focus()
  }, [isOpen])

  if (!isOpen) {
    return null
  }

  const handleConfirm = async () => {
    await queryClient.invalidateQueries({ predicate: (query) => query.queryKey[0] === 'events' && query.queryKey[2] === 'seats' })
    dispatch(closeErrorModal())
    onConfirm?.()
  }

  const handleKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (event.key !== 'Tab') {
      return
    }

    const focusableElements = modalRef.current?.querySelectorAll<HTMLElement>(
      'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])',
    )

    if (!focusableElements || focusableElements.length === 0) {
      event.preventDefault()
      return
    }

    const firstElement = focusableElements[0]
    const lastElement = focusableElements[focusableElements.length - 1]

    if (event.shiftKey && document.activeElement === firstElement) {
      event.preventDefault()
      lastElement.focus()
    } else if (!event.shiftKey && document.activeElement === lastElement) {
      event.preventDefault()
      firstElement.focus()
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 px-4" role="presentation">
      <div
        ref={modalRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="conflict-modal-title"
        tabIndex={-1}
        onKeyDown={handleKeyDown}
        className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl outline-none dark:border-slate-700 dark:bg-slate-900"
      >
        <h2 id="conflict-modal-title" className="text-xl font-semibold text-slate-900 dark:text-slate-100">
          {title}
        </h2>
        <p className="mt-3 text-sm text-slate-600 dark:text-slate-300">{message}</p>

        {affectedIds.length > 0 ? (
          <div className="mt-4 rounded-xl bg-slate-100 p-3 dark:bg-slate-800">
            <p className="text-sm font-medium text-slate-700 dark:text-slate-200">IDs afectados</p>
            <ul className="mt-2 flex flex-wrap gap-2">
              {affectedIds.map((id) => (
                <li key={id} className="rounded-full bg-slate-200 px-3 py-1 text-sm text-slate-800 dark:bg-slate-700 dark:text-slate-100">
                  {id}
                </li>
              ))}
            </ul>
          </div>
        ) : null}

        <div className="mt-6 flex justify-end gap-3">
          <button
            type="button"
            onClick={handleConfirm}
            className="rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white transition hover:bg-slate-700 dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-slate-300"
          >
            Entendido / Refrescar Mapa
          </button>
        </div>
      </div>
    </div>
  )
}
