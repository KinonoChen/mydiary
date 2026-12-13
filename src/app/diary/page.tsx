'use client'

import { Suspense, useState, useEffect, useRef, useCallback } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { useSession } from 'next-auth/react'
import Link from 'next/link'
import DiaryCard from '@/components/diary/DiaryCard'
import TimelineContainer from '@/components/timeline/TimelineContainer'
import { formatDateTime, formatRelativeTime } from '@/lib/utils'
import { ChevronDownIcon, PenIcon } from '@/components/ui/Icons'

interface Tag {
  id: string
  type: 'tag' | 'mood' | 'weather'
  value: string
  label: string | null
  icon: string | null
}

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

interface PaginationData {
  page: number
  limit: number
  total: number
  pages: number
}

function getPageItems(page: number, totalPages: number) {
  if (totalPages <= 7) {
    return Array.from({ length: totalPages }, (_, index) => index + 1)
  }
  if (page <= 4) {
    return [1, 2, 3, 4, 5, 'end-gap', totalPages]
  }
  if (page >= totalPages - 3) {
    return [1, 'start-gap', totalPages - 4, totalPages - 3, totalPages - 2, totalPages - 1, totalPages]
  }
  return [1, 'start-gap', page - 1, page, page + 1, 'end-gap', totalPages]
}

async function fetchDiaryPage(page: number, sortBy: string, tag: string, signal: AbortSignal): Promise<{
  data: Diary[]
  pagination: PaginationData
}> {
  const params = new URLSearchParams({ page: String(page), limit: '10', sortBy, tag })
  const response = await fetch(`/api/diaries?${params}`, { signal })
  if (!response.ok) {
    throw new Error('获取日记列表失败')
  }
  return response.json()
}

export default function DiaryPage() {
  return (
    <Suspense fallback={<div className="py-12 text-center text-sm text-[var(--paper-text-muted)]">加载中...</div>}>
      <DiaryPageContent />
    </Suspense>
  )
}

