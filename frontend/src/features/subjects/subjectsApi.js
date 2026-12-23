import { baseApi } from '../../api/baseApi.js'

export const subjectsApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    getSubjects: builder.query({
      query: () => '/subjects',
      providesTags: ['Subject'],
    }),
    createSubject: builder.mutation({
      query: (body) => ({ url: '/subjects', method: 'POST', body }),
      invalidatesTags: (_result, error) => error ? [] : ['Subject'],
    }),
    updateSubject: builder.mutation({
      query: ({ id, ...body }) => ({ url: `/subjects/${id}`, method: 'PATCH', body }),
      invalidatesTags: (_result, error) => error ? [] : ['Subject', 'Task'],
    }),
    deleteSubject: builder.mutation({
      query: (id) => ({ url: `/subjects/${id}`, method: 'DELETE' }),
      invalidatesTags: (_result, error) => error ? [] : ['Subject', 'Task'],
    }),
  }),
})

export const {
  useGetSubjectsQuery,
  useCreateSubjectMutation,
  useUpdateSubjectMutation,
  useDeleteSubjectMutation,
} = subjectsApi
