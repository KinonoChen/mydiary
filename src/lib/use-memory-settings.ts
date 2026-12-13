'use client'

import { useEffect, useState } from 'react'

function readDismissedDate(key: string): string {
  try {
    const saved = JSON.parse(localStorage.getItem(key) || 'null')
    if (typeof saved?.dismissed === 'string') return saved.dismissed
  } catch {
    // 浏览器禁用存储时仍可在当前页面收起回忆。
  }
  return ''
}

export function useMemorySettings(userId: string) {
  const key = 'mydiary:memories:' + userId
  const [dismissedDate, setDismissedDate] = useState(() => readDismissedDate(key))
  const [saveFailed, setSaveFailed] = useState(false)

  useEffect(() => {
    const sync = (event: StorageEvent) => {
      if (event.key === key || event.key === null) setDismissedDate(readDismissedDate(key))
    }
    window.addEventListener('storage', sync)
    return () => window.removeEventListener('storage', sync)
  }, [key])

  function save(dismissed: string) {
    setDismissedDate(dismissed)
    try {
      if (dismissed) localStorage.setItem(key, JSON.stringify({ dismissed }))
      else localStorage.removeItem(key)
      setSaveFailed(false)
    } catch {
      setSaveFailed(true)
    }
  }
  return { dismissedDate, save, saveFailed }
}
