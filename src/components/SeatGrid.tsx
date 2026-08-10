import { useEffect, useMemo, useRef, useState } from 'react'
import { useSelector } from 'react-redux'
import { useHoldSeats, useReleaseHold } from '../hooks/useTicketsApi'
import type { RootState } from '../store'
import type { Seat } from '../types/api'

interface SeatGridProps {
  eventId: number
  seats: Seat[]
}

function seatClassName(seat: Seat, activeUserId: string | null) {
  const isMine = Boolean(activeUserId && seat.held_by_user_id === activeUserId)

  if (seat.status === 'CONFIRMED') {
    return 'bg-rose-600 text-white cursor-not-allowed'
  }

  if (seat.status === 'HELD') {
    return isMine ? 'bg-amber-500 text-white' : 'bg-slate-500 text-white cursor-not-allowed'
  }

  return isMine ? 'bg-emerald-500 text-white' : 'bg-emerald-100 text-emerald-800'
}

export function SeatGrid({ eventId, seats }: SeatGridProps) {
  const activeUserId = useSelector((state: RootState) => state.user.selectedUser?.id ?? null)
  const seatMap = useMemo(() => new Map(seats.map((seat) => [seat.id, seat])), [seats])
  const storageKey = useMemo(() => `ticket-app:selected-seats:${eventId}:${activeUserId ?? 'guest'}`, [activeUserId, eventId])
  const [selectedSeatIds, setSelectedSeatIds] = useState<number[]>(() => {
    if (typeof window === 'undefined') {
      return []
    }

    const saved = window.localStorage.getItem(storageKey)
    if (!saved) {
      return []
    }

    try {
      return JSON.parse(saved) as number[]
    } catch {
      return []
    }
  })
  const holdSeats = useHoldSeats(eventId)
  const releaseHold = useReleaseHold(eventId)
  const broadcastChannelRef = useRef<BroadcastChannel | null>(null)

  const maxX = Math.max(...seats.map((seat) => seat.x), 1)
  const maxY = Math.max(...seats.map((seat) => seat.y), 1)

  const gridTemplateColumns = `repeat(${maxX}, minmax(0, 1fr))`

  useEffect(() => {
    if (typeof window === 'undefined') {
      return
    }

    window.localStorage.setItem(storageKey, JSON.stringify(selectedSeatIds))

    if (typeof BroadcastChannel !== 'undefined') {
      try {
        const channel = broadcastChannelRef.current ?? new BroadcastChannel('ticket-app-sync')
        channel.postMessage({ type: 'selection-updated', storageKey, selectedSeatIds })
        broadcastChannelRef.current = channel
      } catch {
        // Ignora errores si el canal ya fue cerrado.
      }
    }
  }, [selectedSeatIds, storageKey])

  useEffect(() => {
    if (typeof window === 'undefined') {
      return
    }

    const saved = window.localStorage.getItem(storageKey)
    if (!saved) {
      setSelectedSeatIds([])
      return
    }

    try {
      setSelectedSeatIds(JSON.parse(saved) as number[])
    } catch {
      setSelectedSeatIds([])
    }
  }, [storageKey])

  useEffect(() => {
    if (typeof window === 'undefined' || typeof BroadcastChannel === 'undefined') {
      return
    }

    try {
      const channel = new BroadcastChannel('ticket-app-sync')
      const handleMessage = (event: MessageEvent) => {
        if (event.data?.type !== 'selection-updated' || event.data.storageKey !== storageKey) {
          return
        }

        setSelectedSeatIds(event.data.selectedSeatIds as number[])
      }

      channel.addEventListener('message', handleMessage)
      broadcastChannelRef.current = channel

      return () => {
        channel.removeEventListener('message', handleMessage)
        channel.close()
      }
    } catch {
      return undefined
    }
  }, [storageKey])

  const handleSeatClick = async (seat: Seat) => {
    if (seat.status === 'CONFIRMED') {
      return
    }

    if (!activeUserId) {
      return
    }

    const isSelected = selectedSeatIds.includes(seat.id)

    if (seat.status === 'HELD' && seat.held_by_user_id === activeUserId) {
      if (isSelected) {
        setSelectedSeatIds((current) => current.filter((id) => id !== seat.id))
      }

      if (seat.hold_id) {
        await releaseHold.mutateAsync(seat.hold_id)
      }
      return
    }

    if (seat.status === 'HELD') {
      if (isSelected) {
        setSelectedSeatIds((current) => current.filter((id) => id !== seat.id))
      }
      return
    }

    if (isSelected) {
      setSelectedSeatIds((current) => current.filter((id) => id !== seat.id))
      return
    }

    setSelectedSeatIds((current) => [...current, seat.id])
    await holdSeats.mutateAsync({ user_id: activeUserId, seat_ids: [seat.id] })
  }

  return (
    <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
      <div className="mb-4 flex flex-wrap gap-2 text-sm text-slate-700 dark:text-slate-300">
        <span className="rounded-full bg-emerald-100 px-3 py-1 text-emerald-800">Disponible</span>
        <span className="rounded-full bg-amber-500 px-3 py-1 text-white">Retenida</span>
        <span className="rounded-full bg-rose-600 px-3 py-1 text-white">Confirmada</span>
      </div>

      <div className="grid gap-2" style={{ gridTemplateColumns }}>
        {Array.from({ length: maxX * maxY }, (_, index) => {
          const x = (index % maxX) + 1
          const y = Math.floor(index / maxX) + 1
          const seat = Array.from(seatMap.values()).find((item) => item.x === x && item.y === y)

          if (!seat) {
            return <div key={`${x}-${y}`} className="h-12 rounded-lg border border-dashed border-slate-200" />
          }

          const isSelected = selectedSeatIds.includes(seat.id)

          return (
            <button
              key={seat.id}
              type="button"
              onClick={() => handleSeatClick(seat)}
              className={`flex h-12 items-center justify-center rounded-lg border border-slate-300 text-sm font-semibold transition hover:scale-[1.02] ${seatClassName(seat, activeUserId)} ${isSelected ? 'ring-2 ring-slate-900 dark:ring-slate-100' : ''}`}
              disabled={seat.status === 'CONFIRMED'}
              aria-label={`Butaca ${seat.label}`}
            >
              {seat.label}
            </button>
          )
        })}
      </div>
    </div>
  )
}
