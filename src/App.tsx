import { RouterProvider } from 'react-router-dom'
import { router } from './app/router'
import { AuthProvider } from './features/auth/AuthContext'
import './App.css'
import { Analytics } from '@vercel/analytics/react'

function App() {
  return (
    <AuthProvider>
      <RouterProvider router={router} />
    </AuthProvider>
  )
  return (
    <>
      <RouterProvider router={router} />
      <Analytics />
    </>
  )
}

export default App
