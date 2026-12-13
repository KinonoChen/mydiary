'use client'

import { useEffect, useState } from 'react'
import TimelineItem from './TimelineItem'
import { ChevronDownIcon } from '@/components/ui/Icons'

interface Diary {
  id: string
  title: string
  content: string
  wordCount?: number
  tags: string[]
  mood: string[] | null
  weather: string[] | null
  createdAt: string
  updatedAt: string
}

interface TimelineMonthProps {
  month: string
  diaries: Diary[]
  getTagDisplay: (value: string, type: 'mood' | 'weather' | 'tag') => { text: string; icon?: string }
  showPreview?: boolean
  defaultExpanded?: boolean
  expandRequest?: number
}

export default function TimelineMonth({
  month,
  diaries,
  getTagDisplay,
  showPreview = false,
  defaultExpanded = true,
  expandRequest,
}: TimelineMonthProps) {
  const [isExpanded, setIsExpanded] = useState(defaultExpanded)

  useEffect(() => {
    if (expandRequest) setIsExpanded(true)
  }, [expandRequest])

  const totalDiaries = diaries.length
  const totalWords = diaries.reduce((sum, diary) => sum + (diary.wordCount ?? diary.content.length), 0)

  return (
    <section className="relative" data-month={month}>
      {/* 月份细线标题 */}
      <button
        type="button"
        className="w-full text-left flex items-center justify-between gap-3 pb-2.5 mb-5 border-b border-[var(--paper-border)] hover:border-[var(--paper-border-strong)] transition-colors cursor-pointer month-header"
        onClick={() => setIsExpanded(!isExpanded)}
      >
        <div className="flex items-baseline gap-3">
          <h2 className="text-lg font-bold paper-heading paper-num text-[var(--paper-text)]">
            {month}
          </h2>
          <div className="flex items-center gap-2 text-xs paper-num text-[var(--paper-text-muted)]">
            <span>{totalDiaries} 篇</span>
            <span className="opacity-50">/</span>
            <span>{totalWords.toLocaleString()} 字</span>
          </div>
        </div>

        <ChevronDownIcon
          className={`w-4 h-4 text-[var(--paper-text-muted)] transition-transform ${
            isExpanded ? 'rotate-180' : ''
          }`}
        />
      </button>

      {/* 时间轴竖线与日记节点 */}
      {isExpanded && (
        <div className="relative">
          {diaries.length > 0 && (
            <div className="absolute left-[54px] -translate-x-1/2 top-4 bottom-6 w-px bg-[var(--paper-border-strong)]" />
          )}

          {diaries.length > 0 ? (
            <div className="space-y-1">
              {diaries.map((diary) => (
                <div key={diary.id} className="relative">
                  <TimelineItem
                    diary={diary}
                    getTagDisplay={getTagDisplay}
                    showPreview={showPreview}
                  />
                </div>
              ))}
            </div>
          ) : (
            <div className="text-center py-8 text-sm text-[var(--paper-text-muted)]">
              这个月还没有日记
            </div>
          )}
        </div>
      )}

      {/* 折叠摘要 */}
      {!isExpanded && diaries.length > 0 && (
        <div className="pb-2 text-xs text-[var(--paper-text-muted)] truncate">
          {diaries.slice(0, 3).map((diary) => diary.title).join(' · ')}
          {diaries.length > 3 && ' ...'}
        </div>
      )}
    </section>
  )
}
