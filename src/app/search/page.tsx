'use client'

import { useState, useEffect, useRef } from 'react'
import { useRouter } from 'next/navigation'
import Loading, { ListSkeleton } from '@/components/ui/Loading'
import { ChevronDownIcon, CloseIcon, SearchIcon } from '@/components/ui/Icons'

interface SearchResult {
  id: string
  title: string
  content: string
  tags: string[]
  mood: string | string[] | null
  weather: string | string[] | null
  createdAt: string
  updatedAt: string
}

interface UserTag {
  id: string
  type: string
  value: string
  label: string | null
  icon: string | null
}

interface TagsData {
  tags: {
    default: UserTag[]
    custom: UserTag[]
  }
  moods: {
    default: UserTag[]
    custom: UserTag[]
  }
  weathers: {
    default: UserTag[]
    custom: UserTag[]
  }
}

interface SearchResponse {
  data: SearchResult[]
  pagination: {
    page: number
    limit: number
    total: number
    pages: number
  }
  searchInfo: {
    query: string
    tags: string[]
    mood: string | null
    weather: string | null
    dateFrom: string | null
    dateTo: string | null
    sortBy: string
    sortOrder: string
  }
}

function highlight(text: string, query: string) {
  if (!query.trim()) return text
  const literal = query.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  return text.split(new RegExp('(' + literal + ')', 'gi')).map((part, index) =>
    index % 2 ? <mark key={index}>{part}</mark> : part
  )
}

function parseFieldList(value: string | string[] | null): string[] {
  if (!value) return []
  if (Array.isArray(value)) return value
  try {
    const parsed = JSON.parse(value)
    return Array.isArray(parsed) ? parsed : [String(parsed)]
  } catch {
    return [value]
  }
}

function getDateRange(dateRange: string) {
  const now = new Date()
  switch (dateRange) {
    case 'all':
      return { from: null, to: null }
    case 'today':
      return {
        from: new Date(now.setHours(0, 0, 0, 0)).toISOString(),
        to: new Date(now.setHours(23, 59, 59, 999)).toISOString(),
      }
    case 'week': {
      const weekAgo = new Date(now)
      weekAgo.setDate(weekAgo.getDate() - 7)
      return { from: weekAgo.toISOString(), to: now.toISOString() }
    }
    case 'month': {
      const monthAgo = new Date(now)
      monthAgo.setMonth(monthAgo.getMonth() - 1)
      return { from: monthAgo.toISOString(), to: now.toISOString() }
    }
    case 'year': {
      const yearAgo = new Date(now)
      yearAgo.setFullYear(yearAgo.getFullYear() - 1)
      return { from: yearAgo.toISOString(), to: now.toISOString() }
    }
    default:
      return undefined
  }
}

