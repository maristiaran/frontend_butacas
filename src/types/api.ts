export type SeatStatus = 'AVAILABLE' | 'HELD' | 'CONFIRMED'
export type HoldStatus = 'HELD' | 'CONFIRMED'

export interface User {
  id: string
  name: string
}

export interface Event {
  id: number
  name: string
  room_id: number
  room_name: string
  starts_at: string
}

export interface Seat {
  id: number
  label: string
  row: string
  number: number
  x: number
  y: number
  sector: string
  status: SeatStatus
  hold_id: number | null
  held_by_user_id: string | null
  expires_at: string | null
}

export interface Hold {
  id: number
  event_id?: number
  seat_id: number
  user_id: string
  status: HoldStatus
  expires_at?: string
}

export interface ErrorDetail {
  code: string
  message: string
  seat_ids?: number[]
  hold_ids?: number[]
}

export interface ApiErrorResponse {
  detail: ErrorDetail
}

export interface GetEventSeatsResponse {
  event: Pick<Event, 'id' | 'name' | 'starts_at'>
  room: {
    id: number
    name: string
    rows: number
    columns: number
  }
  seats: Seat[]
}

export interface CreateHoldsResponse {
  holds: Hold[]
}

export interface ConfirmHoldsResponse {
  holds: Array<Pick<Hold, 'id' | 'seat_id' | 'user_id' | 'status'>>
}

export interface SseSnapshotEvent {
  event: Pick<Event, 'id' | 'name' | 'starts_at'>
  room: {
    id: number
    name: string
    rows: number
    columns: number
  }
  seats: Seat[]
}

export interface SseSeatsUpdatedEvent {
  seats: Seat[]
}

export interface SseEventMessage {
  id: number
  event: 'snapshot' | 'seats.updated'
  data: SseSnapshotEvent | SseSeatsUpdatedEvent
}

export interface ApiClient {
  getUsers(): Promise<User[]>
  getEvents(): Promise<Event[]>
  getEvent(eventId: number): Promise<Event>
  getEventSeats(eventId: number): Promise<GetEventSeatsResponse>
  createHolds(eventId: number, payload: { user_id: string; seat_ids: number[] }): Promise<CreateHoldsResponse>
  confirmHolds(payload: { user_id: string; hold_ids: number[] }): Promise<ConfirmHoldsResponse>
  releaseHold(holdId: number): Promise<void>
}

export class InMemoryApiClient implements ApiClient {
  private users: User[] = [
    { id: 'user-1', name: 'Ana' },
    { id: 'user-2', name: 'Bruno' },
  ]

  private events: Event[] = [
    {
      id: 1,
      name: 'Concierto del sábado',
      room_id: 1,
      room_name: 'Sala Principal',
      starts_at: '2026-08-08T21:00:00Z',
    },
  ]

  private seatsByEvent: Record<number, Seat[]> = {
    1: [
      {
        id: 101,
        label: 'A1',
        row: 'A',
        number: 1,
        x: 1,
        y: 1,
        sector: 'PLATEA',
        status: 'AVAILABLE',
        hold_id: null,
        held_by_user_id: null,
        expires_at: null,
      },
      {
        id: 102,
        label: 'A2',
        row: 'A',
        number: 2,
        x: 2,
        y: 1,
        sector: 'PLATEA',
        status: 'AVAILABLE',
        hold_id: null,
        held_by_user_id: null,
        expires_at: null,
      },
      {
        id: 103,
        label: 'A3',
        row: 'A',
        number: 3,
        x: 3,
        y: 1,
        sector: 'PLATEA',
        status: 'AVAILABLE',
        hold_id: null,
        held_by_user_id: null,
        expires_at: null,
      },
    ],
  }

  private holds: Hold[] = []

  async getUsers(): Promise<User[]> {
    return this.users
  }

  async getEvents(): Promise<Event[]> {
    return this.events
  }

  async getEvent(eventId: number): Promise<Event> {
    const event = this.events.find((item) => item.id === eventId)
    if (!event) {
      throw this.error('EVENT_NOT_FOUND', 'El evento no existe')
    }
    return event
  }

  async getEventSeats(eventId: number): Promise<GetEventSeatsResponse> {
    const event = this.events.find((item) => item.id === eventId)
    if (!event) {
      throw this.error('EVENT_NOT_FOUND', 'El evento no existe')
    }

    const seats = this.seatsByEvent[eventId] ?? []

    return {
      event: {
        id: event.id,
        name: event.name,
        starts_at: event.starts_at,
      },
      room: {
        id: event.room_id,
        name: event.room_name,
        rows: 12,
        columns: 20,
      },
      seats,
    }
  }

