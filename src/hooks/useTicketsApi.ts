import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect } from 'react'
import { useDispatch } from 'react-redux'
import { useApiClient } from './useApiClient'
import { openErrorModal } from '../store/uiSlice'
import type { CreateHoldsResponse, GetEventSeatsResponse, User, Event, ConfirmHoldsResponse, ApiErrorResponse } from '../types/api'

const usersKey = ['users']
const eventsKey = ['events']
const seatsKey = (eventId: number) => ['events', eventId, 'seats']

function broadcastSeatsUpdate(eventId: number, payload: GetEventSeatsResponse) {
  if (typeof window === 'undefined') {
    return
  }

  window.localStorage.setItem(`ticket-app:event:${eventId}`, JSON.stringify(payload))

  if (typeof BroadcastChannel === 'undefined') {
    return
  }

  try {
    const channel = new BroadcastChannel('ticket-app-sync')
    channel.postMessage({ type: 'seats-updated', eventId, payload })
    channel.close()
  } catch {
    // Ignora errores de canal cerrado o de soporte del navegador.
  }
}

export function useUsers() {
  const client = useApiClient()

  return useQuery<User[], Error>({
    queryKey: usersKey,
    queryFn: () => client.getUsers(),
  })
}

export function useEvents() {
  const client = useApiClient()

  return useQuery<Event[], Error>({
    queryKey: eventsKey,
    queryFn: () => client.getEvents(),
  })
}

export function useEventSeats(eventId: number) {
  const client = useApiClient()
  const queryClient = useQueryClient()

  const query = useQuery<GetEventSeatsResponse, Error>({
    queryKey: seatsKey(eventId),
    queryFn: () => client.getEventSeats(eventId),
    refetchInterval: 30000,
    enabled: Number.isInteger(eventId) && eventId > 0,
  })

  useEffect(() => {
    const storageKey = `ticket-app:event:${eventId}`
    const syncFromStorage = () => {
      const serialized = window.localStorage.getItem(storageKey)
      if (!serialized) {
        return
      }

      const parsed = JSON.parse(serialized) as GetEventSeatsResponse
      queryClient.setQueryData(seatsKey(eventId), parsed)
    }

    const syncFromBroadcast = (event: MessageEvent) => {
      if (event.data?.type !== 'seats-updated' || event.data.eventId !== eventId) {
        return
      }

      queryClient.setQueryData(seatsKey(eventId), event.data.payload as GetEventSeatsResponse)
    }

    syncFromStorage()
    window.addEventListener('storage', syncFromStorage)

    if (typeof BroadcastChannel !== 'undefined') {
      try {
        const channel = new BroadcastChannel('ticket-app-sync')
        channel.addEventListener('message', syncFromBroadcast)
        return () => {
          channel.removeEventListener('message', syncFromBroadcast)
          channel.close()
          window.removeEventListener('storage', syncFromStorage)
        }
      } catch {
        return () => window.removeEventListener('storage', syncFromStorage)
      }
    }

    return () => window.removeEventListener('storage', syncFromStorage)
  }, [eventId, queryClient])

  return query
}

export function useHoldSeats(eventId: number) {
  const client = useApiClient()
  const queryClient = useQueryClient()
  const dispatch = useDispatch()

  return useMutation<CreateHoldsResponse, ApiErrorResponse, { user_id: string; seat_ids: number[] }>({
    mutationFn: async (payload) => {
      const response = await client.createHolds(eventId, payload)
      const seatsResponse = await client.getEventSeats(eventId)
      broadcastSeatsUpdate(eventId, seatsResponse)
      return response
    },
    onSuccess: async () => {
      const seatsResponse = await client.getEventSeats(eventId)
      queryClient.setQueryData(seatsKey(eventId), seatsResponse)
      broadcastSeatsUpdate(eventId, seatsResponse)
      await queryClient.invalidateQueries({ queryKey: seatsKey(eventId) })
      await queryClient.invalidateQueries({ queryKey: ['users'] })
      await queryClient.invalidateQueries({ queryKey: ['events'] })
    },
    onError: (error) => {
      const detail = error?.detail
      if (detail?.code === 'SEATS_UNAVAILABLE') {
        dispatch(openErrorModal({
          message: 'Una o más butacas ya no están disponibles.',
          affectedIds: detail.seat_ids ?? [],
        }))
      }
    },
  })
}

export function useConfirmHolds() {
  const client = useApiClient()
  const queryClient = useQueryClient()
  const dispatch = useDispatch()

  return useMutation<ConfirmHoldsResponse, ApiErrorResponse, { user_id: string; hold_ids: number[] }>({
    mutationFn: async (payload) => {
      const response = await client.confirmHolds(payload)
      const seatsResponse = await client.getEventSeats(1)
      queryClient.setQueryData(seatsKey(1), seatsResponse)
      window.localStorage.setItem('ticket-app:holds:latest', JSON.stringify(response))
      broadcastSeatsUpdate(1, seatsResponse)
      return response
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['events'] })
      await queryClient.invalidateQueries({ queryKey: ['users'] })
      await queryClient.invalidateQueries({ queryKey: seatsKey(1) })
    },
    onError: (error) => {
      const detail = error?.detail
      if (detail?.code === 'HOLDS_NOT_CONFIRMABLE') {
        dispatch(openErrorModal({
          message: 'Una o más retenciones no pueden confirmarse.',
          affectedIds: detail.hold_ids ?? [],
        }))
      }
    },
  })
}

export function useReleaseHold(eventId: number) {
  const client = useApiClient()
  const queryClient = useQueryClient()

  return useMutation<void, Error, number>({
    mutationFn: async (holdId) => {
      await client.releaseHold(holdId)
      const seatsResponse = await client.getEventSeats(eventId)
      queryClient.setQueryData(seatsKey(eventId), seatsResponse)
      broadcastSeatsUpdate(eventId, seatsResponse)
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: seatsKey(eventId) })
    },
  })
}
