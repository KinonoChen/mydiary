'use client'

import { useRouter } from 'next/navigation'
import { useSession } from 'next-auth/react'
import { FeatherIcon, PenIcon } from '@/components/ui/Icons'
import ZenSketch from '@/components/ui/ZenSketch'

export default function HomePage() {
  const router = useRouter()
  const { status } = useSession()

  return (
    <div className="py-10 sm:py-16 space-y-14">
      <section className="flex flex-col md:flex-row items-center justify-between gap-10 pb-12 border-b border-[var(--paper-border)]">
        <div className="space-y-5 max-w-lg text-center md:text-left">
          <div className="inline-flex items-center gap-2 text-xs text-[var(--paper-text-muted)]">
            <FeatherIcon className="w-4 h-4" />
            <span>私人加密手账 · 双因素保护</span>
          </div>

          <h1 className="text-4xl sm:text-5xl font-bold paper-heading tracking-tight text-[var(--paper-text)]">
            MyDiary
          </h1>

          <p className="text-base text-[var(--paper-text-secondary)] leading-relaxed">
            用心记录生活的每一天，让美好时光在一张安静的素笺上慢慢沉淀。
          </p>

          <div className="flex flex-wrap gap-3 justify-center md:justify-start pt-1">
            {status === 'authenticated' ? (
              <>
                <button
                  onClick={() => router.push('/dashboard')}
                  className="paper-btn-primary px-6 py-2.5 text-sm cursor-pointer"
                >
                  进入概览
                </button>
                <button
                  onClick={() => router.push('/diary/new')}
                  className="paper-btn-secondary inline-flex items-center gap-1.5 px-6 py-2.5 text-sm cursor-pointer"
                >
                  <PenIcon className="w-3.5 h-3.5" />
                  <span>写日记</span>
                </button>
              </>
            ) : (
              <>
                <button
                  onClick={() => router.push('/auth/signin')}
                  className="paper-btn-primary px-6 py-2.5 text-sm cursor-pointer"
                >
                  开始使用
                </button>
                <button
                  onClick={() => router.push('/auth/signup')}
                  className="paper-btn-secondary px-6 py-2.5 text-sm cursor-pointer"
                >
                  注册账号
                </button>
              </>
            )}
          </div>
        </div>

        <ZenSketch className="w-72 sm:w-80 h-auto shrink-0" />
      </section>

      <section className="grid sm:grid-cols-3 gap-8 text-sm">
        <div className="space-y-2">
          <h2 className="text-base font-bold paper-heading text-[var(--paper-text)]">素笺专注书写</h2>
          <p className="text-[var(--paper-text-secondary)] leading-relaxed">
            去掉多余边框与视觉噪音，自由记录心情、天气、标签与历史回补日期。
          </p>
        </div>
        <div className="space-y-2">
          <h2 className="text-base font-bold paper-heading text-[var(--paper-text)]">按月时光脉络</h2>
          <p className="text-[var(--paper-text-secondary)] leading-relaxed">
            时间主线与全文高亮搜索并行，几百篇过往记录随时翻阅检索。
          </p>
        </div>
        <div className="space-y-2">
          <h2 className="text-base font-bold paper-heading text-[var(--paper-text)]">私密加密守护</h2>
          <p className="text-[var(--paper-text-secondary)] leading-relaxed">
            标题正文双密钥加密、动态验证码与按标签页解锁，安心写下真实想法。
          </p>
        </div>
      </section>
    </div>
  )
}
