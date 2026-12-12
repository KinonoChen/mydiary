'use client'

import { SessionProvider } from 'next-auth/react'

interface AuthProviderProps {
  children: React.ReactNode
}

export function AuthProvider({ children }: AuthProviderProps) {
  return (
    <SessionProvider
      refetchOnWindowFocus
      refetchInterval={3600}
      refetchWhenOffline={false}
    >
      {children}
    </SessionProvider>
  )
}