function DiaryPageContent() {
  const { data: session } = useSession()
  const userId = session?.user.id
  const router = useRouter()
  const searchParams = useSearchParams()

  const urlPage = Number(searchParams.get('page') ?? '1')
  const page = Number.isSafeInteger(urlPage) && urlPage >= 1 ? urlPage : 1
  const urlSort = searchParams.get('sortBy')
  const sortBy = urlSort === 'oldest' || urlSort === 'updated' ? urlSort : 'newest'
  const selectedTag = searchParams.get('tag') ?? ''

  const [diaries, setDiaries] = useState<Diary[]>([])
  const [timelineDiaries, setTimelineDiaries] = useState<Diary[]>([])
  const [timelinePage, setTimelinePage] = useState(1)
  const [timelineHasMore, setTimelineHasMore] = useState(false)
  const [isTimelineLoading, setIsTimelineLoading] = useState(false)
  const timelineRequest = useRef<AbortController | null>(null)
  const [pagination, setPagination] = useState<PaginationData>({
    page: 1,
    limit: 10,
    total: 0,
    pages: 0,
  })
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState('')
  const [listRefresh, setListRefresh] = useState(0)
  const [viewMode, setViewMode] = useState<'list' | 'timeline'>('list')

  const [userTags, setUserTags] = useState<Tag[]>([])
  const [userMoods, setUserMoods] = useState<Tag[]>([])
  const [userWeathers, setUserWeathers] = useState<Tag[]>([])
  const [isLoadingTags, setIsLoadingTags] = useState(true)

  useEffect(() => {
    const fetchTags = async () => {
      if (!session) return

      try {
        setIsLoadingTags(true)
        const response = await fetch('/api/tags')

        if (!response.ok) throw new Error('获取标签失败')

        const data = await response.json()
        setUserTags(data.tags.custom)
        setUserMoods(data.moods.custom)
        setUserWeathers(data.weathers.custom)
      } catch (err) {
        console.error('获取标签数据失败:', err)
      } finally {
        setIsLoadingTags(false)
      }
    }

    fetchTags()
  }, [session])

  useEffect(() => {
    if (!userId || viewMode !== 'list') return

    const controller = new AbortController()
    const { signal } = controller
    setIsLoading(true)
    setError('')

    const loadDiaries = async () => {
      try {
        const result = await fetchDiaryPage(page, sortBy, selectedTag, signal)
        if (signal.aborted) return
        setDiaries(result.data)
        setPagination(result.pagination)
      } catch (err) {
        if (signal.aborted) return
        setError(err instanceof Error ? err.message : '获取日记列表失败')
      } finally {
        if (!signal.aborted) setIsLoading(false)
      }
    }

    loadDiaries()
    return () => controller.abort()
  }, [page, sortBy, selectedTag, userId, viewMode, listRefresh])

  const fetchTimelineDiaries = useCallback(async (targetPage: number) => {
    if (timelineRequest.current) return

    const controller = new AbortController()
    const { signal } = controller
    timelineRequest.current = controller
    setIsTimelineLoading(true)
    setError('')

    try {
      const data = await fetchDiaryPage(targetPage, sortBy, selectedTag, signal)
      if (signal.aborted) return
      setTimelineDiaries((prev) => {
        const base = targetPage > 1 ? prev : []
        const merged = [...base, ...data.data]
        const seen = new Set<string>()
        const unique: Diary[] = []
        for (let i = 0; i < merged.length; i++) {
          const item = merged[i]
          if (!seen.has(item.id)) {
            seen.add(item.id)
            unique.push(item)
          }
        }
        return unique
      })
      setTimelinePage(data.pagination.page)
      setTimelineHasMore(data.pagination.page < data.pagination.pages)
    } catch (err) {
      if (signal.aborted) return
      setError(err instanceof Error ? err.message : '获取日记列表失败')
    } finally {
      if (timelineRequest.current === controller) {
        timelineRequest.current = null
        setIsTimelineLoading(false)
      }
    }
  }, [sortBy, selectedTag])

  useEffect(() => {
    if (!userId || viewMode !== 'timeline') return
    setTimelineDiaries([])
    setTimelinePage(1)
    setTimelineHasMore(false)
    fetchTimelineDiaries(1)
    return () => {
      timelineRequest.current?.abort()
      timelineRequest.current = null
    }
  }, [viewMode, userId, fetchTimelineDiaries])

  const handleEdit = (id: string) => {
    router.push(`/diary/edit/${id}`)
  }

  const handleDelete = async (id: string) => {
    if (!window.confirm('确定要删除这篇日记及其全部批注吗？此操作不可恢复。')) return

    try {
      const response = await fetch(`/api/diaries/${id}`, { method: 'DELETE' })
      if (!response.ok) {
        const data = await response.json()
        throw new Error(data.error || '删除失败')
      }
      window.dispatchEvent(new Event('mydiary:changed'))
      setListRefresh((previous) => previous + 1)
    } catch (err) {
      setError(err instanceof Error ? err.message : '删除失败，请重试')
    }
  }

  const handleFilterChange = (key: 'sortBy' | 'tag', value: string) => {
    const url = new URL(window.location.href)
    if (value === (key === 'sortBy' ? 'newest' : '')) {
      url.searchParams.delete(key)
    } else {
      url.searchParams.set(key, value)
    }
    url.searchParams.delete('page')
    window.history.pushState(null, '', url)
  }

  const handlePageChange = (newPage: number) => {
    if (!Number.isInteger(newPage) || newPage < 1 || newPage > pagination.pages || newPage === page) return

    const url = new URL(window.location.href)
    url.searchParams.set('page', String(newPage))
    window.history.pushState(null, '', url)
    window.scrollTo({ top: 0, behavior: 'instant' })
  }

  const getTagDisplay = (value: string, type: 'mood' | 'weather' | 'tag'): { text: string; icon?: string } => {
    if (type === 'mood') {
      const customMood = userMoods.find((m) => m.value === value || m.label === value)
      if (customMood) {
        return { text: customMood.label || customMood.value, icon: customMood.icon || '😐' }
      }
      return { text: value, icon: '😐' }
    } else if (type === 'weather') {
      const customWeather = userWeathers.find((w) => w.value === value || w.label === value)
      if (customWeather) {
        return { text: customWeather.label || customWeather.value, icon: customWeather.icon || '🌤️' }
      }
      return { text: value, icon: '🌤️' }
    } else {
      return { text: value }
    }
  }

  if (!session) {
    return (
      <div className="max-w-3xl mx-auto py-12 text-center text-sm text-[var(--paper-text-muted)]">
        请登录后查看此页面
      </div>
    )
  }

  return (
    <div className="max-w-[760px] mx-auto space-y-6">
      {/* 素笺头部 + 无框简洁单行筛选（沿用老版 排序 + 标签 下拉） */}
      <div className="space-y-4 pb-5 border-b border-[var(--paper-border)]">
        <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold paper-heading text-[var(--paper-text)]">
              我的日记
            </h1>
            <p className="text-xs paper-num text-[var(--paper-text-muted)] mt-1">
              共 {pagination.total} 篇日记
              {viewMode === 'list' && pagination.pages > 1
                ? ` · 第 ${pagination.page} / ${pagination.pages} 页`
                : ''}
            </p>
          </div>

          <div className="flex items-center gap-5">
            {/* 极简文字切换：列表 / 时间线 */}
            <div className="flex items-center gap-4 text-sm">
              <button
                type="button"
                onClick={() => setViewMode('list')}
                className={`pb-0.5 transition-colors cursor-pointer ${
                  viewMode === 'list'
                    ? 'text-[var(--paper-text)] font-medium border-b-2 border-[var(--paper-accent)]'
                    : 'text-[var(--paper-text-muted)] hover:text-[var(--paper-text)]'
                }`}
              >
                列表
              </button>
              <button
                type="button"
                onClick={() => setViewMode('timeline')}
                className={`pb-0.5 transition-colors cursor-pointer ${
                  viewMode === 'timeline'
                    ? 'text-[var(--paper-text)] font-medium border-b-2 border-[var(--paper-accent)]'
                    : 'text-[var(--paper-text-muted)] hover:text-[var(--paper-text)]'
                }`}
              >
                时间线
              </button>
            </div>

            <Link
              href="/diary/new"
              className="paper-btn-primary inline-flex items-center gap-1.5 px-4 py-2 text-xs sm:text-sm"
            >
              <PenIcon className="w-3.5 h-3.5" />
              <span>写日记</span>
            </Link>
          </div>
        </div>

        {/* 简洁单行筛选（无多余外框，仅细下划线） */}
        <div className="flex flex-wrap items-center gap-6 text-sm text-[var(--paper-text-secondary)]">
          <div className="flex items-center gap-1.5">
            <label htmlFor="diary-sort" className="text-xs text-[var(--paper-text-muted)]">
              排序：
            </label>
            <div className="relative">
              <select
                id="diary-sort"
                value={sortBy}
                onChange={(e) => handleFilterChange('sortBy', e.target.value)}
                className="paper-underline-input appearance-none pr-6 py-1 text-sm cursor-pointer bg-[var(--paper-bg)]"
              >
                <option value="newest">最新创建</option>
                <option value="oldest">最早创建</option>
                <option value="updated">最近更新</option>
              </select>
              <ChevronDownIcon className="w-3.5 h-3.5 text-[var(--paper-text-muted)] pointer-events-none absolute right-0.5 top-1/2 -translate-y-1/2" />
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <label htmlFor="diary-tag-filter" className="text-xs text-[var(--paper-text-muted)]">
              标签：
            </label>
            <div className="relative">
              <select
                id="diary-tag-filter"
                value={selectedTag}
                onChange={(e) => handleFilterChange('tag', e.target.value)}
                className="paper-underline-input appearance-none pr-6 py-1 text-sm cursor-pointer bg-[var(--paper-bg)]"
              >
                <option value="">全部标签</option>
                {isLoadingTags ? (
                  <option disabled>加载中...</option>
                ) : (
                  userTags.map((tag) => (
                    <option key={tag.id} value={tag.value}>
                      {tag.value}
                    </option>
                  ))
                )}
              </select>
              <ChevronDownIcon className="w-3.5 h-3.5 text-[var(--paper-text-muted)] pointer-events-none absolute right-0.5 top-1/2 -translate-y-1/2" />
            </div>
          </div>
        </div>
      </div>

      {/* 日记列表或时间线 */}
      {error ? (
        <div className="paper-alert-error p-4 text-sm">{error}</div>
      ) : viewMode === 'timeline' ? (
        <TimelineContainer
          diaries={timelineDiaries}
          getTagDisplay={getTagDisplay}
          showPreview={false}
          isLoading={isTimelineLoading}
          hasMore={timelineHasMore}
          onLoadMore={() => fetchTimelineDiaries(timelinePage + 1)}
        />
      ) : isLoading ? (
        <div className="flex justify-center py-14">
          <p className="text-sm text-[var(--paper-text-muted)]">加载中...</p>
        </div>
      ) : diaries.length === 0 ? (
        <div className="text-center py-14 space-y-4">
          <p className="text-sm text-[var(--paper-text-muted)]">还没有符合条件的日记</p>
          <button
            type="button"
            onClick={() => router.push('/diary/new')}
            className="paper-btn-primary px-5 py-2 text-sm cursor-pointer"
          >
            写第一篇日记
          </button>
        </div>
      ) : (
        <div>
          <div className="divide-y divide-[var(--paper-border)]">
            {diaries.map((diary) => (
              <DiaryCard
                key={diary.id}
                diary={diary}
                onEdit={() => handleEdit(diary.id)}
                onDelete={() => handleDelete(diary.id)}
                formatRelativeTime={formatRelativeTime}
                formatDateTime={formatDateTime}
                getTagDisplay={getTagDisplay}
              />
            ))}
          </div>

          {pagination.pages > 1 && (
            <nav
              aria-label="日记列表分页"
              className="flex flex-wrap items-center justify-center gap-1.5 pt-8 mt-4 border-t border-[var(--paper-border)] text-sm"
            >
              <button
                type="button"
                aria-label="上一页"
                onClick={() => handlePageChange(pagination.page - 1)}
                disabled={pagination.page === 1}
                className="px-2.5 h-8 rounded-full text-[var(--paper-text-secondary)] hover:bg-[var(--paper-surface-hover)] hover:text-[var(--paper-text)] disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
              >
                <span aria-hidden="true" className="sm:hidden">‹</span>
                <span className="hidden sm:inline">上一页</span>
              </button>

              {getPageItems(pagination.page, pagination.pages).map((item) =>
                typeof item === 'number' ? (
                  <button
                    key={item}
                    type="button"
                    aria-label={`第 ${item} 页`}
                    aria-current={item === pagination.page ? 'page' : undefined}
                    onClick={() => handlePageChange(item)}
                    className={`min-w-8 h-8 px-1.5 rounded-full paper-num inline-flex items-center justify-center transition-colors cursor-pointer ${
                      item === pagination.page
                        ? 'border border-[var(--paper-accent)] text-[var(--paper-accent)] font-semibold'
                        : 'text-[var(--paper-text-secondary)] hover:bg-[var(--paper-surface-hover)] hover:text-[var(--paper-text)]'
                    }`}
                  >
                    {item}
                  </button>
                ) : (
                  <span key={item} aria-hidden="true" className="px-1 text-[var(--paper-text-muted)]">
                    …
                  </span>
                )
              )}

              <button
                type="button"
                aria-label="下一页"
                onClick={() => handlePageChange(pagination.page + 1)}
                disabled={pagination.page === pagination.pages}
                className="px-2.5 h-8 rounded-full text-[var(--paper-text-secondary)] hover:bg-[var(--paper-surface-hover)] hover:text-[var(--paper-text)] disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
              >
                <span aria-hidden="true" className="sm:hidden">›</span>
                <span className="hidden sm:inline">下一页</span>
              </button>

              <form
                className="flex items-center gap-1.5 sm:ml-2 pl-2 border-l border-[var(--paper-border)]"
                onSubmit={(event) => {
                  event.preventDefault()
                  const formData = new FormData(event.currentTarget)
                  handlePageChange(Number(formData.get('page')))
                }}
              >
                <input
                  type="number"
                  name="page"
                  inputMode="numeric"
                  aria-label="跳转页码"
                  placeholder="页码"
                  min={1}
                  max={pagination.pages}
                  step={1}
                  required
                  className="paper-underline-input w-12 h-8 text-center text-sm paper-num"
                />
                <button
                  type="submit"
                  className="px-2.5 h-8 rounded-full text-xs text-[var(--paper-text-secondary)] hover:bg-[var(--paper-surface-hover)] hover:text-[var(--paper-text)] transition-colors whitespace-nowrap cursor-pointer"
                >
                  跳转
                </button>
              </form>
            </nav>
          )}
        </div>
      )}
    </div>
  )
}
