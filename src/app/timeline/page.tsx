'use client'

import { useState, useEffect, useMemo } from 'react'
import { useSession } from 'next-auth/react'
import TimelineContainer from '@/components/timeline/TimelineContainer'
import TimelineNavigation from '@/components/timeline/TimelineNavigation'
import { getCurrentTimezone, formatTimezoneYearMonth } from '@/lib/timezone-client'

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
  mood: string[] | null
  weather: string[] | null
  createdAt: string
  updatedAt: string
}

export default function TimelinePage() {
  const { data: session } = useSession()
  const [diaries, setDiaries] = useState<Diary[]>([])
  const [visibleCount, setVisibleCount] = useState(50)
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState('')
  const [searchQuery, setSearchQuery] = useState('')
  const [currentMonth, setCurrentMonth] = useState('')
  const [jump, setJump] = useState(0)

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

  useEffect(() => {
    const controller = new AbortController()
    const { signal } = controller
    setIsLoading(true)
    setError('')
    setDiaries([])
    setCurrentMonth('')
    setVisibleCount(50)
    const timer = setTimeout(async () => {
      try {
        const response = await fetch('/api/diaries/timeline', {
          method: 'POST', signal,
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ query: searchQuery }),
        })
        if (!response.ok) throw new Error('获取时间主线失败')
        const { data } = await response.json()
        if (!signal.aborted) setDiaries(data)
      } catch {
        if (!signal.aborted) setError('无法加载时间主线，请重试。')
      } finally {
        if (!signal.aborted) setIsLoading(false)
      }
    }, searchQuery ? 300 : 0)
    return () => {
      clearTimeout(timer)
      controller.abort()
    }
  }, [searchQuery, session?.user.id])

  const getTagDisplay = (value: string, type: 'mood' | 'weather' | 'tag'): { text: string; icon?: string } => {
    if (type === 'mood') {
      const customMood = userMoods.find((m) => m.value === value || m.label === value)
      if (customMood) {
        return { text: customMood.label || customMood.value, icon: customMood.icon || '😐' }
      }
      return { text: value, icon: '😐' }
    } else if (type === 'weather') {
      const customWeather = userWeathers.find((w) => w.value === value || w.label === value)
      if (customWeather) {
        return { text: customWeather.label || customWeather.value, icon: customWeather.icon || '🌤️' }
      }
      return { text: value, icon: '🌤️' }
    } else {
      return { text: value }
    }
  }

  const months = useMemo(() => {
    const timezone = getCurrentTimezone()
    const ends = new Map<string, number>()
    diaries.forEach((diary, index) => {
      ends.set(formatTimezoneYearMonth(new Date(diary.createdAt), timezone), index + 1)
    })
    return ends
  }, [diaries])

  const handleMonthSelect = (month: string) => {
    setVisibleCount(count => Math.max(count, months.get(month) ?? 0))
    setCurrentMonth(month)
    setJump(n => n + 1)
  }

  useEffect(() => {
    if (!currentMonth) return
    const frame = requestAnimationFrame(() => {
      const target = document.querySelector('[data-month="' + currentMonth + '"]')
      const nav = document.querySelector('[data-timeline-nav]')
      if (!target || !nav) return
      const offset = parseFloat(getComputedStyle(nav).top) + nav.getBoundingClientRect().height + 12
      window.scrollTo({ top: target.getBoundingClientRect().top + window.scrollY - offset, behavior: 'smooth' })
    })
    return () => cancelAnimationFrame(frame)
  }, [currentMonth, jump])

  // 不在月份中途截断，确保每月的篇数和字数准确。
  const end = Array.from(months.values()).find(count => count >= visibleCount) ?? diaries.length

  if (!session) {
    return (
      <div className="max-w-3xl mx-auto py-12 text-center text-sm text-[var(--paper-text-muted)]">
        请登录后查看此页面
      </div>
    )
  }

  return (
    <div className="max-w-[760px] mx-auto">
      <TimelineNavigation
        availableMonths={Array.from(months.keys())}
        currentMonth={currentMonth}
        onMonthSelect={handleMonthSelect}
        onSearch={setSearchQuery}
        searchQuery={searchQuery}
        totalCount={diaries.length}
      />

      <div>
        {error ? (
          <div className="paper-alert-error p-4 text-sm">{error}</div>
        ) : !isLoading && searchQuery.trim() && !diaries.length ? (
          <p className="py-16 text-center text-sm text-[var(--paper-text-muted)]">
            未找到匹配的日记，请更换关键词。
          </p>
        ) : (
          <TimelineContainer
            diaries={diaries.slice(0, end)}
            targetMonth={currentMonth}
            jump={jump}
            getTagDisplay={getTagDisplay}
            showPreview={true}
            isLoading={isLoading}
            onLoadMore={() => setVisibleCount(end + 50)}
            hasMore={end < diaries.length}
          />
        )}
      </div>
    </div>
  )
}
