'use client'

import { useEffect, useState, use } from 'react'
import { useRouter } from 'next/navigation'
import { useSession } from 'next-auth/react'
import { formatDateTime, formatFullDateTime } from '@/lib/utils'
import { ArrowLeftIcon, ChevronRightIcon } from '@/components/ui/Icons'
import { getCurrentTimezone, isValidTimezone } from '@/lib/timezone-client'
import DiaryAnnotations from '@/components/diary/DiaryAnnotations'
import RandomDiaryButton from '@/components/diary/RandomDiaryButton'
import { confirmDiaryLeave } from '@/lib/use-unsaved-diary'

interface Tag {
  id: string
  type: 'tag' | 'mood' | 'weather'
  value: string
  label: string | null
  icon: string | null
}

type DayLink = { id: string; date: string } | null

interface Diary {
  id: string
  title: string
  content: string
  tags: string[]
  mood?: string[]
  weather?: string[]
  createdAt: string
  updatedAt: string
  adjacent: { previous: DayLink; next: DayLink }
}

export default function DiaryDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const resolvedParams = use(params)
  const [diary, setDiary] = useState<Diary | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const router = useRouter()
  const { data: session } = useSession()
  const userId = session?.user.id
  const preferred = getCurrentTimezone()
  const timeZone = isValidTimezone(preferred) ? preferred : 'UTC'

  const [userMoods, setUserMoods] = useState<Tag[]>([])
  const [userWeathers, setUserWeathers] = useState<Tag[]>([])

  useEffect(() => {
    const fetchTags = async () => {
      if (!session) return

      try {
        const response = await fetch('/api/tags')
        if (!response.ok) throw new Error('获取标签失败')
        const data = await response.json()
        setUserMoods(data.moods.custom)
        setUserWeathers(data.weathers.custom)
      } catch (err) {
        console.error('获取标签数据失败:', err)
      }
    }

    fetchTags()
  }, [session])

  const getTagDisplay = (value: string, type: 'mood' | 'weather'): { text: string; icon: string } => {
    if (type === 'mood') {
      const customMood = userMoods.find((m) => m.value === value || m.label === value)
      if (customMood) {
        return { text: customMood.label || customMood.value, icon: customMood.icon || '😐' }
      }
      return { text: value, icon: '😐' }
    } else {
      const customWeather = userWeathers.find((w) => w.value === value || w.label === value)
      if (customWeather) {
        return { text: customWeather.label || customWeather.value, icon: customWeather.icon || '🌤️' }
      }
      return { text: value, icon: '🌤️' }
    }
  }

  useEffect(() => {
    if (!userId) return
    const controller = new AbortController()
    const loadDiary = async () => {
      try {
        setLoading(true)
        setError(null)
        const query = new URLSearchParams({ timezone: timeZone })
        const response = await fetch(`/api/diaries/${resolvedParams.id}?${query}`, { signal: controller.signal })

        if (!response.ok) {
          if (response.status === 404) throw new Error('日记不存在')
          throw new Error('获取日记失败')
        }

        const data = await response.json()
        if (!controller.signal.aborted) setDiary(data)
      } catch (err) {
        if (controller.signal.aborted) return
        console.error('Error fetching diary:', err)
        setError(err instanceof Error ? err.message : '获取日记失败')
      } finally {
        if (!controller.signal.aborted) setLoading(false)
      }
    }
    loadDiary()
    return () => controller.abort()
  }, [userId, resolvedParams.id, timeZone])

  const handleEdit = () => {
    router.push(`/diary/edit/${resolvedParams.id}`)
  }

  const handleDelete = async () => {
    if (!confirm('确定要删除这篇日记及其全部批注吗？删除后无法恢复。')) return

    try {
      const response = await fetch(`/api/diaries/${resolvedParams.id}`, { method: 'DELETE' })
      if (!response.ok) throw new Error('删除失败')
      alert('日记已删除')
      router.push('/diary')
    } catch (err) {
      console.error('Error deleting diary:', err)
      alert('删除失败，请重试')
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[50vh]">
        <div className="text-sm text-[var(--paper-text-muted)]">加载中...</div>
      </div>
    )
  }

  if (error || !diary) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[50vh] space-y-4">
        <div className="text-base text-[var(--paper-danger)]">{error || '日记不存在'}</div>
        <button
          onClick={() => router.push('/diary')}
          className="paper-btn-primary px-5 py-2 text-sm cursor-pointer"
        >
          返回日记列表
        </button>
      </div>
    )
  }

  function dayButton(direction: 'previous' | 'next', target: DayLink) {
    const previous = direction === 'previous'
    return (
      <button
        type="button"
        disabled={!target}
        title={target?.date ?? (previous ? '没有更早的日记' : '没有更晚的日记')}
        onClick={() => target && confirmDiaryLeave(() => router.push('/diary/' + encodeURIComponent(target.id)))}
        className="inline-flex items-center gap-1 py-3 whitespace-nowrap text-[var(--paper-text-secondary)] enabled:hover:text-[var(--paper-accent)] enabled:cursor-pointer disabled:opacity-40"
      >
        {previous && <ChevronRightIcon className="w-4 h-4 rotate-180" />}
        {previous ? '前一天' : '后一天'}
        {!previous && <ChevronRightIcon className="w-4 h-4" />}
      </button>
    )
  }

  return (
    <div className="max-w-[680px] mx-auto space-y-8">
      {/* 极简操作条 */}
      <div className="flex items-center justify-between gap-3 pb-4 border-b border-[var(--paper-border)] text-sm">
        <button
          type="button"
          onClick={() => confirmDiaryLeave(() => router.back())}
          className="inline-flex items-center gap-1.5 text-[var(--paper-text-secondary)] hover:text-[var(--paper-text)] transition-colors cursor-pointer"
        >
          <ArrowLeftIcon className="w-4 h-4" />
          <span>返回</span>
        </button>

        <div className="flex items-center gap-4">
          <button
            type="button"
            onClick={() => confirmDiaryLeave(handleEdit)}
            className="text-[var(--paper-text-secondary)] hover:text-[var(--paper-accent)] font-medium transition-colors cursor-pointer"
          >
            编辑
          </button>
          <button
            type="button"
            onClick={() => confirmDiaryLeave(handleDelete)}
            className="text-[var(--paper-text-muted)] hover:text-[var(--paper-danger)] transition-colors cursor-pointer"
          >
            删除
          </button>
        </div>
      </div>

      {/* 纯净素笺精读区 */}
      <article className="space-y-7">
        <header className="space-y-4 pb-6 border-b border-[var(--paper-border)]">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs paper-num text-[var(--paper-text-muted)]">
            <span>{formatDateTime(diary.createdAt, true, timeZone)}</span>
            <span>约 {diary.content.length} 字</span>
          </div>

          <h1 className="text-2xl sm:text-3xl font-bold paper-heading text-[var(--paper-text)] leading-snug tracking-tight">
            {diary.title}
          </h1>

          {((diary.mood && diary.mood.length > 0) || (diary.weather && diary.weather.length > 0)) && (
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-sm">
              {diary.mood?.map((m) => {
                const mood = getTagDisplay(m, 'mood')
                return (
                  <span key={`m-${m}`} className="inline-flex items-center gap-1 text-[var(--paper-text-secondary)]">
                    <span>{mood.icon}</span>
                    <span>{mood.text}</span>
                  </span>
                )
              })}
              {diary.weather?.map((w) => {
                const weather = getTagDisplay(w, 'weather')
                return (
                  <span key={`w-${w}`} className="inline-flex items-center gap-1 text-[var(--paper-text-muted)]">
                    <span>{weather.icon}</span>
                    <span>{weather.text}</span>
                  </span>
                )
              })}
            </div>
          )}
        </header>

        <div className="whitespace-pre-wrap text-[15px] sm:text-base text-[var(--paper-text)] leading-[2] tracking-[0.015em]">
          {diary.content}
        </div>

        {(diary.tags.length > 0 || diary.updatedAt !== diary.createdAt) && (
          <footer className="pt-6 border-t border-[var(--paper-border)] space-y-3">
            {diary.tags.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {diary.tags.map((tag) => (
                  <span key={tag} className="paper-pill inline-flex items-center px-3 py-0.5 text-xs">
                    #{tag}
                  </span>
                ))}
              </div>
            )}
            {diary.updatedAt !== diary.createdAt && (
              <div className="text-xs paper-num text-[var(--paper-text-muted)]">
                最后编辑于 {formatFullDateTime(diary.updatedAt, timeZone)}
              </div>
            )}
          </footer>
        )}
      </article>

      <DiaryAnnotations key={diary.id} diaryId={diary.id} diaryDate={diary.createdAt} />

      {/* 底部轻导航 */}
      <nav aria-label="日记翻页" className="flex flex-wrap items-center justify-center gap-x-8 gap-y-3 pt-4 text-sm">
        <button
          type="button"
          onClick={() => confirmDiaryLeave(() => router.push('/diary'))}
          className="text-[var(--paper-text-secondary)] hover:text-[var(--paper-accent)] transition-colors cursor-pointer"
        >
          所有日记
        </button>
        <div className="order-first basis-full flex items-center justify-center gap-3 sm:order-none sm:basis-auto sm:gap-5">
          {dayButton('previous', diary.adjacent.previous)}
          <RandomDiaryButton currentId={diary.id} />
          {dayButton('next', diary.adjacent.next)}
        </div>
        <button
          type="button"
          onClick={() => confirmDiaryLeave(() => router.push('/dashboard'))}
          className="text-[var(--paper-text-secondary)] hover:text-[var(--paper-accent)] transition-colors cursor-pointer"
        >
          返回概览
        </button>
      </nav>
    </div>
  )
}
