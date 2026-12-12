'use client'

import { useEffect, useState, use } from 'react'
import { useRouter } from 'next/navigation'
import { useSession } from 'next-auth/react'
import { formatDateTime, formatFullDateTime } from '@/lib/utils'
import { ArrowLeftIcon, EditIcon, FileTextIcon, TrashIcon } from '@/components/ui/Icons'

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
          if (response.status === 404) {
            throw new Error('日记不存在')
          }
          throw new Error('获取日记失败')
        }

        const data = await response.json()
        setDiary(data)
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
    if (!confirm('确定要删除这篇日记吗？删除后无法恢复。')) {
      return
    }

    try {
      const response = await fetch(`/api/diaries/${resolvedParams.id}`, {
        method: 'DELETE',
      })

      if (!response.ok) {
        throw new Error('删除失败')
      }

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
        <div className="text-base text-[var(--paper-danger)]">
          {error || '日记不存在'}
        </div>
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
    <div className="max-w-[720px] mx-auto space-y-5">
      {/* 头部操作栏 */}
      <div className="flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => router.back()}
          className="inline-flex items-center gap-1.5 text-sm text-[var(--paper-text-secondary)] hover:text-[var(--paper-text)] transition-colors cursor-pointer"
        >
          <ArrowLeftIcon className="w-4 h-4" />
          <span>返回</span>
        </button>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleEdit}
            className="paper-btn-primary inline-flex items-center gap-1.5 px-3.5 py-2 text-xs sm:text-sm cursor-pointer"
          >
            <EditIcon className="w-3.5 h-3.5" />
            <span>编辑</span>
          </button>
          <button
            type="button"
            onClick={handleDelete}
            className="paper-btn-danger inline-flex items-center gap-1.5 px-3.5 py-2 text-xs sm:text-sm cursor-pointer"
          >
            <TrashIcon className="w-3.5 h-3.5" />
            <span>删除</span>
          </button>
        </div>
      </div>

      {/* 黄金阅读宽度纸页 */}
      <article className="paper-card overflow-hidden">
        <header className="px-6 sm:px-9 pt-7 pb-5 border-b border-[var(--paper-border)] space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs paper-num text-[var(--paper-text-muted)]">
            <span>{formatDateTime(diary.createdAt)}</span>
            <span className="inline-flex items-center gap-1">
              <FileTextIcon className="w-3.5 h-3.5" />
              约 {diary.content.length} 字
            </span>
          </div>

          <h1 className="text-2xl sm:text-3xl font-bold paper-heading text-[var(--paper-text)] leading-snug tracking-tight">
            {diary.title}
          </h1>

          {/* 完整保留天气与心情 Emoji */}
          {((diary.weather && diary.weather.length > 0) || (diary.mood && diary.mood.length > 0)) && (
            <div className="flex flex-wrap items-center gap-2 text-xs">
              {diary.mood && diary.mood.length > 0 && diary.mood.map((m) => {
                const mood = getTagDisplay(m, 'mood')
                return (
                  <span
                    key={`m-${m}`}
                    className="paper-pill-active inline-flex items-center gap-1 px-2.5 py-1"
                  >
                    <span>{mood.icon}</span>
                    <span>{mood.text}</span>
                  </span>
                )
              })}

              {diary.weather && diary.weather.length > 0 && diary.weather.map((w) => {
                const weather = getTagDisplay(w, 'weather')
                return (
                  <span
                    key={`w-${w}`}
                    className="paper-pill inline-flex items-center gap-1 px-2.5 py-1"
                  >
                    <span>{weather.icon}</span>
                    <span>{weather.text}</span>
                  </span>
                )
              })}
            </div>
          )}
        </header>

        <div className="px-6 sm:px-9 py-7">
          <div className="whitespace-pre-wrap text-[15px] sm:text-base text-[var(--paper-text)] leading-[1.95] tracking-[0.01em]">
            {diary.content}
          </div>
        </div>

        {(diary.tags.length > 0 || diary.updatedAt !== diary.createdAt) && (
          <footer className="px-6 sm:px-9 pb-7 pt-4 border-t border-[var(--paper-border)] space-y-3">
            {diary.tags.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {diary.tags.map((tag) => (
                  <span
                    key={tag}
                    className="paper-pill inline-flex items-center px-3 py-1 text-xs"
                  >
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

      {/* 底部导航 */}
      <div className="flex justify-center gap-3 pt-1">
        <button
          type="button"
          onClick={() => router.push('/diary')}
          className="paper-btn-secondary px-5 py-2.5 text-sm cursor-pointer"
        >
          所有日记
        </button>
        <button
          type="button"
          onClick={() => router.push('/dashboard')}
          className="paper-btn-secondary px-5 py-2.5 text-sm cursor-pointer"
        >
          返回首页
        </button>
      </div>
    </div>
  )
}
