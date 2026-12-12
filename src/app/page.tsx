'use client'

import { useRouter } from 'next/navigation'
import { useSession } from 'next-auth/react'
import { PenIcon, SearchIcon, ShieldCheckIcon, TagIcon } from '@/components/ui/Icons'

export default function HomePage() {
  const router = useRouter()
  const { status } = useSession()

  const features = [
    {
      icon: PenIcon,
      title: '沉浸纸面书写',
      description: '去繁就简的宣纸阅读与写作体验，支持日期回补、心情与天气记录。',
    },
    {
      icon: SearchIcon,
      title: '快速时光检索',
      description: '支持关键词高亮、标签与时间范围组合筛选，随时翻阅过往片段。',
    },
    {
      icon: TagIcon,
      title: '自由标签分类',
      description: '自定义标签、心情与天气图标，用清晰脉络收纳日常生活的每个主题。',
    },
  ]

  return (
    <div className="py-10 sm:py-16 space-y-16">
      <section className="text-center max-w-2xl mx-auto space-y-6">
        <div className="w-16 h-16 rounded-2xl bg-[var(--paper-accent)] text-[var(--paper-accent-fg)] flex items-center justify-center mx-auto text-3xl font-bold paper-heading shadow-sm">
          墨
        </div>

        <div className="inline-flex items-center gap-1.5 px-3 py-1 text-xs font-medium paper-badge-ok">
          <ShieldCheckIcon className="w-3.5 h-3.5" />
          <span>私人加密手账 · 双因素保护</span>
        </div>

        <h1 className="text-4xl sm:text-5xl font-bold paper-heading tracking-tight text-[var(--paper-text)]">
          MyDiary
        </h1>

        <p className="text-base sm:text-lg text-[var(--paper-text-secondary)] leading-relaxed">
          用心记录生活的每一天，让美好时光以纸墨的方式安静留存
        </p>

        <div className="flex flex-col sm:flex-row gap-3 justify-center pt-2">
          {status === 'authenticated' ? (
            <>
              <button
                onClick={() => router.push('/dashboard')}
                className="paper-btn-primary px-7 py-3 text-sm cursor-pointer"
              >
                进入仪表板
              </button>
              <button
                onClick={() => router.push('/diary/new')}
                className="paper-btn-secondary px-7 py-3 text-sm cursor-pointer"
              >
                写新日记
              </button>
            </>
          ) : (
            <>
              <button
                onClick={() => router.push('/auth/signin')}
                className="paper-btn-primary px-7 py-3 text-sm cursor-pointer"
              >
                开始使用
              </button>
              <button
                onClick={() => router.push('/auth/signup')}
                className="paper-btn-secondary px-7 py-3 text-sm cursor-pointer"
              >
                注册账号
              </button>
            </>
          )}
        </div>
      </section>

      <section className="grid md:grid-cols-3 gap-5">
        {features.map((feature) => {
          const Icon = feature.icon
          return (
            <div key={feature.title} className="paper-card p-6 space-y-3 hover-lift">
              <div className="w-10 h-10 rounded-lg bg-[var(--paper-accent-soft)] text-[var(--paper-accent)] flex items-center justify-center">
                <Icon className="w-5 h-5" />
              </div>
              <h2 className="text-lg font-bold paper-heading text-[var(--paper-text)]">
                {feature.title}
              </h2>
              <p className="text-sm text-[var(--paper-text-secondary)] leading-relaxed">
                {feature.description}
              </p>
            </div>
          )
        })}
      </section>
    </div>
  )
}
