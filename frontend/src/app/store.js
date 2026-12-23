import { configureStore, createListenerMiddleware } from '@reduxjs/toolkit'
import { baseApi } from '../api/baseApi.js'
import authReducer, { logout, setCredentials } from '../features/auth/authSlice.js'

const storageKey = 'semesterflow.token'

function readToken() {
  try {
    return globalThis.sessionStorage?.getItem(storageKey) || null
  } catch {
    return null
  }
}

function saveToken(token) {
  try {
    if (token) globalThis.sessionStorage?.setItem(storageKey, token)
    else globalThis.sessionStorage?.removeItem(storageKey)
  } catch {
    // The session remains available in Redux when browser storage is blocked.
  }
}

const authListener = createListenerMiddleware()

authListener.startListening({
  actionCreator: setCredentials,
  effect: ({ payload }) => {
    saveToken(payload.token)
  },
})

authListener.startListening({
  actionCreator: logout,
  effect: (_, { dispatch }) => {
    saveToken(null)
    dispatch(baseApi.util.resetApiState())
  },
})

export const store = configureStore({
  reducer: {
    auth: authReducer,
    [baseApi.reducerPath]: baseApi.reducer,
  },
  preloadedState: { auth: { user: null, token: readToken() } },
  middleware: (getDefaultMiddleware) =>
    getDefaultMiddleware().prepend(authListener.middleware).concat(baseApi.middleware),
})
