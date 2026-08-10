import { useEffect, useMemo, useState } from 'react'
import type { Seat, SseSeatsUpdatedEvent, SseSnapshotEvent } from '../types/api'
import { useApiClient } from './useApiClient'

type StreamState = {
  isConnected: boolean
  error: string | null
  seats: Seat[]
  event: SseSnapshotEvent['event'] | null
  room: SseSnapshotEvent['room'] | null
}

function parseSsePayload<T>(data: string): T {
  return JSON.parse(data) as T
}

class MockEventSource {
  public onopen: (() => void) | null = null
  public onerror: (() => void) | null = null
  private listeners = new Map<string, Array<(event: { data: string }) => void>>()
  private closed = false
  private timers: number[] = []

  constructor() {
    this.scheduleStart()
  }

  addEventListener(event: string, listener: (event: { data: string }) => void) {
    const listeners = this.listeners.get(event) ?? []
    listeners.push(listener)
    this.listeners.set(event, listeners)
  }

  close() {
    this.closed = true
    this.timers.forEach((timer) => window.clearTimeout(timer))
    this.timers = []
  }

  private scheduleStart() {
    this.timers.push(
      window.setTimeout(() => {
        if (this.closed) {
          return
        }
        this.onopen?.()
      }, 0),
    )
  }

  emitSnapshot(payload: SseSnapshotEvent) {
    if (this.closed) {
      return
    }
    this.dispatch('snapshot', JSON.stringify(payload))
  }

  emitSeatsUpdated(payload: SseSeatsUpdatedEvent) {
    if (this.closed) {
      return
    }
    this.dispatch('seats.updated', JSON.stringify(payload))
  }

  private dispatch(event: string, data: string) {
    this.listeners.get(event)?.forEach((listener) => listener({ data }))
  }
}

export function useSeatStream(eventId: number) {
  const [state, setState] = useState<StreamState>({
    isConnected: false,
    error: null,
    seats: [],
    event: null,
    room: null,
  })
  const client = useApiClient()

  const eventSourceUrl = useMemo(() => `/events/${eventId}/stream`, [eventId])

  useEffect(() => {
    if (!Number.isInteger(eventId) || eventId <= 0) {
      return
    }

    const eventSource = new MockEventSource()

    eventSource.onopen = () => {
      setState((current) => ({ ...current, isConnected: true, error: null }))
    }

    eventSource.addEventListener('snapshot', (event) => {
      const payload = parseSsePayload<SseSnapshotEvent>(event.data)
      setState((current) => ({
        ...current,
        event: payload.event,
        room: payload.room,
        seats: payload.seats,
      }))
    })

    eventSource.addEventListener('seats.updated', (event) => {
      const payload = parseSsePayload<SseSeatsUpdatedEvent>(event.data)
      setState((current) => ({
        ...current,
        seats: payload.seats,
      }))
    })

    const loadSnapshot = async () => {
      const response = await client.getEventSeats(eventId)
      eventSource.emitSnapshot({
        event: {
          id: response.event.id,
          name: response.event.name,
          starts_at: response.event.starts_at,
        },
        room: response.room,
        seats: response.seats,
      })

      eventSource.emitSeatsUpdated({
        seats: response.seats,
      })
    }

    void loadSnapshot()

    return () => {
      eventSource.close()
    }
  }, [client, eventId, eventSourceUrl])

  return state
}
