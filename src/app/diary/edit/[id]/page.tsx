'use client'

import { useState, useEffect, use, useRef } from 'react'
import { useUnsavedDiary, confirmDiaryLeave } from '@/lib/use-unsaved-diary'
import { useRouter } from 'next/navigation'
import { useSession } from 'next-auth/react'
import { getLocalDateString, formatDateDisplay } from '@/lib/utils'
import { ArrowLeftIcon, CalendarIcon, ClockIcon, ShieldCheckIcon } from '@/components/ui/Icons'

interface Tag {
  id: string
  type: 'tag' | 'mood' | 'weather'
  value: string
  label: string | null
  icon: string | null
}

interface TagsData {
  tags: Tag[]
  moods: Tag[]
  weathers: Tag[]
}

interface Diary {
  id: string
  title: string
  content: string
  tags: string[]
  mood: string | string[] | null
  weather: string | string[] | null
  createdAt: string
  updatedAt: string
}

export default function EditDiaryPage({ params }: { params: Promise<{ id: string }> }) {
  const resolvedParams = use(params)
  const { data: session } = useSession()
  const [diary, setDiary] = useState<Diary | null>(null)
  const [title, setTitle] = useState('')
  const [content, setContent] = useState('')
  const [tags, setTags] = useState<string[]>([])
  const [mood, setMood] = useState<string[]>([])
  const [weather, setWeather] = useState<string[]>([])
  const [selectedDate, setSelectedDate] = useState('')
  const [isLoading, setIsLoading] = useState(false)
  const [isSaving, setIsSaving] = useState(false)
  const [error, setError] = useState('')
  const router = useRouter()
  const markSaved = useUnsavedDiary({ title, content, tags, mood, weather, selectedDate }, !!diary)
  const hasInitializedRef = useRef(false)

  const [tagsData, setTagsData] = useState<TagsData>({
    tags: [],
    moods: [],
    weathers: [],
  })
  const [isLoadingTags, setIsLoadingTags] = useState(true)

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
        setTagsData({
          tags: [...data.tags.custom],
          moods: [...data.moods.custom],
          weathers: [...data.weathers.custom],
        })
      } catch (err) {
        console.error('获取标签数据失败:', err)
      } finally {
        setIsLoadingTags(false)
      }
    }

    fetchTags()
  }, [session])

  useEffect(() => {
    if (!session || hasInitializedRef.current) {
      return
    }

    const fetchDiary = async () => {
      try {
        setIsLoading(true)
        const response = await fetch(`/api/diaries/${resolvedParams.id}`)
        if (!response.ok) {
          throw new Error('获取日记失败')
        }

        const data = await response.json()
        setDiary(data)
        setTitle(data.title)
        setContent(data.content)
        setTags(data.tags)
        if (Array.isArray(data.mood)) {
          setMood(data.mood)
        } else if (data.mood) {
          setMood([data.mood])
        } else {
          setMood([])
        }
        if (Array.isArray(data.weather)) {
          setWeather(data.weather)
        } else if (data.weather) {
          setWeather([data.weather])
        } else {
          setWeather([])
        }
        const createdDate = new Date(data.createdAt)
        setSelectedDate(getLocalDateString(createdDate))

        hasInitializedRef.current = true
      } catch (err) {
        setError(err instanceof Error ? err.message : '获取日记失败')
      } finally {
        setIsLoading(false)
      }
    }

    fetchDiary()
  }, [resolvedParams.id, session])

  const handleAddTag = (tag: string) => {
    if (tag && !tags.includes(tag)) {
      setTags([...tags, tag])
    }
  }

  const handleRemoveTag = (tagToRemove: string) => {
    setTags(tags.filter((tag) => tag !== tagToRemove))
  }

  const handleToggleSelection = (
    item: Tag,
    currentSelection: string[],
    setter: React.Dispatch<React.SetStateAction<string[]>>
  ) => {
    const tagLabel = item.label || item.value
    if (currentSelection.includes(tagLabel)) {
      setter(currentSelection.filter((i) => i !== tagLabel))
    } else {
      setter([...currentSelection, tagLabel])
    }
  }

  const handleSubmit = async () => {
    if (!title.trim() || !content.replace(/\s+$/, '').trim()) {
      setError('标题和内容不能为空')
      return
    }

    setIsSaving(true)
    setError('')

    try {
      const originalDate = new Date(diary?.createdAt || '')
      const selectedDateTime = new Date(`${selectedDate}T${originalDate.toTimeString().split(' ')[0]}`)
      const trimmedContent = content.replace(/\s+$/, '')

      const response = await fetch(`/api/diaries/${resolvedParams.id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          title: title.trim(),
          content: trimmedContent,
          tags,
          mood,
          weather,
          createdAt: selectedDateTime.toISOString(),
        }),
      })

      if (!response.ok) {
        const data = await response.json()
        throw new Error(data.error || '更新失败')
      }

      markSaved()
      router.push(`/diary/${resolvedParams.id}`)
      router.refresh()
    } catch (err) {
      setError(err instanceof Error ? err.message : '更新失败，请重试')
    } finally {
      setIsSaving(false)
    }
  }

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Tab') {
      e.preventDefault()
      const target = e.target as HTMLTextAreaElement
      const start = target.selectionStart
      const end = target.selectionEnd

      const newContent = content.substring(0, start) + '\t' + content.substring(end)
      setContent(newContent)

      setTimeout(() => {
        target.selectionStart = target.selectionEnd = start + 1
      }, 0)
    }
  }

  if (isLoading) {
    return (
      <div className="flex justify-center items-center min-h-[50vh]">
        <p className="text-sm text-[var(--paper-text-muted)]">加载中...</p>
      </div>
    )
  }

  if (!diary && !isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[50vh]">
        <div className="text-center space-y-3">
          <h3 className="text-lg font-bold paper-heading text-[var(--paper-text)]">
            找不到日记
          </h3>
          <p className="text-sm text-[var(--paper-text-secondary)]">
            这篇日记可能已经被删除了
          </p>
          <button
            type="button"
            onClick={() => router.push('/diary')}
            className="paper-btn-primary px-5 py-2 text-sm cursor-pointer"
          >
            返回日记列表
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="max-w-[740px] mx-auto space-y-5">
      {/* 顶部操作栏 */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => { if (confirmDiaryLeave()) router.back() }}
            className="inline-flex items-center gap-1.5 text-sm text-[var(--paper-text-secondary)] hover:text-[var(--paper-text)] transition-colors cursor-pointer"
          >
            <ArrowLeftIcon className="w-4 h-4" />
            <span>取消</span>
          </button>
          <span className="text-[var(--paper-border-strong)]">|</span>
          <h1 className="text-lg sm:text-xl font-bold paper-heading text-[var(--paper-text)]">
            编辑日记
          </h1>
        </div>

        <div className="flex items-center gap-3">
          <span className="hidden sm:inline-flex items-center gap-1 text-xs text-[var(--paper-ok)]">
            <ShieldCheckIcon className="w-3.5 h-3.5" />
            <span>保存自动加密</span>
          </span>
          <button
            type="button"
            onClick={handleSubmit}
            disabled={isSaving}
            className="paper-btn-primary px-4 py-2 text-sm cursor-pointer"
          >
            {isSaving ? '保存中...' : '保存修改'}
          </button>
        </div>
      </div>

      {error && (
        <div role="alert" className="paper-alert-error px-4 py-3 text-sm">
          {error}
        </div>
      )}

      {/* 纸面编辑画布 */}
      <div className="paper-card p-5 sm:p-8 space-y-6">
        {/* 日期选择栏（保持原有时间） */}
        <div className="paper-subtle px-3.5 py-3 flex flex-wrap items-center gap-2.5 text-xs">
          <label
            htmlFor="edit-date"
            className="inline-flex items-center gap-1.5 font-medium text-[var(--paper-text-secondary)]"
          >
            <CalendarIcon className="w-3.5 h-3.5 text-[var(--paper-accent)]" />
            <span>记录日期</span>
          </label>

          {[
            { label: '今天', offset: 0 },
            { label: '昨天', offset: -1 },
            { label: '前天', offset: -2 },
          ].map(({ label, offset }) => {
            const date = new Date()
            date.setDate(date.getDate() + offset)
            const dateStr = getLocalDateString(date)
            const isSelected = selectedDate === dateStr

            return (
              <button
                key={label}
                type="button"
                onClick={() => setSelectedDate(dateStr)}
                className={`px-2.5 py-1 rounded-md font-medium transition-colors cursor-pointer ${
                  isSelected
                    ? 'paper-pill-active !rounded-md'
                    : 'bg-[var(--paper-surface)] text-[var(--paper-text-secondary)] border border-[var(--paper-border)] hover:border-[var(--paper-border-strong)]'
                }`}
              >
                {label}
              </button>
            )
          })}

          <input
            type="date"
            id="edit-date"
            value={selectedDate}
            onChange={(e) => setSelectedDate(e.target.value)}
            className="paper-input px-2.5 py-1 text-xs font-mono"
          />

          <span className="inline-flex items-center gap-1.5 text-[var(--paper-text-muted)] sm:ml-auto font-mono">
            <span>{formatDateDisplay(selectedDate)}</span>
            <span className="inline-flex items-center gap-1">
              <ClockIcon className="w-3.5 h-3.5" />
              {diary
                ? new Date(diary.createdAt).toLocaleTimeString('zh-CN', {
                    hour: '2-digit',
                    minute: '2-digit',
                  })
                : '22:00'}
              <span>(保持原有时间)</span>
            </span>
          </span>
        </div>

        {/* 纸面无框标题 */}
        <div>
          <label htmlFor="title" className="sr-only">
            标题
          </label>
          <input
            type="text"
            id="title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="今天发生了什么特别的事情？"
            className="w-full pb-3 bg-transparent border-b border-[var(--paper-border)] focus:border-[var(--paper-accent)] focus:outline-none text-2xl sm:text-3xl font-bold paper-heading text-[var(--paper-text)] placeholder:text-[var(--paper-text-muted)] transition-colors"
          />
        </div>

        {/* 心情（含完整 Emoji）与天气（含完整 Emoji）多选 */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5 pb-5 border-b border-[var(--paper-border)]">
          <div>
            <span className="block text-xs font-medium text-[var(--paper-text-secondary)] mb-2.5">
              心情（可多选）
            </span>
            <div className="flex flex-wrap gap-2">
              {isLoadingTags ? (
                <span className="text-xs text-[var(--paper-text-muted)]">加载中...</span>
              ) : (
                tagsData.moods.map((moodOption) => {
                  const selected = mood.includes(moodOption.label || moodOption.value)
                  return (
                    <button
                      key={moodOption.id}
                      type="button"
                      onClick={() => handleToggleSelection(moodOption, mood, setMood)}
                      className={`inline-flex items-center gap-1 px-3 py-1 text-xs sm:text-sm cursor-pointer ${
                        selected ? 'paper-pill-active font-medium' : 'paper-pill'
                      }`}
                    >
                      <span>{moodOption.icon}</span>
                      <span>{moodOption.label || moodOption.value}</span>
                    </button>
                  )
                })
              )}
            </div>
          </div>

          <div>
            <span className="block text-xs font-medium text-[var(--paper-text-secondary)] mb-2.5">
              天气（可多选）
            </span>
            <div className="flex flex-wrap gap-2">
              {isLoadingTags ? (
                <span className="text-xs text-[var(--paper-text-muted)]">加载中...</span>
              ) : (
                tagsData.weathers.map((weatherOption) => {
                  const selected = weather.includes(weatherOption.label || weatherOption.value)
                  return (
                    <button
                      key={weatherOption.id}
                      type="button"
                      onClick={() => handleToggleSelection(weatherOption, weather, setWeather)}
                      className={`inline-flex items-center gap-1 px-3 py-1 text-xs sm:text-sm cursor-pointer ${
                        selected ? 'paper-pill-active font-medium' : 'paper-pill'
                      }`}
                    >
                      <span>{weatherOption.icon}</span>
                      <span>{weatherOption.label || weatherOption.value}</span>
                    </button>
                  )
                })
              )}
            </div>
          </div>
        </div>

        {/* 正文书写区 */}
        <div>
          <label htmlFor="content" className="sr-only">
            内容
          </label>
          <textarea
            id="content"
            value={content}
            onChange={(e) => setContent(e.target.value)}
            placeholder="今天你想记录什么？可以是发生的事情、内心的感受、学到的东西..."
            rows={13}
            className="w-full bg-transparent focus:outline-none text-[15px] sm:text-base text-[var(--paper-text)] placeholder:text-[var(--paper-text-muted)] leading-[1.95] resize-y min-h-[260px]"
            onKeyDown={handleKeyDown}
          />
          <div className="flex items-center justify-between pt-3 border-t border-[var(--paper-border)] text-xs text-[var(--paper-text-muted)]">
            <span>支持 Tab 键缩进</span>
            <span className="font-mono tabular-nums">{content.length} 字</span>
          </div>
        </div>

        {/* 标签区 */}
        <div className="space-y-3 pt-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-medium text-[var(--paper-text-secondary)]">标签</span>
            {tags.map((tag) => (
              <span
                key={tag}
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium bg-[var(--paper-accent)] text-[var(--paper-accent-fg)]"
              >
                <span>#{tag}</span>
                <button
                  type="button"
                  onClick={() => handleRemoveTag(tag)}
                  aria-label={`移除标签 ${tag}`}
                  className="opacity-80 hover:opacity-100 cursor-pointer"
                >
                  ×
                </button>
              </span>
            ))}
          </div>

          <div className="flex flex-wrap gap-2">
            {isLoadingTags ? (
              <span className="text-xs text-[var(--paper-text-muted)]">加载中...</span>
            ) : (
              tagsData.tags.map((tagOption) => {
                const isAdded = tags.includes(tagOption.value)
                return (
                  <button
                    key={tagOption.id}
                    type="button"
                    onClick={() => handleAddTag(tagOption.value)}
                    disabled={isAdded}
                    className={`px-3 py-1 text-xs cursor-pointer ${
                      isAdded ? 'paper-pill-active opacity-55 cursor-default' : 'paper-pill'
                    }`}
                  >
                    #{tagOption.value}
                  </button>
                )
              })
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
