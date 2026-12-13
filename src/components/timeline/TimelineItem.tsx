'use client'

import { useRouter } from 'next/navigation'

interface TimelineItemProps {
  diary: {
    id: string
    title: string
    content: string
    tags: string[]
    mood: string[] | null
    weather: string[] | null
    createdAt: string
    updatedAt: string
  }
  getTagDisplay: (value: string, type: 'mood' | 'weather' | 'tag') => { text: string; icon?: string }
  showPreview?: boolean
}

export default function TimelineItem({ diary, getTagDisplay, showPreview = false }: TimelineItemProps) {
  const router = useRouter()

  const getDateNumber = (dateString: string) => {
    const date = new Date(dateString)
    return String(date.getDate()).padStart(2, '0')
  }

  const getContentPreview = (content: string) => {
    if (!showPreview || !content) return ''
    return content.length > 100 ? content.substring(0, 100) + '...' : content
  }

  const handleClick = () => {
    router.push(`/diary/${diary.id}`)
  }

  return (
    <div className="relative flex items-start group" data-date={diary.createdAt}>
      {/* 日期数字（占 w-9 + mr-3 = 48px） */}
      <div className="shrink-0 w-9 text-right mr-3 pt-2.5">
        <span className="text-base font-semibold paper-num text-[var(--paper-text-secondary)] group-hover:text-[var(--paper-text)] transition-colors">
          {getDateNumber(diary.createdAt)}
        </span>
      </div>

      {/* 淡陶朱砂小圆点（w-3 居中于 48 + 6 = 54px） */}
      <div className="relative shrink-0 w-3 mr-4 pt-4 flex justify-center">
        <span className="relative z-10 w-2 h-2 rounded-full bg-[var(--paper-accent)] ring-4 ring-[var(--paper-bg)] group-hover:scale-125 transition-transform" />
      </div>

      {/* 无框素笺条目 */}
      <div
        onClick={handleClick}
        className="flex-1 min-w-0 py-2.5 px-3 -mx-3 mb-2 rounded-xl hover:bg-[var(--paper-surface-hover)] transition-colors cursor-pointer space-y-1.5"
      >
        <h3 className="text-base sm:text-[17px] font-bold paper-heading text-[var(--paper-text)] group-hover:text-[var(--paper-accent)] transition-colors line-clamp-2 leading-snug">
          {diary.title}
        </h3>

        {/* 完整保留心情 Emoji 与天气 Emoji */}
        {((diary.mood && diary.mood.length > 0) || (diary.weather && diary.weather.length > 0)) && (
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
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

        {showPreview && getContentPreview(diary.content) && (
          <div className="text-sm text-[var(--paper-text-secondary)] leading-[1.8]">
            {getContentPreview(diary.content).split('\n').map((line, index) => (
              <div key={index} className="mb-0.5">
                {line || <br />}
              </div>
            ))}
          </div>
        )}

        {diary.tags.length > 0 && (
          <div className="flex flex-wrap gap-1.5 pt-0.5">
            {diary.tags.slice(0, 3).map((tag) => (
              <span key={tag} className="paper-pill inline-flex items-center px-2 py-0.5 text-xs">
                #{tag}
              </span>
            ))}
            {diary.tags.length > 3 && (
              <span className="text-xs text-[var(--paper-text-muted)]">
                +{diary.tags.length - 3}
              </span>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
