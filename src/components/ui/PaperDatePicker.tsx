'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import { CalendarIcon, ChevronDownIcon } from './Icons'
import { getLocalDateString } from '@/lib/utils'

interface PaperDatePickerProps {
  id?: string
  value: string // YYYY-MM-DD
  onChange: (value: string) => void
  className?: string
}

const WEEKDAYS = ['日', '一', '二', '三', '四', '五', '六']

function parseDateParts(value: string): { year: number; month: number; day: number } {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value)
  if (match) {
    return {
      year: Number(match[1]),
      month: Number(match[2]) - 1,
      day: Number(match[3]),
    }
  }
  const now = new Date()
  return { year: now.getFullYear(), month: now.getMonth(), day: now.getDate() }
}

function formatYMD(year: number, month: number, day: number) {
  return `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`
}

export default function PaperDatePicker({ id, value, onChange, className = '' }: PaperDatePickerProps) {
  const [open, setOpen] = useState(false)
  const containerRef = useRef<HTMLDivElement>(null)
  const dialogRef = useRef<HTMLDialogElement>(null)

  const selected = useMemo(() => parseDateParts(value), [value])
  const [viewYear, setViewYear] = useState(selected.year)
  const [viewMonth, setViewMonth] = useState(selected.month)

  // 当外部点击 今天/昨天/前天 改变 value 时，同步面板年月
  useEffect(() => {
    setViewYear(selected.year)
    setViewMonth(selected.month)
  }, [selected.year, selected.month])

  useEffect(() => {
    const dialog = dialogRef.current
    if (!open || !dialog) return
    const mobile = window.matchMedia('(max-width: 639.98px)')
    const display = () => {
      if (dialog.open) dialog.close()
      if (mobile.matches) dialog.showModal()
      else dialog.show()
    }
    display()
    mobile.addEventListener('change', display)
    const handleClickOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false)
      }
    }
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false)
    }
    document.addEventListener('mousedown', handleClickOutside)
    document.addEventListener('keydown', handleKeyDown)
    return () => {
      mobile.removeEventListener('change', display)
      dialog.close()
      document.removeEventListener('mousedown', handleClickOutside)
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [open])

  const todayStr = getLocalDateString()

  const calendarCells = useMemo(() => {
    const firstWeekday = new Date(viewYear, viewMonth, 1).getDay()
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate()
    const cells: Array<number | null> = Array.from({ length: firstWeekday }, () => null)
    for (let day = 1; day <= daysInMonth; day++) {
      cells.push(day)
    }
    return cells
  }, [viewYear, viewMonth])

  const shiftMonth = (delta: number) => {
    const next = new Date(viewYear, viewMonth + delta, 1)
    setViewYear(next.getFullYear())
    setViewMonth(next.getMonth())
  }

  const displayLabel = value
    ? `${selected.year}年${selected.month + 1}月${selected.day}日`
    : '选择日期'

  return (
    <div ref={containerRef} className={`relative inline-block ${className}`}>
      <button
        id={id}
        type="button"
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => {
          setViewYear(selected.year)
          setViewMonth(selected.month)
          setOpen((prev) => !prev)
        }}
        className="inline-flex items-center gap-1.5 border-b border-[var(--paper-border-strong)] hover:border-[var(--paper-accent)] py-1 px-1 text-xs sm:text-sm paper-num text-[var(--paper-text)] transition-colors cursor-pointer"
      >
        <CalendarIcon className="w-3.5 h-3.5 text-[var(--paper-text-muted)]" />
        <span>{displayLabel}</span>
        <ChevronDownIcon
          className={`w-3.5 h-3.5 text-[var(--paper-text-muted)] transition-transform ${open ? 'rotate-180' : ''}`}
        />
      </button>

      {open && (
        <dialog
          ref={dialogRef}
          onCancel={() => setOpen(false)}
          onClick={(event) => {
            if (event.target !== event.currentTarget) return
            const rect = event.currentTarget.getBoundingClientRect()
            if (event.clientX < rect.left || event.clientX > rect.right ||
              event.clientY < rect.top || event.clientY > rect.bottom) setOpen(false)
          }}
          aria-label="选择记录日期"
          className="paper-popover fixed inset-0 m-auto z-40 w-[300px] max-w-[calc(100vw-2rem)] max-h-[90dvh] overflow-y-auto overscroll-contain p-4 text-[var(--paper-text)] backdrop:bg-black/30 sm:absolute sm:inset-auto sm:left-0 sm:top-full sm:m-0 sm:mt-2 sm:w-[276px] animate-fade-in"
        >
          {/* 年月切换栏 */}
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-1">
              <button
                type="button"
                aria-label="上一年"
                onClick={() => setViewYear((y) => y - 1)}
                className="w-7 h-7 rounded-full inline-flex items-center justify-center text-xs text-[var(--paper-text-muted)] hover:bg-[var(--paper-surface-hover)] hover:text-[var(--paper-text)] cursor-pointer"
              >
                «
              </button>
              <button
                type="button"
                aria-label="上一月"
                onClick={() => shiftMonth(-1)}
                className="w-7 h-7 rounded-full inline-flex items-center justify-center text-sm text-[var(--paper-text-muted)] hover:bg-[var(--paper-surface-hover)] hover:text-[var(--paper-text)] cursor-pointer"
              >
                ‹
              </button>
            </div>

            <span className="text-sm font-semibold paper-heading paper-num text-[var(--paper-text)]">
              {viewYear}年 {viewMonth + 1}月
            </span>

            <div className="flex items-center gap-1">
              <button
                type="button"
                aria-label="下一月"
                onClick={() => shiftMonth(1)}
                className="w-7 h-7 rounded-full inline-flex items-center justify-center text-sm text-[var(--paper-text-muted)] hover:bg-[var(--paper-surface-hover)] hover:text-[var(--paper-text)] cursor-pointer"
              >
                ›
              </button>
              <button
                type="button"
                aria-label="下一年"
                onClick={() => setViewYear((y) => y + 1)}
                className="w-7 h-7 rounded-full inline-flex items-center justify-center text-xs text-[var(--paper-text-muted)] hover:bg-[var(--paper-surface-hover)] hover:text-[var(--paper-text)] cursor-pointer"
              >
                »
              </button>
            </div>
          </div>

          {/* 星期表头 */}
          <div className="grid grid-cols-7 text-center text-xs text-[var(--paper-text-muted)] mb-1.5">
            {WEEKDAYS.map((w) => (
              <div key={w} className="py-1">
                {w}
              </div>
            ))}
          </div>

          {/* 日期网格 */}
          <div className="grid grid-cols-7 gap-y-1 text-center">
            {calendarCells.map((day, idx) => {
              if (!day) return <div key={`empty-${idx}`} />
              const cellStr = formatYMD(viewYear, viewMonth, day)
              const isSelected = cellStr === value
              const isToday = cellStr === todayStr

              return (
                <button
                  key={cellStr}
                  type="button"
                  onClick={() => {
                    onChange(cellStr)
                    setOpen(false)
                  }}
                  className={`mx-auto w-8 h-8 rounded-full inline-flex items-center justify-center text-xs paper-num transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-[var(--paper-pine)] text-[var(--paper-pine-fg)] font-semibold'
                      : isToday
                        ? 'border border-[var(--paper-accent)] text-[var(--paper-accent)] font-semibold hover:bg-[var(--paper-accent-soft)]'
                        : 'text-[var(--paper-text)] hover:bg-[var(--paper-surface-hover)]'
                  }`}
                >
                  {day}
                </button>
              )
            })}
          </div>

          {/* 底部快捷：回到今天 */}
          <div className="mt-3 pt-2.5 border-t border-[var(--paper-border)] flex items-center justify-between text-xs">
            <span className="text-[var(--paper-text-muted)] paper-num">{value || todayStr}</span>
            <button type="button" className="sm:hidden py-1" onClick={() => setOpen(false)}>
              取消
            </button>
            <button
              type="button"
              onClick={() => {
                onChange(todayStr)
                setOpen(false)
              }}
              className="text-[var(--paper-accent)] hover:underline font-medium cursor-pointer"
            >
              回到今天
            </button>
          </div>
        </dialog>
      )}
    </div>
  )
}
