'use client'

import Link from 'next/link'
import { useEffect, useRef, useState } from 'react'
import { ChevronRightIcon } from '@/components/ui/Icons'
import type { MemoryEntry } from '@/lib/on-this-day'
import { useMemorySettings } from '@/lib/use-memory-settings'

interface Props {
  userId: string
  timezone: string
  today: string
}

const action = 'text-xs text-[var(--paper-text-secondary)] hover:text-[var(--paper-accent)] cursor-pointer py-2'

export default function OnThisDay({ userId, timezone, today }: Props) {
  const { dismissedDate, save, saveFailed } = useMemorySettings(userId)
  const dismissed = dismissedDate === today
  const [entries, setEntries] = useState<MemoryEntry[]>([])
  const [error, setError] = useState(false)
  const [retry, setRetry] = useState(0)

  useEffect(() => {
    if (dismissed) return
    const controller = new AbortController()
    const { signal } = controller
    async function load() {
      try {
        const params = new URLSearchParams({ timezone })
        const res = await fetch('/api/diaries/on-this-day?' + params, { signal, cache: 'no-store' })
        if (!res.ok) throw new Error()
        const data: MemoryEntry[] = await res.json()
        if (!signal.aborted) setEntries(data)
      } catch {
        if (!signal.aborted) setError(true)
      }
    }
    load()
    return () => controller.abort()
  }, [timezone, dismissed, retry])

  if (dismissed) return (
    <div className="flex items-center justify-between gap-2 text-xs text-[var(--paper-text-muted)]">
      <span>那年今日已收起{saveFailed && '（仅本页）'}</span>
      <button type="button" className={action} onClick={() => save('')}>重新展开</button>
    </div>
  )
  if (error) return (
    <button type="button" className={action} onClick={() => { setError(false); setRetry(n => n + 1) }}>
      那年今日加载失败，点击重试
    </button>
  )

  if (!entries.length) return null
  const groups = new Map<number, MemoryEntry[]>()
  for (const entry of entries) {
    const year = groups.get(entry.anniversaryYear) ?? []
    year.push(entry)
    groups.set(entry.anniversaryYear, year)
  }
  return <MemoryYears groups={groups} today={today} dismiss={() => save(today)} />
}

const arrow = 'p-2 rounded-full cursor-pointer hover:bg-[var(--paper-surface-hover)] disabled:opacity-30 disabled:cursor-default disabled:hover:bg-transparent'

function MemoryYears({ groups, today, dismiss }: {
  groups: Map<number, MemoryEntry[]>
  today: string
  dismiss: () => void
}) {
  const years = [...groups.keys()]
  const [page, setPage] = useState(0)
  const rail = useRef<HTMLDivElement>(null)
  const dragStart = useRef<number | null>(null)
  const multiple = years.length > 1

  function goTo(index: number) {
    const el = rail.current
    if (el) el.scrollTo({ left: index * el.clientWidth })
  }

  return (
    <section aria-label="那年今日" className="mb-8 pb-6 border-b border-[var(--paper-border)]">
      <div className="flex items-center gap-2 sm:gap-4 mb-3">
        <h2 className="text-xl font-bold paper-heading">那年今日</h2>
        {multiple && (
          <div className="flex items-center text-sm paper-num text-[var(--paper-text-secondary)]">
            <button type="button" aria-label="返回较近年份" disabled={page === 0} className={arrow}
              onClick={() => goTo(page - 1)}>
              <ChevronRightIcon className="w-4 h-4 rotate-180" />
            </button>
            <span aria-live="polite" aria-atomic="true">{years[page]} 年</span>
            <button type="button" aria-label="查看更早年份" disabled={page === years.length - 1} className={arrow}
              onClick={() => goTo(page + 1)}>
              <ChevronRightIcon className="w-4 h-4" />
            </button>
          </div>
        )}
        <button type="button" className={action + ' ml-auto'} onClick={dismiss}>今天不看</button>
      </div>
      {/* 触屏和触控板使用原生滚动吸附，鼠标横拖也可切换年份。 */}
      <div ref={rail}
        className="flex overflow-x-auto snap-x snap-mandatory overscroll-x-contain motion-safe:scroll-smooth [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        onScroll={event => {
          const { scrollLeft, clientWidth } = event.currentTarget
          if (clientWidth) setPage(Math.max(0, Math.min(years.length - 1, Math.round(scrollLeft / clientWidth))))
        }}
        onPointerDown={event => {
          if (multiple && event.pointerType === 'mouse' && event.button === 0) dragStart.current = event.clientX
        }}
        onPointerMove={event => {
          if (dragStart.current === null || event.buttons !== 1) return
          if (Math.abs(event.clientX - dragStart.current) > 8) event.currentTarget.setPointerCapture(event.pointerId)
        }}
        onPointerUp={event => {
          if (dragStart.current === null) return
          const dx = event.clientX - dragStart.current
          dragStart.current = null
          if (Math.abs(dx) >= 40) goTo(page - Math.sign(dx))
        }}
        onPointerCancel={() => { dragStart.current = null }}
        onPointerLeave={() => { dragStart.current = null }}>
        {years.map((year, i) => (
          <div key={year} inert={page !== i}
            className={`w-full shrink-0 snap-start snap-always border-l-2 border-[var(--paper-accent-border)] pl-4 sm:pl-5 ${multiple ? 'select-none' : ''}`}>
            <YearEntries entries={groups.get(year)!} today={today} showYear={!multiple} />
          </div>
        ))}
      </div>
    </section>
  )
}

