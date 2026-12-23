import { createApi, fetchBaseQuery } from '@reduxjs/toolkit/query/react'
import { logout, selectToken } from '../features/auth/authSlice.js'

const fetchApi = fetchBaseQuery({
  baseUrl: '/api',
  prepareHeaders(headers, { getState }) {
    const token = selectToken(getState())
    if (token) {
      headers.set('Authorization', `Bearer ${token}`)
    }
    return headers
  },
})

export const baseApi = createApi({
  reducerPath: 'api',
  async baseQuery(args, api, extraOptions) {
    const token = selectToken(api.getState())
    const result = await fetchApi(args, api, extraOptions)
    const status = result.error?.originalStatus ?? result.error?.status

    if (status === 401 && !extraOptions?.public && token && token === selectToken(api.getState())) {
      api.dispatch(logout())
    }
    return result
  },
  tagTypes: ['User', 'Subject', 'Task'],
  endpoints: () => ({}),
})
