'use client'

import Link from 'next/link'
import { useEffect, useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'

interface MiniCalendarProps {
  timezone: string
  today: string
}

type Days = Record<string, { id: string; title: string }[]>
const WEEKDAYS = ['日', '一', '二', '三', '四', '五', '六']

export default function MiniCalendar({ timezone, today }: MiniCalendarProps) {
  const router = useRouter()
  const [viewYear, setViewYear] = useState(Number(today.slice(0, 4)))
  const [viewMonth, setViewMonth] = useState(Number(today.slice(5, 7)) - 1)
  const [selected, setSelected] = useState('')
  const [days, setDays] = useState<Days | null>(null)
  const [error, setError] = useState(false)
  const [retry, setRetry] = useState(0)
  const month = viewYear + '-' + String(viewMonth + 1).padStart(2, '0')

  useEffect(() => {
    const controller = new AbortController()
    const { signal } = controller
    const params = new URLSearchParams({ month, timezone })
    async function load() {
      try {
        const res = await fetch('/api/diaries/calendar?' + params, { signal, cache: 'no-store' })
        if (!res.ok) throw new Error()
        const data: Days = await res.json()
        if (!signal.aborted) setDays(data)
      } catch {
        if (!signal.aborted) setError(true)
      }
    }
    load()
    return () => controller.abort()
  }, [month, timezone, retry])

  const cells = useMemo(() => {
    const firstWeekday = new Date(viewYear, viewMonth, 1).getDay()
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate()
    const items: Array<number | null> = Array.from({ length: firstWeekday }, () => null)
    for (let d = 1; d <= daysInMonth; d++) items.push(d)
    return items
  }, [viewYear, viewMonth])

  const shiftMonth = (delta: number) => {
    const next = new Date(viewYear, viewMonth + delta, 1)
    setDays(null)
    setSelected('')
    setError(false)
    setViewYear(next.getFullYear())
    setViewMonth(next.getMonth())
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between px-1">
        <button
          type="button"
          aria-label="上一月"
          onClick={() => shiftMonth(-1)}
          className="w-7 h-7 rounded-full inline-flex items-center justify-center text-base text-[var(--paper-text-muted)] hover:bg-[var(--paper-surface-hover)] hover:text-[var(--paper-text)] transition-colors cursor-pointer"
        >
          ‹
        </button>
        <span className="text-sm font-semibold paper-heading paper-num text-[var(--paper-text)]">
          {viewYear} 年 {viewMonth + 1} 月
        </span>
        <button
          type="button"
          aria-label="下一月"
          onClick={() => shiftMonth(1)}
          className="w-7 h-7 rounded-full inline-flex items-center justify-center text-base text-[var(--paper-text-muted)] hover:bg-[var(--paper-surface-hover)] hover:text-[var(--paper-text)] transition-colors cursor-pointer"
        >
          ›
        </button>
      </div>

      <div className="grid grid-cols-7 text-center text-xs text-[var(--paper-text-muted)]">
        {WEEKDAYS.map((w) => (
          <div key={w} className="py-1.5">
            {w}
          </div>
        ))}
      </div>

      <div className="grid grid-cols-7 gap-y-1.5 text-center">
        {cells.map((day, idx) => {
          if (!day) return <div key={`empty-${idx}`} />
          const key = month + '-' + String(day).padStart(2, '0')
          const isToday = key === today
          const dayDiaries = days?.[key]
          const hasDiary = !!dayDiaries && dayDiaries.length > 0

          return (
            <div key={key} className="flex flex-col items-center justify-center">
              <button
                type="button"
                disabled={!hasDiary}
                aria-current={isToday ? 'date' : undefined}
                aria-label={key + (hasDiary ? '，' + dayDiaries.length + ' 篇日记' : '')}
                aria-expanded={hasDiary && dayDiaries.length > 1 ? selected === key : undefined}
                title={hasDiary ? `${dayDiaries[0].title}${dayDiaries.length > 1 ? ` 等 ${dayDiaries.length} 篇` : ''}` : undefined}
                onClick={() => {
                  if (!hasDiary) return
                  if (dayDiaries.length > 1) setSelected(selected === key ? '' : key)
                  else router.push(`/diary/${dayDiaries[0].id}`)
                }}
                className={`w-8 h-8 rounded-full inline-flex items-center justify-center text-xs paper-num transition-colors ${
                  isToday
                    ? 'border border-[var(--paper-accent)] text-[var(--paper-accent)] font-semibold'
                    : 'text-[var(--paper-text)]'
                } ${
                  hasDiary
                    ? selected === key ? 'bg-[var(--paper-accent-soft)] cursor-pointer' : 'hover:bg-[var(--paper-surface-hover)] cursor-pointer'
                    : 'cursor-default'
                }`}
              >
                {day}
              </button>
              <span
                className="w-1 h-1 rounded-full mt-0.5 transition-opacity"
                style={{
                  backgroundColor: isToday ? 'var(--paper-accent)' : 'var(--paper-pine)',
                  opacity: hasDiary ? 0.72 : 0,
                }}
              />
            </div>
          )
        })}
      </div>
      {error ? (
        <button type="button" onClick={() => { setError(false); setRetry(n => n + 1) }}
          className="text-xs text-[var(--paper-danger)] cursor-pointer">
          月历加载失败，点击重试
        </button>
      ) : !days ? (
        <p role="status" className="text-xs text-[var(--paper-text-muted)]">正在加载月历…</p>
      ) : selected && days[selected] && (
        <section aria-label="当天日记" className="border-t border-[var(--paper-border)] pt-3 space-y-2">
          <h3 className="text-xs text-[var(--paper-text-muted)]">
            {viewMonth + 1} 月 {Number(selected.slice(-2))} 日 · {days[selected].length} 篇
          </h3>
          {days[selected].map(entry => (
            <Link key={entry.id} href={'/diary/' + entry.id}
              className="block text-sm py-1 break-words hover:text-[var(--paper-accent)]">
              {entry.title}
            </Link>
          ))}
        </section>
      )}
    </div>
  )
}
