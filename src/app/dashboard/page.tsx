'use client'

import { useRouter } from 'next/navigation'
import { useEffect, useState } from 'react'
import { useSession } from 'next-auth/react'
import { formatDate } from '@/lib/utils'
import { getCurrentTimezone } from '@/lib/timezone-client'
import {
  BookIcon,
  ChevronRightIcon,
  FileTextIcon,
  FlameIcon,
  PenIcon,
  SearchIcon,
  TagIcon,
  TimelineIcon,
} from '@/components/ui/Icons'

interface DiaryStats {
  total: number
  streak: number
  totalWords: number
  currentMonthWords: number
  currentMonthCount: number
  mood: Array<{ mood: string; count: number }>
  weather: Array<{ weather: string; count: number }>
  monthly: Array<{ month: string; count: number }>
  tags: Array<{ tag: string; count: number }>
  averagePerMonth: number
}

interface Diary {
  id: string
  title: string
  content: string
  tags: string[]
  mood?: string[] | string | null
  weather?: string[] | string | null
  createdAt: string
  updatedAt: string
}

interface UserTag {
  id: string
  type: 'tag' | 'mood' | 'weather'
  value: string
  label: string | null
  icon: string | null
}

interface DiariesResponse {
  data: Diary[]
  pagination: {
    page: number
    limit: number
    total: number
    pages: number
  }
}

