'use client'

import { useRouter } from 'next/navigation'
import { EditIcon, FileTextIcon, TrashIcon } from '@/components/ui/Icons'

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
    <article className="paper-card p-5 sm:p-6 hover-lift animate-fade-in">
      <div className="flex items-start justify-between gap-3 mb-3">
        <div className="flex-1 min-w-0">
          <h3
            className="text-lg sm:text-xl font-bold paper-heading text-[var(--paper-text)] hover:text-[var(--paper-accent)] transition-colors cursor-pointer leading-snug"
            onClick={() => router.push(`/diary/${diary.id}`)}
          >
            {diary.title}
          </h3>

          {/* 时间 + 天气 Emoji + 心情 Emoji */}
          <div className="flex flex-wrap items-center gap-2 mt-2 text-xs">
            <span
              className="paper-num text-[var(--paper-text-muted)]"
              title={formatDateTime(diary.createdAt)}
            >
              {formatRelativeTime(diary.createdAt)}
            </span>

            {diary.weather && diary.weather.length > 0 && (
              <span className="inline-flex flex-wrap items-center gap-1.5">
                {diary.weather.map((w) => {
                  const weather = getTagDisplay(w, 'weather')
                  return (
                    <span
                      key={w}
                      className="paper-pill inline-flex items-center gap-1 px-2 py-0.5"
                    >
                      <span>{weather.icon}</span>
                      <span>{weather.text}</span>
                    </span>
                  )
                })}
              </span>
            )}

            {diary.mood && diary.mood.length > 0 && (
              <span className="inline-flex flex-wrap items-center gap-1.5">
                {diary.mood.map((m) => {
                  const mood = getTagDisplay(m, 'mood')
                  return (
                    <span
                      key={m}
                      className="paper-pill-active inline-flex items-center gap-1 px-2 py-0.5"
                    >
                      <span>{mood.icon}</span>
                      <span>{mood.text}</span>
                    </span>
                  )
                })}
              </span>
            )}
          </div>
        </div>

        {/* 桌面端操作按钮（始终可见，克制不突兀） */}
        <div className="hidden sm:flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={onEdit}
            title="编辑日记"
            className="paper-btn-secondary inline-flex items-center gap-1 px-2.5 py-1.5 text-xs cursor-pointer"
          >
            <EditIcon className="w-3.5 h-3.5" />
            <span>编辑</span>
          </button>
          <button
            type="button"
            onClick={onDelete}
            title="删除日记"
            className="paper-btn-danger inline-flex items-center gap-1 px-2.5 py-1.5 text-xs cursor-pointer"
          >
            <TrashIcon className="w-3.5 h-3.5" />
            <span>删除</span>
          </button>
        </div>
      </div>

      <p
        onClick={() => router.push(`/diary/${diary.id}`)}
        className="text-sm sm:text-[15px] text-[var(--paper-text-secondary)] mb-4 line-clamp-3 whitespace-pre-wrap leading-[1.85] cursor-pointer"
      >
        {diary.content}
      </p>

      <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-[var(--paper-border)]">
        <div className="flex flex-wrap gap-1.5">
          {diary.tags.map((tag) => (
            <span
              key={tag}
              className="paper-pill inline-flex items-center px-2.5 py-0.5 text-xs"
            >
              #{tag}
            </span>
          ))}
        </div>

        <div className="flex items-center gap-3 ml-auto text-xs text-[var(--paper-text-muted)]">
          <span className="inline-flex items-center gap-1 paper-num">
            <FileTextIcon className="w-3.5 h-3.5" />
            约 {diary.content.length} 字
          </span>

          {/* 手机端触屏直达编辑/删除（解决原版 hover 不可见问题） */}
          <div className="flex sm:hidden items-center gap-2 pl-2 border-l border-[var(--paper-border)]">
            <button
              type="button"
              onClick={onEdit}
              className="text-[var(--paper-accent)] font-medium cursor-pointer"
            >
              编辑
            </button>
            <button
              type="button"
              onClick={onDelete}
              className="text-[var(--paper-danger)] font-medium cursor-pointer"
            >
              删除
            </button>
          </div>
        </div>
      </div>
    </article>
  )
}
