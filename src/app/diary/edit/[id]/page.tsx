'use client'

import { useState, useEffect, use, useRef } from 'react'
import LeaveDiaryDialog from '@/components/diary/LeaveDiaryDialog'
import { useUnsavedDiary, confirmDiaryLeave } from '@/lib/use-unsaved-diary'
import { useRouter } from 'next/navigation'
import { useSession } from 'next-auth/react'
import { getLocalDateString } from '@/lib/utils'
import { ArrowLeftIcon, ClockIcon, ShieldCheckIcon } from '@/components/ui/Icons'
import PaperDatePicker from '@/components/ui/PaperDatePicker'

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
  const { markSaved, dialogProps } = useUnsavedDiary({ title, content, tags, mood, weather, selectedDate }, !!diary)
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
        if (!response.ok) throw new Error('获取标签失败')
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
    if (!session || hasInitializedRef.current) return

    const fetchDiary = async () => {
      try {
        setIsLoading(true)
        const response = await fetch(`/api/diaries/${resolvedParams.id}`)
        if (!response.ok) throw new Error('获取日记失败')

        const data = await response.json()
        setDiary(data)
        setTitle(data.title)
        setContent(data.content)
        setTags(data.tags)
        if (Array.isArray(data.mood)) setMood(data.mood)
        else if (data.mood) setMood([data.mood])
        else setMood([])
        if (Array.isArray(data.weather)) setWeather(data.weather)
        else if (data.weather) setWeather([data.weather])
        else setWeather([])
        setSelectedDate(getLocalDateString(new Date(data.createdAt)))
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
    if (tag && !tags.includes(tag)) setTags([...tags, tag])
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
        headers: { 'Content-Type': 'application/json' },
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
          <h3 className="text-lg font-bold paper-heading text-[var(--paper-text)]">找不到日记</h3>
          <p className="text-sm text-[var(--paper-text-secondary)]">这篇日记可能已经被删除了</p>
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
    <div className="max-w-[680px] mx-auto space-y-6">
      <LeaveDiaryDialog {...dialogProps} />
      <div className="flex items-center justify-between gap-3 pb-4 border-b border-[var(--paper-border)]">
        <button
          type="button"
          onClick={() => confirmDiaryLeave(() => history.length > 1 ? router.back() : router.replace('/diary'))}
          className="inline-flex items-center gap-1.5 text-sm text-[var(--paper-text-secondary)] hover:text-[var(--paper-text)] transition-colors cursor-pointer"
        >
          <ArrowLeftIcon className="w-4 h-4" />
          <span>取消</span>
        </button>

        <div className="flex items-center gap-4">
          <span className="hidden sm:inline-flex items-center gap-1 text-xs text-[var(--paper-ok)]">
            <ShieldCheckIcon className="w-3.5 h-3.5" />
            <span>保存自动加密</span>
          </span>
          <button
            type="button"
            onClick={handleSubmit}
            disabled={isSaving}
            className="paper-btn-primary px-5 py-2 text-sm cursor-pointer"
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

      {/* 日期行：快捷胶囊 + 定制素笺日历选择器 + 保持原有时间 */}
      <div className="flex flex-wrap items-center gap-2.5 text-xs">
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
              className={`px-3 py-1 transition-colors cursor-pointer ${
                isSelected ? 'paper-pill-active font-medium' : 'paper-pill'
              }`}
            >
              {label}
            </button>
          )
        })}

        <PaperDatePicker
          id="edit-date"
          value={selectedDate}
          onChange={setSelectedDate}
        />

        <span className="inline-flex items-center gap-1 text-[var(--paper-text-muted)] sm:ml-auto paper-num">
          <ClockIcon className="w-3.5 h-3.5" />
          <span>
            {diary
              ? new Date(diary.createdAt).toLocaleTimeString('zh-CN', {
                  hour: '2-digit',
                  minute: '2-digit',
                })
              : '22:00'}
          </span>
          <span>(保持原有时间)</span>
        </span>
      </div>

      {/* 无框标题 */}
      <div>
        <label htmlFor="title" className="sr-only">
          标题
        </label>
        <input
          type="text"
          id="title"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="写下今天的标题..."
          className="w-full pb-3 bg-transparent border-b border-[var(--paper-border)] focus:border-[var(--paper-accent)] focus:outline-none text-2xl sm:text-3xl font-bold paper-heading text-[var(--paper-text)] placeholder:text-[var(--paper-text-muted)] transition-colors"
        />
      </div>

      {/* 心情与天气 Emoji 多选 */}
      <div className="space-y-3 pb-5 border-b border-[var(--paper-border)] text-xs">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[var(--paper-text-muted)] shrink-0">心情</span>
          {isLoadingTags ? (
            <span className="text-[var(--paper-text-muted)]">加载中...</span>
          ) : (
            tagsData.moods.map((moodOption) => {
              const selected = mood.includes(moodOption.label || moodOption.value)
              return (
                <button
                  key={moodOption.id}
                  type="button"
                  onClick={() => handleToggleSelection(moodOption, mood, setMood)}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 cursor-pointer ${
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

        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[var(--paper-text-muted)] shrink-0">天气</span>
          {isLoadingTags ? (
            <span className="text-[var(--paper-text-muted)]">加载中...</span>
          ) : (
            tagsData.weathers.map((weatherOption) => {
              const selected = weather.includes(weatherOption.label || weatherOption.value)
              return (
                <button
                  key={weatherOption.id}
                  type="button"
                  onClick={() => handleToggleSelection(weatherOption, weather, setWeather)}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 cursor-pointer ${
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
          rows={14}
          className="w-full bg-transparent focus:outline-none text-[15px] sm:text-base text-[var(--paper-text)] placeholder:text-[var(--paper-text-muted)] leading-[2] resize-y min-h-[280px]"
          onKeyDown={handleKeyDown}
        />
        <div className="flex items-center justify-between pt-3 border-t border-[var(--paper-border)] text-xs text-[var(--paper-text-muted)]">
          <span>支持 Tab 键缩进</span>
          <span className="paper-num">{content.length} 字</span>
        </div>
      </div>

      {/* 标签区 */}
      <div className="space-y-3 text-xs">
        {tags.length > 0 && (
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[var(--paper-text-muted)]">已选</span>
            {tags.map((tag) => (
              <span
                key={tag}
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[var(--paper-pine)] text-[var(--paper-pine-fg)] font-medium"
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
        )}

        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[var(--paper-text-muted)]">标签</span>
          {isLoadingTags ? (
            <span className="text-[var(--paper-text-muted)]">加载中...</span>
          ) : (
            tagsData.tags.map((tagOption) => {
              const isAdded = tags.includes(tagOption.value)
              return (
                <button
                  key={tagOption.id}
                  type="button"
                  onClick={() => handleAddTag(tagOption.value)}
                  disabled={isAdded}
                  className={`px-2.5 py-1 cursor-pointer ${
                    isAdded ? 'paper-pill-active opacity-50 cursor-default' : 'paper-pill'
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
  )
}
