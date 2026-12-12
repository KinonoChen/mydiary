'use client'

import { createContext, useContext, useEffect, useState } from 'react'
import { usePathname } from 'next/navigation'

interface Counts { encrypted: number; total: number }
const Status = createContext<Counts | null | undefined>(undefined)
export const useEncryptionStatus = () => useContext(Status)

export function EncryptionStatus({ children }: { children: React.ReactNode }) {
  const path = usePathname()
  const [counts, setCounts] = useState<Counts | null>()
  useEffect(() => {
    let request: AbortController | undefined
    async function refresh() {
      request?.abort()
      request = new AbortController()
      const { signal } = request
      try {
        const response = await fetch('/api/security/diaries', { signal, cache: 'no-store' })
        if (!response.ok) throw new Error()
        const stats = await response.json()
        if (!signal.aborted) setCounts(stats)
      } catch {
        if (!signal.aborted) setCounts(null)
      }
    }
    refresh()
    window.addEventListener('focus', refresh)
    window.addEventListener('mydiary:changed', refresh)
    return () => {
      request?.abort()
      window.removeEventListener('focus', refresh)
      window.removeEventListener('mydiary:changed', refresh)
    }
  }, [path])
  return <Status.Provider value={counts}>{children}</Status.Provider>
}
