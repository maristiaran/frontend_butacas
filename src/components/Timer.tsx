import { useEffect, useMemo, useState } from 'react'

interface TimerProps {
  expiresAt: string | null
}

function formatTime(totalSeconds: number) {
  const safeSeconds = Math.max(0, totalSeconds)
  const minutes = Math.floor(safeSeconds / 60)
  const seconds = safeSeconds % 60
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`
}

export function Timer({ expiresAt }: TimerProps) {
  const [remainingSeconds, setRemainingSeconds] = useState(() => {
    if (!expiresAt) {
      return 0
    }

    const target = new Date(expiresAt).getTime()
    const now = Date.now()
    return Math.max(0, Math.floor((target - now) / 1000))
  })

  useEffect(() => {
    if (!expiresAt) {
      setRemainingSeconds(0)
      return
    }

    const update = () => {
      const target = new Date(expiresAt).getTime()
      const now = Date.now()
      setRemainingSeconds(Math.max(0, Math.floor((target - now) / 1000)))
    }

    update()
    const interval = window.setInterval(update, 1000)
    return () => window.clearInterval(interval)
  }, [expiresAt])

  const display = useMemo(() => formatTime(remainingSeconds), [remainingSeconds])

  return (
    <div className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-medium text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200">
      {expiresAt ? `Tiempo restante: ${display}` : 'Sin retención activa'}
    </div>
  )
}