export default function SearchPage() {
  const [searchQuery, setSearchQuery] = useState('')
  const [selectedTags, setSelectedTags] = useState<string[]>([])
  const [page, setPage] = useState(1)
  const [submission, setSubmission] = useState(0)
  const immediate = useRef(false)
  const resultsRef = useRef<HTMLDivElement>(null)
  const [dateRange, setDateRange] = useState('')
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState('')
  const [searchResults, setSearchResults] = useState<SearchResult[]>([])
  const [totalResults, setTotalResults] = useState(0)
  const [tagsData, setTagsData] = useState<TagsData | null>(null)
  const [tagsLoading, setTagsLoading] = useState(true)
  const router = useRouter()

  useEffect(() => {
    const fetchTags = async () => {
      try {
        setTagsLoading(true)
        const response = await fetch('/api/tags')
        if (response.ok) {
          const data = await response.json()
          setTagsData(data)
        } else {
          console.error('获取标签失败')
        }
      } catch (err) {
        console.error('获取标签失败:', err)
      } finally {
        setTagsLoading(false)
      }
    }

    fetchTags()
  }, [])

  const getTagDisplay = (value: string, type: 'mood' | 'weather') => {
    const list = type === 'mood' ? tagsData?.moods.custom : tagsData?.weathers.custom
    const found = list?.find((item) => item.value === value || item.label === value)
    if (found) {
      return { text: found.label || found.value, icon: found.icon || (type === 'mood' ? '😐' : '🌤️') }
    }
    return { text: value, icon: type === 'mood' ? '😐' : '🌤️' }
  }

  const handleTagToggle = (tag: string) => {
    setPage(1)
    setSelectedTags((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]
    )
  }

  const handleSearch = () => {
    immediate.current = true
    setPage(1)
    setSubmission(n => n + 1)
  }

  const changePage = (target: number) => {
    immediate.current = true
    setPage(target)
    resultsRef.current?.scrollIntoView({ block: 'start' })
  }

  useEffect(() => {
    const manual = immediate.current
    immediate.current = false
    setError('')
    if (!searchQuery.trim() && !selectedTags.length && !dateRange) {
      setSearchResults([])
      setTotalResults(0)
      setIsLoading(false)
      if (manual) setError('请输入搜索内容或选择筛选条件')
      return
    }
    const controller = new AbortController()
    const { signal } = controller
    setIsLoading(true)
    const timer = setTimeout(async () => {
      const dates = getDateRange(dateRange)
      try {
        const response = await fetch('/api/diaries/search', {
          method: 'POST', signal,
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            query: searchQuery.trim(), tags: selectedTags,
            dateFrom: dates?.from, dateTo: dates?.to,
            page, limit: 10, sortBy: 'createdAt', sortOrder: 'desc',
          }),
        })
        if (!response.ok) throw new Error('搜索失败，请重试')
        const data: SearchResponse = await response.json()
        if (signal.aborted) return
        setSearchResults(data.data)
        setTotalResults(data.pagination.total)
      } catch (err) {
        if (signal.aborted) return
        setError(err instanceof Error ? err.message : '搜索失败，请重试')
        setSearchResults([])
        setTotalResults(0)
      } finally {
        if (!signal.aborted) setIsLoading(false)
      }
    }, manual ? 0 : 350)
    return () => {
      clearTimeout(timer)
      controller.abort()
    }
  }, [searchQuery, selectedTags, dateRange, page, submission])

  const pages = Math.ceil(totalResults / 10)

  return (
    <div className="max-w-[760px] mx-auto space-y-8 animate-fade-in">
      {/* Header */}
      <div className="pb-5 border-b border-[var(--paper-border)]">
        <h1 className="text-2xl sm:text-3xl font-bold paper-heading text-[var(--paper-text)]">
          搜索日记
        </h1>
        <p className="text-sm text-[var(--paper-text-secondary)] mt-1">
          在时光的长河中找到你想要的回忆
        </p>
      </div>

      {/* 无框素笺搜索区 */}
      <div className="space-y-6 pb-6 border-b border-[var(--paper-border)]">
        <div className="flex items-center gap-3">
          <div className="relative flex-1">
            <label htmlFor="search" className="sr-only">
              搜索内容
            </label>
            <input
              type="text"
              id="search"
              value={searchQuery}
              onChange={(e) => { setPage(1); setSearchQuery(e.target.value) }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.nativeEvent.isComposing) handleSearch()
              }}
              placeholder="搜索日记标题或正文内容..."
              className="paper-underline-input w-full pl-8 pr-8 py-2.5 text-sm sm:text-base"
            />
            <div className="absolute inset-y-0 left-0 flex items-center pointer-events-none text-[var(--paper-text-muted)]">
              <SearchIcon className="w-4 h-4" />
            </div>
            {searchQuery && (
              <button
                type="button"
                aria-label="清空搜索关键词"
                onClick={() => { setPage(1); setSearchQuery('') }}
                className="absolute inset-y-0 right-0 flex items-center text-[var(--paper-text-muted)] hover:text-[var(--paper-text)] transition-colors cursor-pointer"
              >
                <CloseIcon className="w-4 h-4" />
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={handleSearch}
            className="paper-btn-primary px-5 py-2 text-xs sm:text-sm cursor-pointer shrink-0"
          >
            {isLoading ? '搜索中...' : '搜索'}
          </button>
        </div>

        {/* 筛选：标签 + 时间范围 */}
        <div className="grid grid-cols-1 md:grid-cols-[1fr_200px] gap-6 items-start">
          <div>
            <span className="block text-xs text-[var(--paper-text-muted)] mb-2.5">
              标签筛选
            </span>
            {tagsLoading ? (
              <div className="text-xs text-[var(--paper-text-muted)]">加载标签中...</div>
            ) : (
              <div className="flex flex-wrap gap-1.5">
                {tagsData &&
                  [...tagsData.tags.custom].map((tag) => (
                    <button
                      key={tag.id}
                      type="button"
                      onClick={() => handleTagToggle(tag.value)}
                      className={`px-3 py-1 text-xs cursor-pointer ${
                        selectedTags.includes(tag.value)
                          ? 'paper-pill-active font-medium'
                          : 'paper-pill'
                      }`}
                    >
                      #{tag.label || tag.value}
                    </button>
                  ))}
                {(!tagsData || tagsData.tags.custom.length === 0) && (
                  <p className="text-xs text-[var(--paper-text-muted)]">
                    暂无可用标签，请先在标签管理中添加标签
                  </p>
                )}
              </div>
            )}
          </div>

          <div>
            <label
              htmlFor="dateRange"
              className="block text-xs text-[var(--paper-text-muted)] mb-2"
            >
              时间范围
            </label>
            <div className="relative">
              <select
                id="dateRange"
                value={dateRange}
                onChange={(e) => { setPage(1); setDateRange(e.target.value) }}
                className="paper-underline-input appearance-none w-full pr-6 py-1.5 text-sm cursor-pointer bg-[var(--paper-bg)]"
              >
                <option value="">请选择时间</option>
                <option value="all">全部时间</option>
                <option value="today">今天</option>
                <option value="week">最近一周</option>
                <option value="month">最近一月</option>
                <option value="year">最近一年</option>
              </select>
              <ChevronDownIcon className="w-3.5 h-3.5 text-[var(--paper-text-muted)] pointer-events-none absolute right-0.5 top-1/2 -translate-y-1/2" />
            </div>
          </div>
        </div>

        {error && (
          <div role="alert" className="paper-alert-error px-4 py-3 text-sm">
            {error}
          </div>
        )}
      </div>

      {/* 搜索结果 */}
      <div ref={resultsRef} className="scroll-mt-20 space-y-2">
        <div className="pb-3 flex items-baseline justify-between border-b border-[var(--paper-border)]">
          <h2 className="text-base font-bold paper-heading text-[var(--paper-text)]">
            搜索结果
          </h2>
          <p className="text-xs paper-num text-[var(--paper-text-muted)]">
            找到 {totalResults} 条相关日记
          </p>
        </div>

        <div className="min-h-[260px]">
          {isLoading ? (
            <div className="py-6 space-y-5">
              <Loading text="正在搜索中..." size="md" />
              <ListSkeleton count={3} />
            </div>
          ) : searchResults.length > 0 ? (
            <div>
              <div className="divide-y divide-[var(--paper-border)]">
                {searchResults.map((result) => {
                  const moods = parseFieldList(result.mood)
                  const weathers = parseFieldList(result.weather)
                  return (
                    <article
                      key={result.id}
                      onClick={() => router.push(`/diary/${result.id}`)}
                      className="py-5 hover:bg-[var(--paper-surface-hover)] -mx-4 px-4 rounded-xl transition-colors cursor-pointer group space-y-2"
                    >
                      <div className="flex items-baseline justify-between gap-4">
                        <h3 className="text-lg font-bold paper-heading text-[var(--paper-text)] group-hover:text-[var(--paper-accent)] transition-colors line-clamp-2 leading-snug">
                          {highlight(result.title, searchQuery)}
                        </h3>
                        <span className="text-xs paper-num text-[var(--paper-text-muted)] shrink-0">
                          {new Date(result.createdAt).toLocaleString('zh-CN', {
                            month: 'short',
                            day: 'numeric',
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </span>
                      </div>

                      {(moods.length > 0 || weathers.length > 0) && (
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
                          {moods.map((m) => {
                            const display = getTagDisplay(m, 'mood')
                            return (
                              <span key={`m-${m}`} className="inline-flex items-center gap-1 text-[var(--paper-text-secondary)]">
                                <span>{display.icon}</span>
                                <span>{display.text}</span>
                              </span>
                            )
                          })}
                          {weathers.map((w) => {
                            const display = getTagDisplay(w, 'weather')
                            return (
                              <span key={`w-${w}`} className="inline-flex items-center gap-1 text-[var(--paper-text-muted)]">
                                <span>{display.icon}</span>
                                <span>{display.text}</span>
                              </span>
                            )
                          })}
                        </div>
                      )}

                      <p className="text-sm text-[var(--paper-text-secondary)] line-clamp-3 leading-[1.85]">
                        {highlight(result.content.slice(0, 200), searchQuery)}
                        {result.content.length > 200 ? '…' : ''}
                      </p>

                      <div className="flex items-center justify-between pt-1 text-xs">
                        <div className="flex flex-wrap gap-1.5">
                          {result.tags.slice(0, 3).map((tag) => (
                            <span key={tag} className="paper-pill px-2.5 py-0.5">
                              #{tag}
                            </span>
                          ))}
                          {result.tags.length > 3 && (
                            <span className="text-[var(--paper-text-muted)]">
                              +{result.tags.length - 3}
                            </span>
                          )}
                        </div>

                        <span className="paper-num text-[var(--paper-text-muted)]">
                          约 {result.content.length} 字
                        </span>
                      </div>
                    </article>
                  )
                })}
              </div>

              {pages > 1 && (
                <nav aria-label="搜索结果分页" className="flex items-center justify-center gap-4 pt-6 mt-4 border-t border-[var(--paper-border)] text-sm">
                  <button
                    type="button"
                    className="paper-btn-secondary px-4 py-1.5 text-xs cursor-pointer"
                    disabled={page <= 1}
                    onClick={() => changePage(page - 1)}
                  >
                    上一页
                  </button>
                  <span className="paper-num text-xs text-[var(--paper-text-secondary)]">
                    {page} / {pages}
                  </span>
                  <button
                    type="button"
                    className="paper-btn-secondary px-4 py-1.5 text-xs cursor-pointer"
                    disabled={page >= pages}
                    onClick={() => changePage(page + 1)}
                  >
                    下一页
                  </button>
                </nav>
              )}
            </div>
          ) : (
            <div className="text-center py-14 space-y-2">
              <SearchIcon className="w-7 h-7 mx-auto text-[var(--paper-text-muted)] opacity-70" />
              <h3 className="text-base font-bold paper-heading text-[var(--paper-text)]">
                {searchQuery || selectedTags.length > 0 || dateRange
                  ? '未找到相关日记'
                  : '开始搜索你的日记'}
              </h3>
              <p className="text-sm text-[var(--paper-text-muted)]">
                {searchQuery || selectedTags.length > 0 || dateRange
                  ? '试试更换关键词或筛选条件'
                  : '输入关键词或选择标签来查找相关的日记内容'}
              </p>
            </div>
          )}
        </div>
      </div>

      {/* 极简搜索提示 */}
      <div className="pt-5 border-t border-[var(--paper-border)] space-y-1.5 text-xs text-[var(--paper-text-muted)]">
        <h3 className="font-medium text-[var(--paper-text-secondary)]">搜索小贴士</h3>
        <ul className="space-y-1 list-disc list-inside">
          <li>支持搜索加密后的日记标题和正文内容</li>
          <li>可以组合多个标签进行精确筛选</li>
          <li>使用时间范围快速定位特定时期的日记</li>
          <li>搜索结果会高亮显示匹配的关键词</li>
        </ul>
      </div>
    </div>
  )
}
