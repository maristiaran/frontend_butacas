import { describe, expect, it } from 'vitest'
import reducer, { toggleTheme, setTheme, openErrorModal, closeErrorModal } from './uiSlice'

describe('uiSlice', () => {
  it('alterna el tema de claro a oscuro y viceversa', () => {
    const state = reducer(undefined, toggleTheme())
    expect(state.theme).toBe('dark')

    const next = reducer(state, toggleTheme())
    expect(next.theme).toBe('light')
  })

  it('setea y limpia el estado del modal de error', () => {
    const state = reducer(undefined, openErrorModal({ message: 'Conflicto', affectedIds: [101, 102] }))
    expect(state.errorModalOpen).toBe(true)
    expect(state.errorMessage).toBe('Conflicto')
    expect(state.errorAffectedIds).toEqual([101, 102])

    const next = reducer(state, closeErrorModal())
    expect(next.errorModalOpen).toBe(false)
    expect(next.errorMessage).toBeNull()
    expect(next.errorAffectedIds).toEqual([])
  })

  it('aplica el tema explícitamente', () => {
    const state = reducer(undefined, setTheme('dark'))
    expect(state.theme).toBe('dark')
  })
})
