'use client'

import { Suspense, useState, useEffect, useRef, useCallback } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { useSession } from 'next-auth/react'
import Link from 'next/link'
import DiaryCard from '@/components/diary/DiaryCard'
import TimelineContainer from '@/components/timeline/TimelineContainer'
import { formatDateTime, formatRelativeTime } from '@/lib/utils'

// 标签类型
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

const paginationButtonClass = 'inline-flex min-h-10 min-w-7 items-center justify-center rounded-md border px-1.5 text-sm sm:min-w-9 sm:px-3'
const paginationInactiveClass = 'border-gray-300 text-gray-700 hover:bg-gray-50 dark:border-gray-600 dark:text-gray-300 dark:hover:bg-gray-700'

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
  return <Suspense fallback={null}><DiaryContent /></Suspense>
}

function DiaryContent() {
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
  // 时间主线视图独立数据与分页
  const [timelineDiaries, setTimelineDiaries] = useState<Diary[]>([])
  const [timelinePage, setTimelinePage] = useState(1)
  const [timelineHasMore, setTimelineHasMore] = useState(false)
  const [isTimelineLoading, setIsTimelineLoading] = useState(false)
  const timelineRequest = useRef<AbortController | null>(null)
  const [pagination, setPagination] = useState<PaginationData>({
    page: 1,
    limit: 10,
    total: 0,
    pages: 0
  })
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState('')
  const [listRefresh, setListRefresh] = useState(0)
  const [viewMode, setViewMode] = useState<'list' | 'timeline'>('list')
  
  // 用户标签
  const [userTags, setUserTags] = useState<Tag[]>([])
  const [userMoods, setUserMoods] = useState<Tag[]>([])
  const [userWeathers, setUserWeathers] = useState<Tag[]>([])
  const [isLoadingTags, setIsLoadingTags] = useState(true)

  // 加载用户标签
  useEffect(() => {
    const fetchTags = async () => {
      if (!session) return
      
      try {
        setIsLoadingTags(true)
        const response = await fetch('/api/tags')
        
        if (!response.ok) {
          throw new Error('获取标签失败')
        }

        const data = await response.json()
        
        // 获取所有类型的标签数据
        setUserTags(data.tags.custom)
        setUserMoods(data.moods.custom)
        setUserWeathers(data.weathers.custom)
      } catch (error) {
        console.error('获取标签数据失败:', error)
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

  const fetchTimelineDiaries = useCallback(async (page: number) => {
    if (timelineRequest.current) return

    const controller = new AbortController()
    const { signal } = controller
    timelineRequest.current = controller
    setIsTimelineLoading(true)
    setError('')

    try {
      const data = await fetchDiaryPage(page, sortBy, selectedTag, signal)
      if (signal.aborted) return
      setTimelineDiaries(prev => {
        const base = page > 1 ? prev : []
        const merged = [...base, ...data.data]
        // 去重：按 id 保持最新顺序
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

  // 当切换到时间主线或筛选条件变化时，重置并加载第一页
  useEffect(() => {
    if (!userId || viewMode !== 'timeline') return
    // 重置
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
    if (!window.confirm('确定要删除这篇日记吗？此操作不可恢复。')) return

    try {
      const response = await fetch(`/api/diaries/${id}`, {
        method: 'DELETE',
      })

      if (!response.ok) {
        const data = await response.json()
        throw new Error(data.error || '删除失败')
      }

      // 删除成功，刷新列表
      setListRefresh(previous => previous + 1)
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
  // 格式化日期显示
  // const formatRelativeTime = (dateStr: string) => {
  //   const date = new Date(dateStr)
  //   const now = new Date()
  //   const diffMs = now.getTime() - date.getTime()
  //   const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24))
    
  //   if (diffDays === 0) {
  //     return '今天 ' + date.toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' })
  //   } else if (diffDays === 1) {
  //     return '昨天 ' + date.toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' })
  //   } else if (diffDays < 7) {
  //     return `${diffDays}天前`
  //   } else {
  //     return date.toLocaleDateString('zh-CN', { 
  //       year: 'numeric', 
  //       month: 'long', 
  //       day: 'numeric' 
  //     })
  //   }
  // }
  
  // // 新增：格式化完整日期时间
  // const formatDateTime = (dateStr: string) => {
  //   const date = new Date(dateStr)
  //   return date.toLocaleString('zh-CN', { 
  //     year: 'numeric', 
  //     month: 'long', 
  //     day: 'numeric',
  //     hour: '2-digit',
  //     minute: '2-digit',
  //     second: '2-digit' 
  //   })
  // }

  // 获取标签、心情和天气的显示文本
  const getTagDisplay = (value: string, type: 'mood' | 'weather' | 'tag'): { text: string, icon?: string } => {
    if (type === 'mood') {
      // 查找自定义心情
      const customMood = userMoods.find(m => m.value === value || m.label === value)
      if (customMood) {
        return { 
          text: customMood.label || customMood.value,
          icon: customMood.icon || '😐' 
        }
      }
      // 未找到则直接返回值
      return { text: value, icon: '😐' }
    } else if (type === 'weather') {
      // 查找自定义天气
      const customWeather = userWeathers.find(w => w.value === value || w.label === value)
      if (customWeather) {
        return { 
          text: customWeather.label || customWeather.value,
          icon: customWeather.icon || '🌤️' 
        }
      }
      // 未找到则直接返回值
      return { text: value, icon: '🌤️' }
    } else {
      // 标签类型，直接返回值
      return { text: value }
    }
  }
  
  if (!session) {
    return (
      <div className="min-h-screen bg-warm-gray dark:bg-gray-900 py-8 px-4">
        <div className="max-w-3xl mx-auto">
          <div className="text-center py-10">
            <p className="text-gray-600 dark:text-gray-400">请登录后查看此页面</p>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-warm-gray dark:bg-gray-900 py-8 px-4">
      <div className="max-w-3xl mx-auto">
        <h1 className="text-2xl font-bold text-gray-900 dark:text-white mb-6">我的日记</h1>
        
        {/* 操作栏 */}
        <div className="mb-6 flex flex-col sm:flex-row sm:items-center sm:justify-between">
          <div className="flex-1">
            <p className="text-gray-600 dark:text-gray-400 text-sm">
              共 {pagination.total} 篇日记
            </p>
          </div>
          <div className="mt-4 sm:mt-0 flex items-center space-x-3">
            {/* 视图切换按钮 */}
            <div className="flex items-center bg-gray-100 dark:bg-gray-700 rounded-lg p-1">
              <button
                onClick={() => setViewMode('list')}
                className={`px-3 py-1.5 text-sm font-medium rounded-md transition-colors ${
                  viewMode === 'list'
                    ? 'bg-white dark:bg-gray-600 text-gray-900 dark:text-white shadow-sm'
                    : 'text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white'
                }`}
              >
                📋 列表
              </button>
              <button
                onClick={() => setViewMode('timeline')}
                className={`px-3 py-1.5 text-sm font-medium rounded-md transition-colors ${
                  viewMode === 'timeline'
                    ? 'bg-white dark:bg-gray-600 text-gray-900 dark:text-white shadow-sm'
                    : 'text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white'
                }`}
              >
                📅 时间线
              </button>
            </div>

            <Link
              href="/diary/new"
              className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg font-medium transition-colors cursor-pointer"
            >
              写新日记
            </Link>
          </div>
        </div>

        {/* 筛选器 */}
        <div className="bg-warm-gray dark:bg-gray-800 rounded-lg p-4 shadow-sm border border-gray-200 dark:border-gray-700 mb-6">
          <div className="flex flex-wrap gap-4 items-center">
            <div className="flex items-center space-x-2">
              <label className="text-sm font-medium text-gray-700 dark:text-gray-300">
                排序：
              </label>
              <select 
                value={sortBy}
                onChange={(e) => handleFilterChange('sortBy', e.target.value)}
                className="border border-gray-300 dark:border-gray-600 rounded-md px-3 py-1 text-sm bg-warm-gray dark:bg-gray-700 text-gray-900 dark:text-white"
              >
                <option value="newest">最新创建</option>
                <option value="oldest">最早创建</option>
                <option value="updated">最近更新</option>
              </select>
            </div>
            <div className="flex items-center space-x-2">
              <label className="text-sm font-medium text-gray-700 dark:text-gray-300">
                标签：
              </label>
              <select 
                value={selectedTag}
                onChange={(e) => handleFilterChange('tag', e.target.value)}
                className="border border-gray-300 dark:border-gray-600 rounded-md px-3 py-1 text-sm bg-warm-gray dark:bg-gray-700 text-gray-900 dark:text-white"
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
            </div>
          </div>
        </div>

        {/* 日记列表 */}
        {error ? (
          <div className="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 p-4 rounded-md">
            <p className="text-red-600 dark:text-red-400">{error}</p>
          </div>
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
          <div className="flex justify-center py-10">
            <p className="text-gray-500 dark:text-gray-400">加载中...</p>
          </div>
        ) : diaries.length === 0 ? (
          <div className="bg-warm-gray dark:bg-gray-800 rounded-lg shadow-sm border border-gray-200 dark:border-gray-700">
            <div className="text-center py-8">
              <span className="text-4xl mb-4 block">📝</span>
              <p className="text-gray-500 dark:text-gray-400 mb-4">还没有日记</p>
              <button 
                onClick={() => router.push('/diary/new')}
                className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg font-medium transition-colors cursor-pointer"
              >
                写第一篇日记
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-6">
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

            {pagination.pages > 1 && (
              <nav aria-label="日记列表分页" className="flex flex-wrap items-center justify-center gap-1 sm:gap-2">
                <button
                  type="button"
                  aria-label="上一页"
                  onClick={() => handlePageChange(pagination.page - 1)}
                  disabled={pagination.page === 1}
                  className={`${paginationButtonClass} ${paginationInactiveClass} disabled:cursor-not-allowed disabled:opacity-50`}
                >
                  <span aria-hidden="true" className="sm:hidden">‹</span>
                  <span className="hidden sm:inline">上一页</span>
                </button>
                {getPageItems(pagination.page, pagination.pages).map((item) => (
                  typeof item === 'number' ? (
                    <button
                      key={item}
                      type="button"
                      aria-label={`第 ${item} 页`}
                      aria-current={item === pagination.page ? 'page' : undefined}
                      onClick={() => handlePageChange(item)}
                      className={`${paginationButtonClass} tabular-nums ${item === pagination.page
                        ? 'border-blue-600 bg-blue-600 text-white'
                        : paginationInactiveClass}`}
                    >
                      {item}
                    </button>
                  ) : (
                    <span key={item} aria-hidden="true" className="text-sm text-gray-500 dark:text-gray-400">…</span>
                  )
                ))}
                <button
                  type="button"
                  aria-label="下一页"
                  onClick={() => handlePageChange(pagination.page + 1)}
                  disabled={pagination.page === pagination.pages}
                  className={`${paginationButtonClass} ${paginationInactiveClass} disabled:cursor-not-allowed disabled:opacity-50`}
                >
                  <span aria-hidden="true" className="sm:hidden">›</span>
                  <span className="hidden sm:inline">下一页</span>
                </button>
                <form
                  className="flex items-center gap-1 sm:ml-1"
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
                    className="h-10 w-18 rounded-md border border-gray-300 bg-transparent px-2 text-sm tabular-nums text-gray-900 placeholder:text-gray-500 dark:border-gray-600 dark:text-white dark:placeholder:text-gray-400"
                  />
                  <button
                    type="submit"
                    className={`${paginationButtonClass} ${paginationInactiveClass} whitespace-nowrap`}
                  >
                    跳转
                  </button>
                </form>
              </nav>
            )}
          </div>
        )}
      </div>
    </div>
  )
} 
