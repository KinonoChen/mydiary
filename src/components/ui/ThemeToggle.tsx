'use client'

import { useSyncExternalStore } from 'react'
import { MoonIcon, SunIcon } from './Icons'

const STORAGE_KEY = 'mydiary-theme'

function readTheme() {
  const value = document.documentElement.dataset.theme
  return value ? value === 'dark' : window.matchMedia('(prefers-color-scheme: dark)').matches
}

function subscribe(notify: () => void) {
  const system = window.matchMedia('(prefers-color-scheme: dark)')
  const sync = (event: StorageEvent) => {
    if (event.key !== STORAGE_KEY && event.key !== null) return
    if (event.newValue === 'light' || event.newValue === 'dark') {
      document.documentElement.dataset.theme = event.newValue
    } else {
      delete document.documentElement.dataset.theme
    }
    notify()
  }
  window.addEventListener('storage', sync)
  window.addEventListener(STORAGE_KEY, notify)
  system.addEventListener('change', notify)
  return () => {
    window.removeEventListener('storage', sync)
    window.removeEventListener(STORAGE_KEY, notify)
    system.removeEventListener('change', notify)
  }
}

export default function ThemeToggle({ className = '' }: { className?: string }) {
  const dark = useSyncExternalStore(subscribe, readTheme, () => false)
  const toggle = () => {
    const value = dark ? 'light' : 'dark'
    document.documentElement.dataset.theme = value
    window.dispatchEvent(new Event(STORAGE_KEY))
    try {
      localStorage.setItem(STORAGE_KEY, value)
    } catch {
      // ignore storage errors
    }
  }

  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={dark ? '切换到日间素笺模式' : '切换到夜间松墨模式'}
      title={dark ? '日间素笺' : '夜间松墨'}
      className={`inline-flex items-center justify-center rounded-full p-2 text-[var(--paper-text-secondary)] hover:bg-[var(--paper-surface-hover)] hover:text-[var(--paper-text)] transition-colors cursor-pointer ${className}`}
    >
      {dark ? <SunIcon className="w-[18px] h-[18px]" /> : <MoonIcon className="w-[18px] h-[18px]" />}
    </button>
  )
}
