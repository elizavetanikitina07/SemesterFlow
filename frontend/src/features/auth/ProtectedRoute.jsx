import { useSelector } from 'react-redux'
import { Navigate, Outlet } from 'react-router-dom'
import { selectCurrentUser } from './authSlice.js'

export default function ProtectedRoute() {
  const user = useSelector(selectCurrentUser)
  return user ? <Outlet /> : <Navigate to="/login" replace />
}
