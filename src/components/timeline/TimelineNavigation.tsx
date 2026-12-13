'use client'

import { useState } from 'react'
import { ChevronDownIcon, CloseIcon, SearchIcon } from '@/components/ui/Icons'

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
    <div
      data-timeline-nav
      className="sticky top-16 z-20 bg-[var(--paper-bg-translucent)] backdrop-blur-md border-b border-[var(--paper-border)] py-4 mb-8"
    >
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3">
        <div className="flex items-baseline gap-3">
          <h1 className="text-2xl sm:text-3xl font-bold paper-heading text-[var(--paper-text)]">
            时间主线
          </h1>
          <span className="text-xs paper-num text-[var(--paper-text-muted)]">
            共 {totalCount} 篇日记
          </span>
        </div>

        <div className="flex items-center gap-4">
          {/* 搜索开关 */}
          <button
            type="button"
            aria-label="在时间主线中搜索"
            aria-expanded={isSearchExpanded}
            title="在时间主线中搜索"
            onClick={() => setIsSearchExpanded(!isSearchExpanded)}
            className={`inline-flex items-center justify-center w-8 h-8 rounded-full transition-colors cursor-pointer ${
              isSearchExpanded || searchQuery
                ? 'bg-[var(--paper-accent-soft)] text-[var(--paper-accent)]'
                : 'text-[var(--paper-text-secondary)] hover:bg-[var(--paper-surface-hover)] hover:text-[var(--paper-text)]'
            }`}
          >
            <SearchIcon className="w-4 h-4" />
          </button>

          {/* 月份快速跳转（无框下划线风格） */}
          <div className="relative">
            <select
              aria-label="跳转到月份"
              value=""
              onChange={(e) => {
                if (e.target.value) {
                  setIsSearchExpanded(false)
                  onMonthSelect(e.target.value)
                }
              }}
              className="paper-underline-input appearance-none pr-6 py-1 text-sm cursor-pointer bg-[var(--paper-bg)]"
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
            <ChevronDownIcon className="w-3.5 h-3.5 text-[var(--paper-text-muted)] pointer-events-none absolute right-0.5 top-1/2 -translate-y-1/2" />
          </div>
        </div>
      </div>

      {/* 展开式极简下划线搜索栏 */}
      {isSearchExpanded && (
        <div className="mt-3.5 pt-1 flex items-center gap-2">
          <SearchIcon className="w-4 h-4 text-[var(--paper-text-muted)] shrink-0" />
          <input
            type="search"
            aria-label="搜索时间主线"
            onKeyDown={(e) => {
              if (e.key === 'Escape') {
                e.preventDefault()
                setIsSearchExpanded(false)
              }
            }}
            placeholder="在时间主线中搜索标题或正文..."
            value={searchQuery}
            onChange={(e) => onSearch(e.target.value)}
            className="paper-underline-input flex-1 py-1.5 text-sm"
            autoFocus={isSearchExpanded}
          />
          {searchQuery ? (
            <button
              type="button"
              onClick={() => onSearch('')}
              aria-label="清空搜索"
              className="p-1 text-[var(--paper-text-muted)] hover:text-[var(--paper-text)] transition-colors cursor-pointer"
            >
              <CloseIcon className="w-3.5 h-3.5" />
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setIsSearchExpanded(false)}
              className="text-xs text-[var(--paper-text-muted)] hover:text-[var(--paper-text)] cursor-pointer"
            >
              收起
            </button>
          )}
        </div>
      )}

      {searchQuery && (
        <div className="mt-2 flex items-center gap-2 text-xs text-[var(--paper-text-muted)]">
          <span className="truncate">正在筛选包含 “<span className="text-[var(--paper-text-secondary)]">{searchQuery}</span>” 的日记</span>
          {!isSearchExpanded && (
            <button type="button" onClick={() => onSearch('')} className="shrink-0 text-[var(--paper-accent)] cursor-pointer">
              清除筛选
            </button>
          )}
        </div>
      )}
    </div>
  )
}