  async createHolds(eventId: number, payload: { user_id: string; seat_ids: number[] }): Promise<CreateHoldsResponse> {
    const event = this.events.find((item) => item.id === eventId)
    if (!event) {
      throw this.error('EVENT_NOT_FOUND', 'El evento no existe')
    }

    const user = this.users.find((item) => item.id === payload.user_id)
    if (!user) {
      throw this.error('USER_NOT_FOUND', 'El usuario no existe')
    }

    const seats = this.seatsByEvent[eventId] ?? []
    const missingSeatIds = payload.seat_ids.filter((seatId) => !seats.some((seat) => seat.id === seatId))
    if (missingSeatIds.length > 0) {
      throw this.error('SEATS_NOT_FOUND', 'Alguna butaca no existe', missingSeatIds)
    }

    const expiresAt = new Date(Date.now() + 5 * 60 * 1000).toISOString()
    const newHolds: Hold[] = []

    for (const seatId of payload.seat_ids) {
      const seat = seats.find((item) => item.id === seatId)
      if (!seat) {
        continue
      }

      const existingHold = this.holds.find(
        (hold) => hold.seat_id === seatId && hold.user_id === payload.user_id && hold.status === 'HELD',
      )
      if (existingHold) {
        newHolds.push(existingHold)
        continue
      }

      const hold: Hold = {
        id: 5000 + this.holds.length + 1,
        event_id: eventId,
        seat_id: seatId,
        user_id: payload.user_id,
        status: 'HELD',
        expires_at: expiresAt,
      }

      this.holds.push(hold)
      newHolds.push(hold)

      const currentSeat = this.seatsByEvent[eventId]?.find((item) => item.id === seatId)
      if (currentSeat) {
        currentSeat.status = 'HELD'
        currentSeat.hold_id = hold.id
        currentSeat.held_by_user_id = payload.user_id
        currentSeat.expires_at = expiresAt
      }
    }

    return { holds: newHolds }
  }

  async confirmHolds(payload: { user_id: string; hold_ids: number[] }): Promise<ConfirmHoldsResponse> {
    const user = this.users.find((item) => item.id === payload.user_id)
    if (!user) {
      throw this.error('USER_NOT_FOUND', 'El usuario no existe')
    }

    const invalidHoldIds = payload.hold_ids.filter((holdId) => !this.holds.some((hold) => hold.id === holdId))
    if (invalidHoldIds.length > 0) {
      throw this.error('HOLDS_NOT_FOUND', 'Alguna retención no existe', undefined, invalidHoldIds)
    }

    const notConfirmable = payload.hold_ids.filter((holdId) => {
      const hold = this.holds.find((item) => item.id === holdId)
      return !hold || hold.user_id !== payload.user_id || hold.status !== 'HELD'
    })

    if (notConfirmable.length > 0) {
      throw this.error('HOLDS_NOT_CONFIRMABLE', 'Alguna retención no puede confirmarse', undefined, notConfirmable)
    }

    const confirmedHolds = payload.hold_ids.map((holdId) => {
      const hold = this.holds.find((item) => item.id === holdId)!
      hold.status = 'CONFIRMED'
      const seat = Object.values(this.seatsByEvent).flat().find((item) => item.hold_id === holdId)
      if (seat) {
        seat.status = 'CONFIRMED'
        seat.hold_id = hold.id
        seat.held_by_user_id = hold.user_id
        seat.expires_at = null
      }

      return {
        id: hold.id,
        seat_id: hold.seat_id,
        user_id: hold.user_id,
        status: hold.status,
      }
    })

    return { holds: confirmedHolds }
  }

  async releaseHold(holdId: number): Promise<void> {
    const hold = this.holds.find((item) => item.id === holdId)
    if (!hold) {
      throw this.error('HOLD_NOT_FOUND', 'La retención no existe')
    }

    if (hold.status === 'CONFIRMED') {
      throw this.error('HOLD_NOT_RELEASABLE', 'La retención está confirmada')
    }

    hold.status = 'HELD'
    const seat = Object.values(this.seatsByEvent).flat().find((item) => item.hold_id === holdId)
    if (seat) {
      seat.status = 'AVAILABLE'
      seat.hold_id = null
      seat.held_by_user_id = null
      seat.expires_at = null
    }
  }

  private error(code: string, message: string, seatIds?: number[], holdIds?: number[]): ApiErrorResponse {
    return {
      detail: {
        code,
        message,
        ...(seatIds ? { seat_ids: seatIds } : {}),
        ...(holdIds ? { hold_ids: holdIds } : {}),
      },
    }
  }
}
