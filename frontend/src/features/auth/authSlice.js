import { createSlice } from '@reduxjs/toolkit'

const initialState = { user: null, token: null }

const authSlice = createSlice({
  name: 'auth',
  initialState,
  reducers: {
    setCredentials(state, { payload }) {
      state.user = payload.user
      state.token = payload.token
    },
    logout() {
      return initialState
    },
  },
})

export const { setCredentials, logout } = authSlice.actions
export const selectCurrentUser = (state) => state.auth.user
export const selectToken = (state) => state.auth.token
export default authSlice.reducer
