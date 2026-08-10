import { createSlice, type PayloadAction } from '@reduxjs/toolkit'

interface UiState {
  theme: 'light' | 'dark'
  errorModalOpen: boolean
  errorMessage: string | null
  errorAffectedIds: number[]
}

const initialState: UiState = {
  theme: 'light',
  errorModalOpen: false,
  errorMessage: null,
  errorAffectedIds: [],
}

const uiSlice = createSlice({
  name: 'ui',
  initialState,
  reducers: {
    toggleTheme: (state) => {
      state.theme = state.theme === 'light' ? 'dark' : 'light'
    },
    setTheme: (state, action: PayloadAction<'light' | 'dark'>) => {
      state.theme = action.payload
    },
    openErrorModal: (state, action: PayloadAction<{ message: string; affectedIds?: number[] }>) => {
      state.errorModalOpen = true
      state.errorMessage = action.payload.message
      state.errorAffectedIds = action.payload.affectedIds ?? []
    },
    closeErrorModal: (state) => {
      state.errorModalOpen = false
      state.errorMessage = null
      state.errorAffectedIds = []
    },
  },
})

export const { toggleTheme, setTheme, openErrorModal, closeErrorModal } = uiSlice.actions
export default uiSlice.reducer
