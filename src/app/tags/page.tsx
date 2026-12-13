'use client'

import { useState, useEffect } from 'react'
import { useSession } from 'next-auth/react'
import { toast } from 'react-hot-toast'

interface Tag {
  id: string
  type: 'tag' | 'mood' | 'weather'
  value: string
  label: string | null
  icon: string | null
}

interface TagsData {
  tags: {
    default: string[]
    custom: Tag[]
  }
  moods: {
    default: { value: string; label: string }[]
    custom: Tag[]
  }
  weathers: {
    default: { value: string; label: string }[]
    custom: Tag[]
  }
}

export default function TagsPage() {
  const { data: session } = useSession()
  const [loading, setLoading] = useState(true)
  const [tagsData, setTagsData] = useState<TagsData | null>(null)

  const [newTag, setNewTag] = useState('')
  const [newMood, setNewMood] = useState({ label: '', icon: '' })
  const [newWeather, setNewWeather] = useState({ label: '', icon: '' })

  const [activeTab, setActiveTab] = useState<'tag' | 'mood' | 'weather'>('tag')
  const [isSubmitting, setIsSubmitting] = useState(false)

  useEffect(() => {
    const fetchTags = async () => {
      try {
        setLoading(true)
        const response = await fetch('/api/tags')

        if (!response.ok) {
          throw new Error('获取标签失败')
        }

        const data = await response.json()
        setTagsData(data)
      } catch (err) {
        console.error('获取标签数据失败:', err)
        toast.error('获取标签数据失败')
      } finally {
        setLoading(false)
      }
    }

    if (session) {
      fetchTags()
    }
  }, [session])

  const handleAddTag = async () => {
    if (!newTag.trim()) {
      toast.error('标签不能为空')
      return
    }

    try {
      setIsSubmitting(true)
      const response = await fetch('/api/tags', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ type: 'tag', value: newTag.trim() }),
      })

      if (!response.ok) {
        const data = await response.json()
        throw new Error(data.error || '添加标签失败')
      }

      const addedTag = await response.json()
      setTagsData((prev) =>
        prev
          ? { ...prev, tags: { ...prev.tags, custom: [addedTag, ...prev.tags.custom] } }
          : prev
      )
      setNewTag('')
      toast.success('标签添加成功')
    } catch (err) {
      console.error('添加标签失败:', err)
      toast.error(err instanceof Error ? err.message : '添加标签失败')
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleAddMood = async () => {
    if (!newMood.label.trim()) {
      toast.error('心情名称不能为空')
      return
    }

    try {
      setIsSubmitting(true)
      const response = await fetch('/api/tags', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          type: 'mood',
          value: newMood.label.trim(),
          label: newMood.label.trim(),
          icon: newMood.icon,
        }),
      })

      if (!response.ok) {
        const data = await response.json()
        throw new Error(data.error || '添加心情失败')
      }

      const addedMood = await response.json()
      setTagsData((prev) =>
        prev
          ? { ...prev, moods: { ...prev.moods, custom: [addedMood, ...prev.moods.custom] } }
          : prev
      )
      setNewMood({ label: '', icon: '' })
      toast.success('心情添加成功')
    } catch (err) {
      console.error('添加心情失败:', err)
      toast.error(err instanceof Error ? err.message : '添加心情失败')
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleAddWeather = async () => {
    if (!newWeather.label.trim()) {
      toast.error('天气名称不能为空')
      return
    }

    try {
      setIsSubmitting(true)
      const response = await fetch('/api/tags', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          type: 'weather',
          value: newWeather.label.trim(),
          label: newWeather.label.trim(),
          icon: newWeather.icon,
        }),
      })

      if (!response.ok) {
        const data = await response.json()
        throw new Error(data.error || '添加天气失败')
      }

      const addedWeather = await response.json()
      setTagsData((prev) =>
        prev
          ? { ...prev, weathers: { ...prev.weathers, custom: [addedWeather, ...prev.weathers.custom] } }
          : prev
      )
      setNewWeather({ label: '', icon: '' })
      toast.success('天气添加成功')
    } catch (err) {
      console.error('添加天气失败:', err)
      toast.error(err instanceof Error ? err.message : '添加天气失败')
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleDeleteTag = async (id: string, type: 'tag' | 'mood' | 'weather') => {
    if (!confirm('确定要删除这个标签吗？')) return

    try {
      const response = await fetch(`/api/tags/${id}`, { method: 'DELETE' })

      if (!response.ok) {
        const data = await response.json()
        throw new Error(data.error || '删除标签失败')
      }

      setTagsData((prev) => {
        if (!prev) return prev
        if (type === 'tag') {
          return { ...prev, tags: { ...prev.tags, custom: prev.tags.custom.filter((t) => t.id !== id) } }
        }
        if (type === 'mood') {
          return { ...prev, moods: { ...prev.moods, custom: prev.moods.custom.filter((m) => m.id !== id) } }
        }
        return { ...prev, weathers: { ...prev.weathers, custom: prev.weathers.custom.filter((w) => w.id !== id) } }
      })

      toast.success('删除成功')
    } catch (err) {
      console.error('删除标签失败:', err)
      toast.error(err instanceof Error ? err.message : '删除标签失败')
    }
  }

  const renderTagsTab = () => (
    <div className="space-y-8 pt-2">
      <div>
        <h3 className="text-sm font-medium text-[var(--paper-text-secondary)] mb-3">添加新标签</h3>
        <div className="flex items-center gap-4">
          <input
            type="text"
            value={newTag}
            onChange={(e) => setNewTag(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleAddTag()}
            placeholder="输入新标签名称..."
            className="paper-underline-input flex-1 py-2 text-sm"
          />
          <button
            type="button"
            onClick={handleAddTag}
            disabled={isSubmitting || !newTag.trim()}
            className="paper-btn-primary px-5 py-2 text-xs sm:text-sm cursor-pointer shrink-0"
          >
            添加
          </button>
        </div>
      </div>

      <div className="pt-2 border-t border-[var(--paper-border)]">
        <h4 className="text-xs paper-num text-[var(--paper-text-muted)] mb-4">
          已有标签（{tagsData?.tags.custom.length || 0}）
        </h4>
        {tagsData?.tags.custom.length ? (
          <div className="flex flex-wrap gap-2">
            {tagsData.tags.custom.map((tag) => (
              <span
                key={tag.id}
                className="paper-pill inline-flex items-center gap-2 px-3 py-1.5 text-sm"
              >
                <span>#{tag.value}</span>
                <button
                  type="button"
                  onClick={() => handleDeleteTag(tag.id, 'tag')}
                  aria-label={`删除标签 ${tag.value}`}
                  className="text-[var(--paper-text-muted)] hover:text-[var(--paper-danger)] transition-colors cursor-pointer"
                >
                  ×
                </button>
              </span>
            ))}
          </div>
        ) : (
          <p className="text-sm text-[var(--paper-text-muted)]">暂无自定义标签</p>
        )}
      </div>
    </div>
  )

  const renderMoodTab = () => (
    <div className="space-y-8 pt-2">
      <div className="space-y-4">
        <h3 className="text-sm font-medium text-[var(--paper-text-secondary)]">添加新心情</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
          <input
            type="text"
            value={newMood.label}
            onChange={(e) => setNewMood({ ...newMood, label: e.target.value })}
            placeholder="心情名称 (如: 兴奋)"
            className="paper-underline-input py-2 text-sm"
          />
          <input
            type="text"
            value={newMood.icon}
            onChange={(e) => setNewMood({ ...newMood, icon: e.target.value })}
            placeholder="Emoji 图标 (如: 🤩)"
            className="paper-underline-input py-2 text-sm"
          />
        </div>
        <div>
          <button
            type="button"
            onClick={handleAddMood}
            disabled={isSubmitting || !newMood.label.trim()}
            className="paper-btn-primary px-5 py-2 text-xs sm:text-sm cursor-pointer"
          >
            添加心情
          </button>
        </div>
      </div>

      <div className="pt-2 border-t border-[var(--paper-border)]">
        <h4 className="text-xs paper-num text-[var(--paper-text-muted)] mb-3">
          已有心情（{tagsData?.moods.custom.length || 0}）
        </h4>
        {tagsData?.moods.custom.length ? (
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-x-6 gap-y-1">
            {tagsData.moods.custom.map((mood) => (
              <div
                key={mood.id}
                className="flex items-center justify-between py-2.5 border-b border-[var(--paper-border)] text-sm"
              >
                <span className="inline-flex items-center gap-2 text-[var(--paper-text)]">
                  <span>{mood.icon}</span>
                  <span>{mood.label || mood.value}</span>
                </span>
                <button
                  type="button"
                  onClick={() => handleDeleteTag(mood.id, 'mood')}
                  aria-label={`删除心情 ${mood.label || mood.value}`}
                  className="text-[var(--paper-text-muted)] hover:text-[var(--paper-danger)] transition-colors cursor-pointer px-1"
                >
                  ×
                </button>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-sm text-[var(--paper-text-muted)]">暂无自定义心情</p>
        )}
      </div>
    </div>
  )

  const renderWeatherTab = () => (
    <div className="space-y-8 pt-2">
      <div className="space-y-4">
        <h3 className="text-sm font-medium text-[var(--paper-text-secondary)]">添加新天气</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
          <input
            type="text"
            value={newWeather.label}
            onChange={(e) => setNewWeather({ ...newWeather, label: e.target.value })}
            placeholder="天气名称 (如: 雾天)"
            className="paper-underline-input py-2 text-sm"
          />
          <input
            type="text"
            value={newWeather.icon}
            onChange={(e) => setNewWeather({ ...newWeather, icon: e.target.value })}
            placeholder="Emoji 图标 (如: 🌫️)"
            className="paper-underline-input py-2 text-sm"
          />
        </div>
        <div>
          <button
            type="button"
            onClick={handleAddWeather}
            disabled={isSubmitting || !newWeather.label.trim()}
            className="paper-btn-primary px-5 py-2 text-xs sm:text-sm cursor-pointer"
          >
            添加天气
          </button>
        </div>
      </div>

      <div className="pt-2 border-t border-[var(--paper-border)]">
        <h4 className="text-xs paper-num text-[var(--paper-text-muted)] mb-3">
          已有天气（{tagsData?.weathers.custom.length || 0}）
        </h4>
        {tagsData?.weathers.custom.length ? (
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-x-6 gap-y-1">
            {tagsData.weathers.custom.map((weather) => (
              <div
                key={weather.id}
                className="flex items-center justify-between py-2.5 border-b border-[var(--paper-border)] text-sm"
              >
                <span className="inline-flex items-center gap-2 text-[var(--paper-text)]">
                  <span>{weather.icon}</span>
                  <span>{weather.label || weather.value}</span>
                </span>
                <button
                  type="button"
                  onClick={() => handleDeleteTag(weather.id, 'weather')}
                  aria-label={`删除天气 ${weather.label || weather.value}`}
                  className="text-[var(--paper-text-muted)] hover:text-[var(--paper-danger)] transition-colors cursor-pointer px-1"
                >
                  ×
                </button>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-sm text-[var(--paper-text-muted)]">暂无自定义天气</p>
        )}
      </div>
    </div>
  )

  if (!session) {
    return (
      <div className="max-w-3xl mx-auto py-12 text-center text-sm text-[var(--paper-text-muted)]">
        请登录后查看此页面
      </div>
    )
  }

  return (
    <div className="max-w-[760px] mx-auto space-y-6">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold paper-heading text-[var(--paper-text)]">
          标签管理
        </h1>
        <p className="text-sm text-[var(--paper-text-secondary)] mt-1">
          自定义你的日记标签、心情表情与天气图标
        </p>
      </div>

      {loading ? (
        <div className="text-center py-12 text-sm text-[var(--paper-text-muted)]">加载中...</div>
      ) : (
        <>
          {/* 与顶部导航一致的细下划线分段栏 */}
          <div className="flex items-center gap-8 border-b border-[var(--paper-border)]">
            {[
              { id: 'tag' as const, label: '标签', count: tagsData?.tags.custom.length || 0 },
              { id: 'mood' as const, label: '心情', count: tagsData?.moods.custom.length || 0 },
              { id: 'weather' as const, label: '天气', count: tagsData?.weathers.custom.length || 0 },
            ].map((tab) => {
              const active = activeTab === tab.id
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`relative pb-3 text-sm transition-colors cursor-pointer inline-flex items-baseline gap-1.5 ${
                    active
                      ? 'text-[var(--paper-text)] font-medium'
                      : 'text-[var(--paper-text-muted)] hover:text-[var(--paper-text)]'
                  }`}
                >
                  <span>{tab.label}</span>
                  <span className="text-xs paper-num opacity-70">{tab.count}</span>
                  {active && (
                    <span className="absolute bottom-0 inset-x-0 h-[2px] rounded-full bg-[var(--paper-accent)]" />
                  )}
                </button>
              )
            })}
          </div>

          <div>
            {activeTab === 'tag' && renderTagsTab()}
            {activeTab === 'mood' && renderMoodTab()}
            {activeTab === 'weather' && renderWeatherTab()}
          </div>
        </>
      )}
    </div>
  )
}
