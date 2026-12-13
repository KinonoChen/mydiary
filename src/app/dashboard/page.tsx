'use client'

import { useRouter } from 'next/navigation'
import { useEffect, useState } from 'react'
import { useSession } from 'next-auth/react'
import { getCurrentTimezone, isValidTimezone } from '@/lib/timezone-client'
import { PenIcon } from '@/components/ui/Icons'
import ZenSketch from '@/components/ui/ZenSketch'
import MiniCalendar from '@/components/dashboard/MiniCalendar'
import OnThisDay from '@/components/dashboard/OnThisDay'
import RandomDiaryButton from '@/components/diary/RandomDiaryButton'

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

function getGreeting(now: Date, timeZone: string) {
  const hour = Number(new Intl.DateTimeFormat('en-GB', { timeZone, hour: '2-digit', hourCycle: 'h23' }).format(now))
  if (hour < 6) return '夜深了'
  if (hour < 11) return '早安'
  if (hour < 14) return '午安'
  if (hour < 18) return '下午好'
  return '晚上好'
}

export default function DashboardPage() {
  const router = useRouter()
  const { data: session } = useSession()
  const [stats, setStats] = useState<DiaryStats | null>(null)
  const [recentDiaries, setRecentDiaries] = useState<Diary[]>([])
  const preferredTimezone = getCurrentTimezone()
  const timezone = isValidTimezone(preferredTimezone) ? preferredTimezone : 'UTC'
  const [now, setNow] = useState(() => new Date())
  const date = new Intl.DateTimeFormat('sv-SE', { timeZone: timezone })
  const today = date.format(now)
  const [userMoods, setUserMoods] = useState<UserTag[]>([])
  const [userWeathers, setUserWeathers] = useState<UserTag[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    const refresh = () => setNow(new Date())
    const timer = window.setInterval(refresh, 60_000)
    window.addEventListener('focus', refresh)
    return () => {
      window.clearInterval(timer)
      window.removeEventListener('focus', refresh)
    }
  }, [])

  useEffect(() => {
    if (!session) return

    const fetchStats = async () => {
      try {
        const response = await fetch(`/api/diaries/stats?timezone=${encodeURIComponent(timezone)}`)
        if (!response.ok) throw new Error('Failed to fetch stats')
        setStats(await response.json())
      } catch (err) {
        console.error('Error fetching stats:', err)
        setError('获取统计数据失败')
      }
    }

    const fetchRecentDiaries = async () => {
      try {
        const response = await fetch('/api/diaries?limit=4&page=1')
        if (!response.ok) throw new Error('Failed to fetch recent diaries')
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

    Promise.all([fetchStats(), fetchRecentDiaries(), fetchTags()])
      .finally(() => setLoading(false))
  }, [session, timezone, today])

  const formatWords = (words: number) => {
    if (words >= 10000) return `${(words / 10000).toFixed(1)}万`
    if (words >= 1000) return `${(words / 1000).toFixed(1)}k`
    return words.toString()
  }

  const normalizeList = (value?: string[] | string | null): string[] => {
    if (!value) return []
    return Array.isArray(value) ? value : [value]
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

  const monthCount = stats?.currentMonthCount || 0
  const monthWords = stats?.currentMonthWords || 0
  const progressPercent = Math.min((monthCount / 10) * 100, 100)

  const [year, month, day] = today.split('-').map(Number)
  const todayLabel = `${year} 年 ${month} 月 ${day} 日 · ${now.toLocaleDateString('zh-CN', { timeZone: timezone, weekday: 'long' })}`
  const monthDay = (timestamp: string) => {
    const [, month, day] = date.format(new Date(timestamp)).split('-')
    return `${month}月${day}日`
  }

  return (
    <div className="space-y-9 sm:space-y-10">
      {/* 素笺扉页区：无框留白 + 深松问候 + 写日记胶囊 + 右侧极细钢笔松林线稿 */}
      <section className="pb-8 border-b border-[var(--paper-border)] space-y-7">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-6">
          <div className="space-y-4">
            <p className="text-xs sm:text-sm paper-num text-[var(--paper-text-muted)]">
              {todayLabel}
            </p>
            <h1 className="text-3xl sm:text-4xl font-bold paper-heading text-[var(--paper-text)] tracking-tight">
              {getGreeting(now, timezone)}，{session?.user?.name || '朋友'}
            </h1>
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                type="button"
                onClick={() => router.push('/diary/new')}
                className="paper-btn-primary inline-flex items-center gap-2 px-5 py-2.5 text-sm cursor-pointer"
              >
                <PenIcon className="w-4 h-4" />
                <span>写日记</span>
              </button>
              {!!stats?.total && <RandomDiaryButton />}
            </div>
          </div>

          <ZenSketch className="w-56 sm:w-72 h-auto self-end sm:self-center shrink-0" />
        </div>

        {/* 一行清爽内联统计（完整保留原版 4 项基础指标） */}
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs sm:text-sm paper-num text-[var(--paper-text-secondary)]">
          <span>
            日记 <strong className="text-[var(--paper-text)] font-semibold">{stats?.total || 0}</strong> 篇
          </span>
          <span className="text-[var(--paper-border-strong)]">/</span>
          <span>
            连续记录 <strong className="text-[var(--paper-text)] font-semibold">{stats?.streak || 0}</strong> 天
          </span>
          <span className="text-[var(--paper-border-strong)]">/</span>
          <span>
            使用标签 <strong className="text-[var(--paper-text)] font-semibold">{stats?.tags?.length || 0}</strong> 个
          </span>
          <span className="text-[var(--paper-border-strong)]">/</span>
          <span>
            累计 <strong className="text-[var(--paper-text)] font-semibold">{(stats?.totalWords || 0).toLocaleString()}</strong> 字
          </span>
        </div>
      </section>

      {/* 通透双栏区：左侧最近日记 + 右侧极简月历与本月进度 */}
      <section className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_272px] gap-10 lg:gap-12 items-start">
        {/* 左侧：最近日记（零外框，细线留白） */}
        <div className="space-y-4 min-w-0">
          {session?.user.id && (
            <OnThisDay key={`${session.user.id}:${timezone}:${today}`}
              userId={session.user.id} timezone={timezone} today={today} />
          )}
          <div className="flex items-baseline justify-between">
            <h2 className="text-xl font-bold paper-heading text-[var(--paper-text)]">
              最近日记
            </h2>
            {recentDiaries.length > 0 && (
              <button
                type="button"
                onClick={() => router.push('/diary')}
                className="text-xs sm:text-sm text-[var(--paper-text-secondary)] hover:text-[var(--paper-accent)] transition-colors cursor-pointer"
              >
                查看全部 →
              </button>
            )}
          </div>

          {recentDiaries.length > 0 ? (
            <div className="divide-y divide-[var(--paper-border)]">
              {recentDiaries.map((diary) => {
                const moods = normalizeList(diary.mood)
                const weathers = normalizeList(diary.weather)
                return (
                  <article
                    key={diary.id}
                    onClick={() => router.push(`/diary/${diary.id}`)}
                    className="py-5 first:pt-2 space-y-2 cursor-pointer group hover:bg-[var(--paper-surface-hover)] -mx-3 px-3 rounded-lg transition-colors"
                  >
                    <div className="flex items-baseline justify-between gap-4">
                      <h3 className="text-base sm:text-lg font-bold paper-heading text-[var(--paper-text)] group-hover:text-[var(--paper-accent)] transition-colors truncate">
                        {diary.title}
                      </h3>
                      <span className="text-xs paper-num text-[var(--paper-text-muted)] shrink-0">
                        {monthDay(diary.createdAt)}
                      </span>
                    </div>

                    <p className="text-sm text-[var(--paper-text-secondary)] line-clamp-2 whitespace-pre-wrap leading-relaxed">
                      {diary.content.substring(0, 120)}
                      {diary.content.length > 120 ? '...' : ''}
                    </p>

                    {(moods.length > 0 || weathers.length > 0 || diary.tags.length > 0) && (
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 pt-0.5 text-xs">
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
                        {diary.tags.slice(0, 3).map((tag, index) => (
                          <span key={`${tag}-${index}`} className="text-[var(--paper-text-muted)]">
                            #{tag}
                          </span>
                        ))}
                        {diary.tags.length > 3 && (
                          <span className="text-[var(--paper-text-muted)]">
                            +{diary.tags.length - 3}
                          </span>
                        )}
                      </div>
                    )}
                  </article>
                )
              })}
            </div>
          ) : (
            <div className="py-12 text-center space-y-4">
              <p className="text-sm text-[var(--paper-text-muted)]">还没有日记</p>
              <button
                type="button"
                onClick={() => router.push('/diary/new')}
                className="paper-btn-primary px-5 py-2 text-sm cursor-pointer"
              >
                写第一篇日记
              </button>
            </div>
          )}
        </div>

        {/* 右侧：极简月历 + 本月统计与进度线 */}
        <aside className="space-y-6 lg:pt-1">
          <MiniCalendar key={`${timezone}:${today}`} timezone={timezone} today={today} />

          <div className="pt-5 border-t border-[var(--paper-border)] space-y-3 text-xs">
            <div className="flex items-center justify-between text-[var(--paper-text-secondary)]">
              <span>本月日记</span>
              <span className="paper-num font-semibold text-[var(--paper-text)]">{monthCount} 篇</span>
            </div>
            <div className="flex items-center justify-between text-[var(--paper-text-secondary)]">
              <span>本月字数</span>
              <span className="paper-num font-semibold text-[var(--paper-text)]">{formatWords(monthWords)}</span>
            </div>
            <div className="flex items-center justify-between text-[var(--paper-text-secondary)]">
              <span>最长连续</span>
              <span className="paper-num font-semibold text-[var(--paper-text)]">{stats?.streak || 0} 天</span>
            </div>
            <div className="pt-1 space-y-1.5">
              <div className="flex items-center justify-between text-[var(--paper-text-muted)]">
                <span>本月进度</span>
                <span className="paper-num">目标：每月 10 篇</span>
              </div>
              <div className="w-full h-[3px] rounded-full bg-[var(--paper-border)] overflow-hidden">
                <div
                  className="h-full rounded-full bg-[var(--paper-pine)] transition-all duration-500"
                  style={{ width: `${progressPercent}%` }}
                />
              </div>
            </div>
          </div>
        </aside>
      </section>
    </div>
  )
}
