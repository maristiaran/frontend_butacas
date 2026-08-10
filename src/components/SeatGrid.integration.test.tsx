// @vitest-environment jsdom

import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { Provider } from 'react-redux'
import { describe, expect, it, beforeEach } from 'vitest'
import { configureStore } from '@reduxjs/toolkit'
import { SeatGrid } from './SeatGrid'
import userReducer from '../store/userSlice'
import uiReducer from '../store/uiSlice'
import { InMemoryApiClient } from '../types/api'

describe('SeatGrid integration', () => {
  beforeEach(() => {
    window.localStorage.clear()
  })

  it('muestra una butaca retenida tras una operación exitosa', async () => {
    const client = new InMemoryApiClient()
    const queryClient = new QueryClient()
    const store = configureStore({ reducer: { user: userReducer, ui: uiReducer } })
    store.dispatch({ type: 'user/setSelectedUser', payload: { id: 'user-1', name: 'Ana' } })

    const seats = await client.getEventSeats(1)
    const hold = await client.createHolds(1, { user_id: 'user-1', seat_ids: [101] })

    render(
      <Provider store={store}>
        <QueryClientProvider client={queryClient}>
          <SeatGrid eventId={1} seats={seats.seats.map((seat) => {
            if (seat.id === 101) {
              return {
                ...seat,
                status: 'HELD',
                hold_id: hold.holds[0].id,
                held_by_user_id: 'user-1',
                expires_at: '2026-08-08T21:30:00Z',
              }
            }
            return seat
          })} />
        </QueryClientProvider>
      </Provider>,
    )

    await waitFor(() => {
      expect(screen.getByText('A1')).toBeTruthy()
    })
  })

  it('persiste la selección en localStorage para otra pestaña', async () => {
    const client = new InMemoryApiClient()
    const queryClient = new QueryClient()
    const store = configureStore({ reducer: { user: userReducer, ui: uiReducer } })
    store.dispatch({ type: 'user/setSelectedUser', payload: { id: 'user-1', name: 'Ana' } })

    const seats = await client.getEventSeats(1)

    render(
      <Provider store={store}>
        <QueryClientProvider client={queryClient}>
          <SeatGrid eventId={1} seats={seats.seats} />
        </QueryClientProvider>
      </Provider>,
    )

    fireEvent.click(screen.getByRole('button', { name: /butaca a1/i }))

    await waitFor(() => {
      expect(window.localStorage.getItem('ticket-app:selected-seats:1:user-1')).toContain('101')
    })
  })
})
