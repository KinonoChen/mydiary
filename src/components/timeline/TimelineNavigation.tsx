'use client'

import { useState } from 'react'
import { SearchIcon } from '@/components/ui/Icons'

interface TimelineNavigationProps {
  availableMonths: string[]
  currentMonth?: string
  onMonthSelect: (month: string) => void
  onSearch: (query: string) => void
  searchQuery: string
  totalCount: number
}

export default function TimelineNavigation({
  availableMonths,
  currentMonth,
  onMonthSelect,
  onSearch,
  searchQuery,
  totalCount,
}: TimelineNavigationProps) {
  const [isSearchExpanded, setIsSearchExpanded] = useState(false)

  const formatMonthDisplay = (month: string) => {
    const [year, monthNum] = month.split('-')
    return `${year}年${parseInt(monthNum)}月`
  }

  const getAvailableYears = () => {
    const years = [...new Set(availableMonths.map((month) => month.split('-')[0]))]
    return years.sort((a, b) => b.localeCompare(a))
  }

  const getMonthsByYear = (year: string) => {
    return availableMonths
      .filter((month) => month.startsWith(year))
      .sort((a, b) => b.localeCompare(a))
  }

  const years = getAvailableYears()

  return (
    <div data-timeline-nav className="sticky top-14 lg:top-0 z-20 bg-[var(--paper-bg-translucent)] backdrop-blur-md border-b border-[var(--paper-border)] -mx-4 px-4 sm:-mx-6 sm:px-6 lg:-mx-10 lg:px-10 py-3.5 mb-6">
      <div className="max-w-3xl mx-auto">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex items-baseline gap-3">
            <h1 className="text-xl sm:text-2xl font-bold paper-heading text-[var(--paper-text)]">
              时间主线
            </h1>
            <span className="text-xs font-mono text-[var(--paper-text-muted)]">
              共 {totalCount} 篇日记
            </span>
          </div>

          <div className="flex items-center gap-2.5">
            {/* 搜索展开 */}
            <div className="relative">
              <button
                type="button"
                aria-label="在时间主线中搜索"
                onClick={() => setIsSearchExpanded(!isSearchExpanded)}
                className={`inline-flex items-center justify-center w-9 h-9 rounded-lg border transition-colors cursor-pointer ${
                  isSearchExpanded || searchQuery
                    ? 'border-[var(--paper-accent)] bg-[var(--paper-accent-soft)] text-[var(--paper-accent)]'
                    : 'border-[var(--paper-border)] bg-[var(--paper-surface)] text-[var(--paper-text-secondary)] hover:text-[var(--paper-text)]'
                }`}
              >
                <SearchIcon className="w-4 h-4" />
              </button>

              {isSearchExpanded && (
                <div className="absolute left-0 sm:left-auto sm:right-0 top-full mt-2 w-64 max-w-[calc(100vw-2rem)] paper-card p-3 z-30">
                  <input
                    type="search"
                    aria-label="搜索时间主线"
                    onKeyDown={e => { if (e.key === 'Escape') setIsSearchExpanded(false) }}
                    placeholder="搜索日记标题或内容..."
                    value={searchQuery}
                    onChange={(e) => onSearch(e.target.value)}
                    className="paper-input w-full px-3 py-2 text-sm"
                    autoFocus
                  />
                </div>
              )}
            </div>

            {/* 月份快速跳转 */}
            <select
              aria-label="跳转到月份"
              value=""
              onChange={(e) => { if (e.target.value) { setIsSearchExpanded(false); onMonthSelect(e.target.value) } }}
              className="paper-input px-3 py-2 text-xs sm:text-sm"
            >
              <option value="">{currentMonth ? formatMonthDisplay(currentMonth) : '跳转到月份'}</option>
              {years.map((year) => (
                <optgroup key={year} label={`${year}年`}>
                  {getMonthsByYear(year).map((month) => (
                    <option key={month} value={month}>
                      {formatMonthDisplay(month)}
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
          </div>
        </div>

        {searchQuery && (
          <div className="mt-2.5 truncate text-xs text-[var(--paper-text-secondary)]">
            搜索 “{searchQuery}” 的结果
          </div>
        )}
      </div>
    </div>
  )
}
