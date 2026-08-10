import { BrowserRouter, Navigate, Route, Routes, Link, useParams } from 'react-router-dom'
import { useEffect, useMemo } from 'react'
import { useSelector } from 'react-redux'
import { Navbar } from './components/Navbar'
import { SeatGrid } from './components/SeatGrid'
import { Timer } from './components/Timer'
import { ConflictModal } from './components/ConflictModal'
import { useConfirmHolds, useEvents, useEventSeats } from './hooks/useTicketsApi'
import { useSeatStream } from './hooks/useSeatStream'
import type { RootState } from './store'

function HomePage() {
  const { data: events = [] } = useEvents()

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold text-slate-900 dark:text-slate-100">Eventos disponibles</h1>
      <div className="grid gap-3 md:grid-cols-2">
        {events.map((event) => (
          <Link
            key={event.id}
            to={`/eventos/${event.id}`}
            className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md dark:border-slate-800 dark:bg-slate-900"
          >
            <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">{event.name}</h2>
            <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">{event.room_name}</p>
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">{event.starts_at}</p>
          </Link>
        ))}
      </div>
    </div>
  )
}

function EventPage() {
  const { eventId } = useParams()
  const eventIdNumber = Number(eventId)
  const selectedUser = useSelector((state: RootState) => state.user.selectedUser)
  const { data: seatsResponse } = useEventSeats(eventIdNumber)
  const stream = useSeatStream(eventIdNumber)
  const confirmHolds = useConfirmHolds()

  const seats = useMemo(() => seatsResponse?.seats ?? stream.seats ?? [], [seatsResponse, stream.seats])
  const activeSeat = seats.find((seat) => seat.held_by_user_id === selectedUser?.id && seat.status === 'HELD') ?? null
  const myHeldSeats = seats.filter((seat) => seat.held_by_user_id === selectedUser?.id && seat.status === 'HELD')
  const showTimer = Boolean(selectedUser && activeSeat?.expires_at)

  const handleConfirm = async () => {
    if (!selectedUser || myHeldSeats.length === 0) {
      return
    }

    await confirmHolds.mutateAsync({
      user_id: selectedUser.id,
      hold_ids: myHeldSeats.map((seat) => seat.hold_id).filter((holdId): holdId is number => holdId !== null),
    })
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900 dark:text-slate-100">Mapa de butacas</h1>
          <p className="text-sm text-slate-600 dark:text-slate-300">
            Estado en tiempo real para el evento seleccionado.
          </p>
        </div>
        <div className="flex items-center gap-2">
          {showTimer ? <Timer expiresAt={activeSeat?.expires_at ?? null} /> : null}
          {selectedUser && myHeldSeats.length > 0 ? (
            <button
              type="button"
              onClick={handleConfirm}
              className="rounded-lg border border-emerald-600 bg-emerald-600 px-3 py-2 text-sm font-medium text-white transition hover:bg-emerald-700"
            >
              Confirmar
            </button>
          ) : null}
        </div>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div className="mb-3 flex items-center justify-between">
          <div>
            <p className="text-sm font-medium text-slate-700 dark:text-slate-300">Conexión SSE</p>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              {stream.isConnected ? 'Conectado' : 'Reconectando'}
            </p>
          </div>
          {stream.error ? <span className="text-sm text-amber-600">{stream.error}</span> : null}
        </div>
        <SeatGrid eventId={eventIdNumber} seats={seats} />
      </div>
    </div>
  )
}

function App() {
  const errorMessage = useSelector((state: RootState) => state.ui.errorMessage)
  const errorModalOpen = useSelector((state: RootState) => state.ui.errorModalOpen)
  const errorAffectedIds = useSelector((state: RootState) => state.ui.errorAffectedIds)
  const theme = useSelector((state: RootState) => state.ui.theme)

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark')
    document.documentElement.style.colorScheme = theme
  }, [theme])

  return (
    <BrowserRouter>
      <div className="min-h-screen bg-slate-50 px-4 py-6 text-slate-900 transition-colors dark:bg-slate-950 dark:text-slate-100">
        <div className="mx-auto max-w-6xl">
          <Navbar />
          <Routes>
            <Route path="/" element={<HomePage />} />
            <Route path="/eventos" element={<HomePage />} />
            <Route path="/eventos/:eventId" element={<EventPage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </div>
      </div>
      <ConflictModal
        isOpen={errorModalOpen}
        title="Conflicto en la retención"
        message={errorMessage ?? 'Hubo un conflicto con la operación solicitada.'}
        affectedIds={errorAffectedIds}
      />
    </BrowserRouter>
  )
}

export default App