export default function DashboardPage() {
  const router = useRouter()
  const { data: session } = useSession()
  const [stats, setStats] = useState<DiaryStats | null>(null)
  const [recentDiaries, setRecentDiaries] = useState<Diary[]>([])
  const [userMoods, setUserMoods] = useState<UserTag[]>([])
  const [userWeathers, setUserWeathers] = useState<UserTag[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const fetchStats = async () => {
    try {
      const userTimezone = getCurrentTimezone()
      const response = await fetch(`/api/diaries/stats?timezone=${encodeURIComponent(userTimezone)}`)
      if (!response.ok) {
        throw new Error('Failed to fetch stats')
      }
      const data = await response.json()
      setStats(data)
    } catch (err) {
      console.error('Error fetching stats:', err)
      setError('获取统计数据失败')
    }
  }

  const fetchRecentDiaries = async () => {
    try {
      const response = await fetch('/api/diaries?limit=3&page=1')
      if (!response.ok) {
        throw new Error('Failed to fetch recent diaries')
      }
      const data: DiariesResponse = await response.json()
      setRecentDiaries(data.data)
    } catch (err) {
      console.error('Error fetching recent diaries:', err)
      setError('获取最近日记失败')
    }
  }

  const fetchTags = async () => {
    try {
      const response = await fetch('/api/tags')
      if (!response.ok) return
      const data = await response.json()
      setUserMoods(data.moods?.custom || [])
      setUserWeathers(data.weathers?.custom || [])
    } catch (err) {
      console.error('Error fetching tags:', err)
    }
  }

  useEffect(() => {
    if (session) {
      Promise.all([fetchStats(), fetchRecentDiaries(), fetchTags()])
        .finally(() => setLoading(false))
    }
  }, [session])

  const getTotalWords = () => stats?.totalWords || 0

  const formatWords = (words: number) => {
    if (words >= 10000) {
      return `${(words / 10000).toFixed(1)}万`
    } else if (words >= 1000) {
      return `${(words / 1000).toFixed(1)}k`
    }
    return words.toString()
  }

  const getCurrentMonthStats = () => ({
    count: stats?.currentMonthCount || 0,
    words: stats?.currentMonthWords || 0,
  })

  const normalizeList = (value?: string[] | string | null): string[] => {
    if (!value) return []
    if (Array.isArray(value)) return value
    return [value]
  }

  const getTagDisplay = (value: string, type: 'mood' | 'weather') => {
    if (type === 'mood') {
      const found = userMoods.find((m) => m.value === value || m.label === value)
      return { text: found?.label || found?.value || value, icon: found?.icon || '😐' }
    }
    const found = userWeathers.find((w) => w.value === value || w.label === value)
    return { text: found?.label || found?.value || value, icon: found?.icon || '🌤️' }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[50vh]">
        <div className="text-sm text-[var(--paper-text-muted)]">加载中...</div>
      </div>
    )
  }

  if (error) {
    return (
      <div className="flex items-center justify-center min-h-[50vh]">
        <div className="paper-alert-error px-5 py-3 text-sm">{error}</div>
      </div>
    )
  }

  const monthStats = getCurrentMonthStats()
  const progressPercent = Math.min((monthStats.count / 10) * 100, 100)
  const todayLabel = new Date().toLocaleDateString('zh-CN', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    weekday: 'long',
  })

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4 pb-5 border-b border-[var(--paper-border)]">
        <div>
          <p className="text-xs paper-num text-[var(--paper-text-muted)] tracking-wide">
            {todayLabel}
          </p>
          <h1 className="text-2xl sm:text-3xl font-bold paper-heading text-[var(--paper-text)] mt-1">
            仪表板
          </h1>
          <p className="text-sm text-[var(--paper-text-secondary)] mt-1">
            欢迎回来，{session?.user?.name || '朋友'}。这里是你的日记概览
          </p>
        </div>
        <button
          onClick={() => router.push('/diary/new')}
          className="paper-btn-primary inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm cursor-pointer self-start sm:self-auto"
        >
          <PenIcon className="w-4 h-4" />
          <span>写新日记</span>
        </button>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-4">
        <div className="paper-card p-4 sm:p-5">
          <div className="flex items-center justify-between text-xs text-[var(--paper-text-muted)]">
            <span>总日记数</span>
            <BookIcon className="w-4 h-4 text-[var(--paper-accent)]" />
          </div>
          <p className="text-2xl sm:text-3xl font-bold paper-num text-[var(--paper-text)] mt-2">
            {stats?.total || 0}
          </p>
          <p className="text-xs text-[var(--paper-text-muted)] mt-1">累计记录</p>
        </div>

        <div className="paper-card p-4 sm:p-5">
          <div className="flex items-center justify-between text-xs text-[var(--paper-text-muted)]">
            <span>连续天数</span>
            <FlameIcon className="w-4 h-4 text-[var(--paper-accent)]" />
          </div>
          <p className="text-2xl sm:text-3xl font-bold paper-num text-[var(--paper-accent)] mt-2">
            {stats?.streak || 0}
          </p>
          <p className="text-xs text-[var(--paper-text-muted)] mt-1">保持节奏</p>
        </div>

        <div className="paper-card p-4 sm:p-5">
          <div className="flex items-center justify-between text-xs text-[var(--paper-text-muted)]">
            <span>使用标签</span>
            <TagIcon className="w-4 h-4 text-[var(--paper-text-muted)]" />
          </div>
          <p className="text-2xl sm:text-3xl font-bold paper-num text-[var(--paper-text)] mt-2">
            {stats?.tags?.length || 0}
          </p>
          <p className="text-xs text-[var(--paper-text-muted)] mt-1">主题分类</p>
        </div>

        <div className="paper-card p-4 sm:p-5">
          <div className="flex items-center justify-between text-xs text-[var(--paper-text-muted)]">
            <span>总字数</span>
            <FileTextIcon className="w-4 h-4 text-[var(--paper-text-muted)]" />
          </div>
          <p className="text-2xl sm:text-3xl font-bold paper-num text-[var(--paper-text)] mt-2">
            {formatWords(getTotalWords())}
          </p>
          <p className="text-xs text-[var(--paper-text-muted)] mt-1">沉淀文字</p>
        </div>
      </div>

      {/* Recent Diaries */}
      <div className="paper-card overflow-hidden">
        <div className="px-5 py-4 border-b border-[var(--paper-border)] flex items-center justify-between">
          <h2 className="text-base font-bold paper-heading text-[var(--paper-text)]">
            最近的日记
          </h2>
          {recentDiaries.length > 0 && (
            <button
              onClick={() => router.push('/diary')}
              className="inline-flex items-center gap-0.5 text-xs font-medium text-[var(--paper-accent)] hover:underline cursor-pointer"
            >
              <span>查看所有日记</span>
              <ChevronRightIcon className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        <div className="divide-y divide-[var(--paper-border)]">
          {recentDiaries.length > 0 ? (
            recentDiaries.map((diary) => {
              const moods = normalizeList(diary.mood)
              const weathers = normalizeList(diary.weather)
              return (
                <div
                  key={diary.id}
                  onClick={() => router.push(`/diary/${diary.id}`)}
                  className="px-5 py-4 hover:bg-[var(--paper-surface-alt)] transition-colors cursor-pointer group"
                >
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex-1 min-w-0 space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="text-base font-bold paper-heading text-[var(--paper-text)] group-hover:text-[var(--paper-accent)] transition-colors truncate">
                          {diary.title}
                        </h3>
                        <span className="text-xs paper-num text-[var(--paper-text-muted)] shrink-0">
                          {formatDate(diary.createdAt)}
                        </span>
                      </div>
                      <p className="text-sm text-[var(--paper-text-secondary)] line-clamp-2 whitespace-pre-wrap leading-relaxed">
                        {diary.content.substring(0, 120)}
                        {diary.content.length > 120 ? '...' : ''}
                      </p>
                      <div className="flex flex-wrap items-center gap-1.5 pt-1">
                        {moods.map((m) => {
                          const display = getTagDisplay(m, 'mood')
                          return (
                            <span
                              key={`m-${m}`}
                              className="paper-pill-active inline-flex items-center gap-1 px-2 py-0.5 text-xs"
                            >
                              <span>{display.icon}</span>
                              <span>{display.text}</span>
                            </span>
                          )
                        })}
                        {weathers.map((w) => {
                          const display = getTagDisplay(w, 'weather')
                          return (
                            <span
                              key={`w-${w}`}
                              className="paper-pill inline-flex items-center gap-1 px-2 py-0.5 text-xs"
                            >
                              <span>{display.icon}</span>
                              <span>{display.text}</span>
                            </span>
                          )
                        })}
                        {diary.tags.slice(0, 3).map((tag, index) => (
                          <span
                            key={`${tag}-${index}`}
                            className="paper-pill inline-flex items-center px-2 py-0.5 text-xs"
                          >
                            #{tag}
                          </span>
                        ))}
                        {diary.tags.length > 3 && (
                          <span className="text-xs text-[var(--paper-text-muted)]">
                            +{diary.tags.length - 3}
                          </span>
                        )}
                      </div>
                    </div>
                    <ChevronRightIcon className="w-4 h-4 text-[var(--paper-text-muted)] group-hover:text-[var(--paper-accent)] mt-1 shrink-0 transition-colors" />
                  </div>
                </div>
              )
            })
          ) : (
            <div className="text-center py-12 px-4">
              <p className="text-sm text-[var(--paper-text-muted)] mb-4">还没有日记</p>
              <button
                onClick={() => router.push('/diary/new')}
                className="paper-btn-primary px-5 py-2 text-sm cursor-pointer"
              >
                写第一篇日记
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Quick Actions & Monthly Stats */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-5">
        <div className="paper-card p-5 space-y-4">
          <h3 className="text-base font-bold paper-heading text-[var(--paper-text)]">
            快速操作
          </h3>
          <div className="grid grid-cols-2 gap-2.5">
            <button
              onClick={() => router.push('/diary/new')}
              className="paper-subtle px-3.5 py-3 flex items-center gap-2.5 text-sm font-medium text-[var(--paper-accent)] hover:border-[var(--paper-accent-border)] transition-colors cursor-pointer"
            >
              <PenIcon className="w-4 h-4 shrink-0" />
              <span>写新日记</span>
            </button>
            <button
              onClick={() => router.push('/timeline')}
              className="paper-subtle px-3.5 py-3 flex items-center gap-2.5 text-sm font-medium text-[var(--paper-text)] hover:border-[var(--paper-border-strong)] transition-colors cursor-pointer"
            >
              <TimelineIcon className="w-4 h-4 text-[var(--paper-text-muted)] shrink-0" />
              <span>时间主线</span>
            </button>
            <button
              onClick={() => router.push('/search')}
              className="paper-subtle px-3.5 py-3 flex items-center gap-2.5 text-sm font-medium text-[var(--paper-text)] hover:border-[var(--paper-border-strong)] transition-colors cursor-pointer"
            >
              <SearchIcon className="w-4 h-4 text-[var(--paper-text-muted)] shrink-0" />
              <span>搜索日记</span>
            </button>
            <button
              onClick={() => router.push('/tags')}
              className="paper-subtle px-3.5 py-3 flex items-center gap-2.5 text-sm font-medium text-[var(--paper-text)] hover:border-[var(--paper-border-strong)] transition-colors cursor-pointer"
            >
              <TagIcon className="w-4 h-4 text-[var(--paper-text-muted)] shrink-0" />
              <span>管理标签</span>
            </button>
          </div>
        </div>

        <div className="paper-card p-5 space-y-4">
          <h3 className="text-base font-bold paper-heading text-[var(--paper-text)]">
            本月统计
          </h3>
          <div className="space-y-3 text-sm">
            <div className="flex justify-between items-center">
              <span className="text-[var(--paper-text-secondary)]">本月日记</span>
              <span className="font-semibold paper-num text-[var(--paper-text)]">
                {monthStats.count} 篇
              </span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-[var(--paper-text-secondary)]">本月字数</span>
              <span className="font-semibold paper-num text-[var(--paper-text)]">
                {formatWords(monthStats.words)}
              </span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-[var(--paper-text-secondary)]">最长连续</span>
              <span className="font-semibold paper-num text-[var(--paper-text)]">
                {stats?.streak || 0} 天
              </span>
            </div>
            <div className="pt-3 border-t border-[var(--paper-border)]">
              <div className="flex items-center justify-between text-xs text-[var(--paper-text-muted)] mb-2">
                <span>本月进度</span>
                <span>目标：每月 10 篇</span>
              </div>
              <div className="w-full bg-[var(--paper-surface-alt)] border border-[var(--paper-border)] rounded-full h-2 overflow-hidden">
                <div
                  className="bg-[var(--paper-accent)] h-full rounded-full transition-all duration-500"
                  style={{ width: `${progressPercent}%` }}
                />
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
