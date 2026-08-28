import { useQueryClient } from '@tanstack/react-query'
import { useEffect, useMemo, useState } from 'react'
import type { GetEventSeatsResponse, Seat, SseSeatsUpdatedEvent, SseSnapshotEvent } from '../types/api'

type StreamState = {
  isConnected: boolean
  error: string | null
  seats: Seat[]
  event: SseSnapshotEvent['event'] | null
  room: SseSnapshotEvent['room'] | null
}

const seatsKey = (eventId: number) => ['events', eventId, 'seats']

function parseSsePayload<T>(data: string): T {
  return JSON.parse(data) as T
}

function buildEventSourceUrl(eventId: number): string {
  const baseUrl = (import.meta.env.VITE_API_BASE_URL ?? '').replace(/\/+$/, '')
  return `${baseUrl}/events/${encodeURIComponent(String(eventId))}/stream`
}

export function useSeatStream(eventId: number) {
  const queryClient = useQueryClient()
  const [state, setState] = useState<StreamState>({
    isConnected: false,
    error: null,
    seats: [],
    event: null,
    room: null,
  })

  const eventSourceUrl = useMemo(() => buildEventSourceUrl(eventId), [eventId])

  useEffect(() => {
    if (!Number.isInteger(eventId) || eventId <= 0) {
      return
    }

    const eventSource = new EventSource(eventSourceUrl)

    eventSource.onopen = () => {
      setState((current) => ({ ...current, isConnected: true, error: null }))
    }

    eventSource.onerror = () => {
      setState((current) => ({
        ...current,
        isConnected: false,
        error: 'No se pudo mantener la conexion en tiempo real. Reintentando...',
      }))
    }

    eventSource.addEventListener('snapshot', (event) => {
      const payload = parseSsePayload<SseSnapshotEvent>((event as MessageEvent<string>).data)
      setState((current) => ({
        ...current,
        event: payload.event,
        room: payload.room,
        seats: payload.seats,
      }))
      queryClient.setQueryData<GetEventSeatsResponse>(seatsKey(eventId), {
        event: payload.event,
        room: payload.room,
        seats: payload.seats,
      })
    })

    eventSource.addEventListener('seats.updated', (event) => {
      const payload = parseSsePayload<SseSeatsUpdatedEvent>((event as MessageEvent<string>).data)
      setState((current) => ({
        ...current,
        seats: payload.seats,
      }))
      queryClient.setQueryData<GetEventSeatsResponse>(seatsKey(eventId), (current) => {
        if (!current) {
          return current
        }

        return {
          ...current,
          seats: payload.seats,
        }
      })
    })

    return () => {
      eventSource.close()
    }
  }, [eventId, eventSourceUrl, queryClient])

  return state
}
