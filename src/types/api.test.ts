import { describe, expect, it } from 'vitest'
import { InMemoryApiClient } from './api'

describe('InMemoryApiClient', () => {
  it('returns sample seats and creates a hold for the requested seats', async () => {
    const client = new InMemoryApiClient()

    const seatsResponse = await client.getEventSeats(1)
    expect(seatsResponse.seats.length).toBeGreaterThan(0)
    expect(seatsResponse.seats[0].status).toBe('AVAILABLE')

    const holdResponse = await client.createHolds(1, {
      user_id: 'user-1',
      seat_ids: [101],
    })

    expect(holdResponse.holds).toHaveLength(1)
    expect(holdResponse.holds[0].user_id).toBe('user-1')
    expect(holdResponse.holds[0].status).toBe('HELD')
  })

  it('genera una expiración de retención futura y breve', async () => {
    const client = new InMemoryApiClient()

    const holdResponse = await client.createHolds(1, {
      user_id: 'user-1',
      seat_ids: [101],
    })

    const expiresAt = new Date(holdResponse.holds[0].expires_at ?? '').getTime()

    expect(expiresAt).toBeGreaterThan(Date.now() + 4 * 60 * 1000)
    expect(expiresAt).toBeLessThan(Date.now() + 6 * 60 * 1000)
  })

  it('sincroniza el estado entre dos clientes distintos mediante localStorage', async () => {
    window.localStorage.clear()

    const firstClient = new InMemoryApiClient()
    await firstClient.createHolds(1, {
      user_id: 'user-1',
      seat_ids: [101],
    })

    const secondClient = new InMemoryApiClient()
    const secondSeats = await secondClient.getEventSeats(1)

    expect(secondSeats.seats.find((seat) => seat.id === 101)?.status).toBe('HELD')
    expect(secondSeats.seats.find((seat) => seat.id === 101)?.held_by_user_id).toBe('user-1')
  })
})
