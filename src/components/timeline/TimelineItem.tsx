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
      {/* 日期数字 */}
      <div className="shrink-0 w-9 text-right mr-4 pt-3.5">
        <span className="text-base font-bold paper-num text-[var(--paper-text)]">
          {getDateNumber(diary.createdAt)}
        </span>
      </div>

      {/* 朱砂印章节点圆点 */}
      <div className="relative shrink-0 mr-4 pt-4">
        <div className="relative z-10 w-3 h-3 rounded-full bg-[var(--paper-surface)] border-2 border-[var(--paper-accent)] group-hover:scale-110 transition-transform" />
      </div>

      {/* 纸页卡片 */}
      <div className="flex-1 min-w-0 pb-4 cursor-pointer" onClick={handleClick}>
        <div className="paper-card p-4 hover-lift group-hover:border-[var(--paper-accent-border)] transition-colors space-y-2">
          <h3 className="text-base font-bold paper-heading text-[var(--paper-text)] group-hover:text-[var(--paper-accent)] transition-colors line-clamp-2">
            {diary.title}
          </h3>

          {/* 完整保留心情 Emoji 与天气 Emoji */}
          {((diary.mood && diary.mood.length > 0) || (diary.weather && diary.weather.length > 0)) && (
            <div className="flex flex-wrap items-center gap-1.5 text-xs">
              {diary.mood?.map((m) => {
                const mood = getTagDisplay(m, 'mood')
                return (
                  <span key={`m-${m}`} className="paper-pill-active inline-flex items-center gap-1 px-2 py-0.5">
                    <span>{mood.icon}</span>
                    <span>{mood.text}</span>
                  </span>
                )
              })}
              {diary.weather?.map((w) => {
                const weather = getTagDisplay(w, 'weather')
                return (
                  <span key={`w-${w}`} className="paper-pill inline-flex items-center gap-1 px-2 py-0.5">
                    <span>{weather.icon}</span>
                    <span>{weather.text}</span>
                  </span>
                )
              })}
            </div>
          )}

          {showPreview && getContentPreview(diary.content) && (
            <div className="text-sm text-[var(--paper-text-secondary)] leading-relaxed">
              {getContentPreview(diary.content).split('\n').map((line, index) => (
                <div key={index} className="mb-1">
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
    </div>
  )
}
