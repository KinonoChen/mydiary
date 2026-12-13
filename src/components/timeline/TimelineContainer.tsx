'use client'

import { useEffect, useMemo } from 'react'
import TimelineMonth from './TimelineMonth'
import { getCurrentTimezone, formatTimezoneYearMonth } from '@/lib/timezone-client'

interface Diary {
  id: string
  title: string
  content: string
  tags: string[]
  mood: string[] | null
  weather: string[] | null
  createdAt: string
  updatedAt: string
}

interface TimelineContainerProps {
  diaries: Diary[]
  getTagDisplay: (value: string, type: 'mood' | 'weather' | 'tag') => { text: string; icon?: string }
  showPreview?: boolean
  isLoading?: boolean
  onLoadMore?: () => void
  hasMore?: boolean
  targetMonth?: string
  jump?: number
}

export default function TimelineContainer({
  diaries,
  getTagDisplay,
  showPreview = false,
  isLoading = false,
  onLoadMore,
  hasMore = false,
  targetMonth,
  jump,
}: TimelineContainerProps) {
  const groupedDiaries = useMemo(() => {
    const groups: { [key: string]: Diary[] } = {}
    const userTimezone = getCurrentTimezone()

    diaries.forEach((diary) => {
      const yearMonth = formatTimezoneYearMonth(new Date(diary.createdAt), userTimezone)

      if (!groups[yearMonth]) {
        groups[yearMonth] = []
      }
      groups[yearMonth].push(diary)
    })

    Object.keys(groups).forEach((month) => {
      groups[month].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    })

    const sortedMonths = Object.keys(groups).sort((a, b) => b.localeCompare(a))

    return sortedMonths.map((month) => ({
      month,
      diaries: groups[month],
    }))
  }, [diaries])

  useEffect(() => {
    const handleScroll = () => {
      if (!hasMore || isLoading || !onLoadMore) return

      const scrollTop = window.pageYOffset || document.documentElement.scrollTop
      const scrollHeight = document.documentElement.scrollHeight
      const clientHeight = window.innerHeight

      if (scrollTop + clientHeight >= scrollHeight - 1000) {
        onLoadMore()
      }
    }

    window.addEventListener('scroll', handleScroll)
    return () => window.removeEventListener('scroll', handleScroll)
  }, [hasMore, isLoading, onLoadMore])

  if (diaries.length === 0 && !isLoading) {
    return (
      <div className="flex flex-col items-center justify-center py-16 px-4 text-center">
        <h3 className="text-base font-bold paper-heading text-[var(--paper-text)] mb-1.5">
          还没有日记
        </h3>
        <p className="text-sm text-[var(--paper-text-muted)]">
          开始写第一篇日记，创建属于你的时间主线
        </p>
      </div>
    )
  }

  return (
    <div className="relative">
      <div className="space-y-10">
        {groupedDiaries.map(({ month, diaries: monthDiaries }, index) => (
          <TimelineMonth
            key={month}
            month={month}
            diaries={monthDiaries}
            getTagDisplay={getTagDisplay}
            showPreview={showPreview}
            defaultExpanded={index < 3 || targetMonth === month}
            expandRequest={targetMonth === month ? jump : undefined}
          />
        ))}
      </div>

      {isLoading && (
        <div className="flex justify-center py-10">
          <div className="flex items-center gap-2 text-sm text-[var(--paper-text-muted)]">
            <svg className="animate-spin h-4 w-4 text-[var(--paper-accent)]" fill="none" viewBox="0 0 24 24">
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
            </svg>
            <span>加载中...</span>
          </div>
        </div>
      )}

      {hasMore && !isLoading && onLoadMore && (
        <div className="py-6 text-center">
          <button type="button" onClick={onLoadMore} className="paper-btn-secondary px-5 py-2 text-sm cursor-pointer">
            加载更多
          </button>
        </div>
      )}

      {!hasMore && diaries.length > 0 && !isLoading && (
        <div className="text-center pt-8 pb-4">
          <div className="text-xs paper-num text-[var(--paper-text-muted)]">
            已显示全部 {diaries.length} 篇日记
          </div>
        </div>
      )}

      {!hasMore && diaries.length > 0 && (
        <div className="flex justify-center pb-6">
          <div className="flex items-center gap-2 text-xs text-[var(--paper-text-muted)]">
            <span className="w-1.5 h-1.5 bg-[var(--paper-accent)] rounded-full" />
            <span>时间主线开始</span>
            <span className="w-1.5 h-1.5 bg-[var(--paper-accent)] rounded-full" />
          </div>
        </div>
      )}
    </div>
  )
}
