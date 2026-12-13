'use client'

import { useRouter } from 'next/navigation'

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

interface DiaryCardProps {
  diary: Diary
  onEdit: () => void
  onDelete: () => void
  formatRelativeTime: (dateStr: string) => string
  formatDateTime: (dateStr: string) => string
  getTagDisplay: (value: string, type: 'mood' | 'weather' | 'tag') => { text: string; icon?: string }
}

export default function DiaryCard({
  diary,
  onEdit,
  onDelete,
  formatRelativeTime,
  formatDateTime,
  getTagDisplay,
}: DiaryCardProps) {
  const router = useRouter()

  return (
    <article className="py-6 first:pt-2 hover:bg-[var(--paper-surface-hover)] -mx-4 px-4 rounded-xl transition-colors animate-fade-in">
      <div className="flex items-baseline justify-between gap-4 mb-2">
        <h3
          className="text-lg sm:text-xl font-bold paper-heading text-[var(--paper-text)] hover:text-[var(--paper-accent)] transition-colors cursor-pointer leading-snug min-w-0"
          onClick={() => router.push(`/diary/${diary.id}`)}
        >
          {diary.title}
        </h3>

        <div className="flex items-center gap-3 shrink-0 text-xs">
          <span
            className="paper-num text-[var(--paper-text-muted)]"
            title={formatDateTime(diary.createdAt)}
          >
            {formatRelativeTime(diary.createdAt)}
          </span>
          <button
            type="button"
            onClick={onEdit}
            className="hidden sm:inline text-[var(--paper-text-secondary)] hover:text-[var(--paper-accent)] transition-colors cursor-pointer"
          >
            编辑
          </button>
          <button
            type="button"
            onClick={onDelete}
            className="hidden sm:inline text-[var(--paper-text-muted)] hover:text-[var(--paper-danger)] transition-colors cursor-pointer"
          >
            删除
          </button>
        </div>
      </div>

      {/* 天气 Emoji 与 心情 Emoji */}
      {((diary.mood && diary.mood.length > 0) || (diary.weather && diary.weather.length > 0)) && (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mb-2.5 text-xs">
          {diary.mood &&
            diary.mood.map((m) => {
              const mood = getTagDisplay(m, 'mood')
              return (
                <span key={`m-${m}`} className="inline-flex items-center gap-1 text-[var(--paper-text-secondary)]">
                  <span>{mood.icon}</span>
                  <span>{mood.text}</span>
                </span>
              )
            })}

          {diary.weather &&
            diary.weather.map((w) => {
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

      <p
        onClick={() => router.push(`/diary/${diary.id}`)}
        className="text-sm sm:text-[15px] text-[var(--paper-text-secondary)] mb-3 line-clamp-3 whitespace-pre-wrap leading-[1.9] cursor-pointer"
      >
        {diary.content}
      </p>

      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex flex-wrap gap-1.5">
          {diary.tags.map((tag) => (
            <span
              key={tag}
              className="paper-pill inline-flex items-center px-2.5 py-0.5"
            >
              #{tag}
            </span>
          ))}
        </div>

        <div className="flex items-center gap-3 ml-auto text-[var(--paper-text-muted)]">
          <span className="paper-num">约 {diary.content.length} 字</span>

          <div className="flex sm:hidden items-center gap-3 pl-2 border-l border-[var(--paper-border)]">
            <button
              type="button"
              onClick={onEdit}
              className="text-[var(--paper-text-secondary)] hover:text-[var(--paper-accent)] cursor-pointer"
            >
              编辑
            </button>
            <button
              type="button"
              onClick={onDelete}
              className="text-[var(--paper-danger)] cursor-pointer"
            >
              删除
            </button>
          </div>
        </div>
      </div>
    </article>
  )
}