function YearEntries({ entries, today, showYear }: { entries: MemoryEntry[]; today: string; showYear: boolean }) {
  const [current, setIndex] = useState(0)
  const entry = entries[current] ?? entries[0]
  const [year, month, day] = entry.date.split('-').map(Number)
  const exact = entry.date.slice(5) === today.slice(5)
  const yearsAgo = Number(today.slice(0, 4)) - entry.anniversaryYear

  return (
    <>
      <div aria-live="polite" aria-atomic="true">
        <div className="flex flex-wrap items-baseline gap-x-3 text-xs paper-num">
          <span className="font-semibold text-[var(--paper-accent)]">
            {yearsAgo} 年前的{exact ? '今天' : '这几天'}
          </span>
          <time dateTime={entry.date} className="text-[var(--paper-text-muted)]">
            {(showYear || year !== entry.anniversaryYear) && `${year} 年 `}{month} 月 {day} 日
          </time>
        </div>
        <Link href={'/diary/' + entry.id} draggable={false} className="block group mt-2 [overflow-wrap:anywhere]">
          <h3 className="paper-heading text-lg font-bold truncate group-hover:text-[var(--paper-accent)]">
            {entry.title}
          </h3>
          <p className="mt-1.5 text-sm leading-relaxed text-[var(--paper-text-secondary)] line-clamp-2">
            {entry.preview}
          </p>
        </Link>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-x-3 mt-2">
        <div className="flex gap-4">
          <Link href={'/diary/' + entry.id} draggable={false} className="text-xs py-2 text-[var(--paper-accent)] hover:underline">重读这篇 →</Link>
          <Link href={`/diary/${entry.id}#annotate`} draggable={false} className={action}>写下此刻感受</Link>
        </div>
        {entries.length > 1 && (
          <div className="inline-flex items-center text-xs paper-num text-[var(--paper-text-secondary)]">
            {[-1, 1].map(delta => (
              <button key={delta} type="button" aria-label={delta < 0 ? '上一篇回忆' : '下一篇回忆'}
                className={arrow}
                style={{ order: delta }}
                onClick={() => setIndex((current + delta + entries.length) % entries.length)}>
                <ChevronRightIcon className={delta < 0 ? 'w-4 h-4 rotate-180' : 'w-4 h-4'} />
              </button>
            ))}
            <span>{current + 1} / {entries.length} 篇</span>
          </div>
        )}
      </div>
    </>
  )
}
