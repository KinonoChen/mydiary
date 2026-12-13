'use client'

import { useEffect, useState, use } from 'react'
import { useRouter } from 'next/navigation'
import { useSession } from 'next-auth/react'
import { formatDateTime, formatFullDateTime } from '@/lib/utils'
import { ArrowLeftIcon } from '@/components/ui/Icons'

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
  mood?: string[]
  weather?: string[]
  createdAt: string
  updatedAt: string
}

export default function DiaryDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const resolvedParams = use(params)
  const [diary, setDiary] = useState<Diary | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const router = useRouter()
  const { data: session } = useSession()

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
    if (!session) return
    const loadDiary = async () => {
      try {
        setLoading(true)
        const response = await fetch(`/api/diaries/${resolvedParams.id}`)

        if (!response.ok) {
          if (response.status === 404) throw new Error('日记不存在')
          throw new Error('获取日记失败')
        }

        setDiary(await response.json())
      } catch (err) {
        console.error('Error fetching diary:', err)
        setError(err instanceof Error ? err.message : '获取日记失败')
      } finally {
        setLoading(false)
      }
    }
    loadDiary()
  }, [session, resolvedParams.id])

  const handleEdit = () => {
    router.push(`/diary/edit/${resolvedParams.id}`)
  }

  const handleDelete = async () => {
    if (!confirm('确定要删除这篇日记吗？删除后无法恢复。')) return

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

  return (
    <div className="max-w-[680px] mx-auto space-y-8">
      {/* 极简操作条 */}
      <div className="flex items-center justify-between gap-3 pb-4 border-b border-[var(--paper-border)] text-sm">
        <button
          type="button"
          onClick={() => router.back()}
          className="inline-flex items-center gap-1.5 text-[var(--paper-text-secondary)] hover:text-[var(--paper-text)] transition-colors cursor-pointer"
        >
          <ArrowLeftIcon className="w-4 h-4" />
          <span>返回</span>
        </button>

        <div className="flex items-center gap-4">
          <button
            type="button"
            onClick={handleEdit}
            className="text-[var(--paper-text-secondary)] hover:text-[var(--paper-accent)] font-medium transition-colors cursor-pointer"
          >
            编辑
          </button>
          <button
            type="button"
            onClick={handleDelete}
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
            <span>{formatDateTime(diary.createdAt)}</span>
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
                最后编辑于 {formatFullDateTime(diary.updatedAt)}
              </div>
            )}
          </footer>
        )}
      </article>

      {/* 底部轻导航 */}
      <div className="flex justify-center gap-6 pt-4 text-sm">
        <button
          type="button"
          onClick={() => router.push('/diary')}
          className="text-[var(--paper-text-secondary)] hover:text-[var(--paper-accent)] transition-colors cursor-pointer"
        >
          所有日记
        </button>
        <span className="text-[var(--paper-border-strong)]">/</span>
        <button
          type="button"
          onClick={() => router.push('/dashboard')}
          className="text-[var(--paper-text-secondary)] hover:text-[var(--paper-accent)] transition-colors cursor-pointer"
        >
          返回概览
        </button>
      </div>
    </div>
  )
}
