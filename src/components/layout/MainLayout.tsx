'use client'

import { useDiaryHistoryGuard } from '@/lib/use-unsaved-diary'
import { useEffect } from 'react'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { useSession } from 'next-auth/react'
import { EncryptionStatus } from '@/components/providers/EncryptionStatus'
import Header from './Header'
import BrowserUnlock from './BrowserUnlock'
import {
  BookIcon,
  HomeIcon,
  PlusIcon,
  TagIcon,
  TimelineIcon,
} from '@/components/ui/Icons'

interface MainLayoutProps {
  children: React.ReactNode
}

export default function MainLayout({ children }: MainLayoutProps) {
  useDiaryHistoryGuard()
  const pathname = usePathname()
  const isAuthPage = pathname?.startsWith('/auth/')
  const { status, data } = useSession()
  const router = useRouter()

  useEffect(() => {
    if (!isAuthPage && status === 'unauthenticated') router.replace('/auth/signin')
  }, [isAuthPage, status, router])

  if (!isAuthPage && status !== 'authenticated') return null
  if (!isAuthPage && data?.locked) return <BrowserUnlock />

  if (isAuthPage) {
    return (
      <div className="min-h-screen bg-[var(--paper-bg)] text-[var(--paper-text)]">
        {children}
      </div>
    )
  }

  const isDashboard = pathname === '/dashboard'
  const isDiary = pathname === '/diary' || (pathname?.startsWith('/diary/') && pathname !== '/diary/new')
  const isTimeline = pathname === '/timeline' || pathname?.startsWith('/timeline/')
  const isTags = pathname === '/tags'

  return (
    <EncryptionStatus key={data?.user.id}>
      <div className="min-h-screen flex flex-col bg-[var(--paper-bg)] text-[var(--paper-text)] transition-colors-smooth">
        <Header />

        {/* 整张连续素笺画布，去除了厚重侧栏与嵌套卡片 */}
        <main className="flex-1 w-full px-5 sm:px-8 py-7 sm:py-10 pb-24 md:pb-12 animate-fade-in">
          <div className="max-w-[920px] mx-auto">
            {children}
          </div>
        </main>

        <footer className="hidden md:block border-t border-[var(--paper-border)] py-6 mt-auto">
          <div className="max-w-[920px] mx-auto px-8 flex items-center justify-between text-xs text-[var(--paper-text-muted)]">
            <span>MyDiary · 用心记录生活的每一天</span>
            <span>安全私密 · 素笺留痕</span>
          </div>
        </footer>

        {/* 移动端极净底部 5 格导航 */}
        <nav
          aria-label="移动端底部导航"
          className="md:hidden fixed bottom-0 inset-x-0 z-30 bg-[var(--paper-bg-translucent)] backdrop-blur-md border-t border-[var(--paper-border)] px-3 pt-2 pb-[max(0.65rem,env(safe-area-inset-bottom))]"
        >
          <div className="grid grid-cols-5 items-center max-w-md mx-auto">
            <Link
              href="/dashboard"
              className={`flex flex-col items-center gap-1 py-0.5 text-xs transition-colors ${
                isDashboard ? 'text-[var(--paper-accent)] font-medium' : 'text-[var(--paper-text-muted)]'
              }`}
            >
              <HomeIcon className="w-[18px] h-[18px]" />
              <span>概览</span>
            </Link>

            <Link
              href="/diary"
              className={`flex flex-col items-center gap-1 py-0.5 text-xs transition-colors ${
                isDiary ? 'text-[var(--paper-accent)] font-medium' : 'text-[var(--paper-text-muted)]'
              }`}
            >
              <BookIcon className="w-[18px] h-[18px]" />
              <span>日记</span>
            </Link>

            <Link
              href="/diary/new"
              aria-label="写新日记"
              className="flex items-center justify-center"
            >
              <span className="w-11 h-11 rounded-full bg-[var(--paper-pine)] text-[var(--paper-pine-fg)] flex items-center justify-center shadow-sm active:scale-95 transition-transform">
                <PlusIcon className="w-5 h-5" />
              </span>
            </Link>

            <Link
              href="/timeline"
              className={`flex flex-col items-center gap-1 py-0.5 text-xs transition-colors ${
                isTimeline ? 'text-[var(--paper-accent)] font-medium' : 'text-[var(--paper-text-muted)]'
              }`}
            >
              <TimelineIcon className="w-[18px] h-[18px]" />
              <span>时间轴</span>
            </Link>

            <Link
              href="/tags"
              className={`flex flex-col items-center gap-1 py-0.5 text-xs transition-colors ${
                isTags ? 'text-[var(--paper-accent)] font-medium' : 'text-[var(--paper-text-muted)]'
              }`}
            >
              <TagIcon className="w-[18px] h-[18px]" />
              <span>标签</span>
            </Link>
          </div>
        </nav>
      </div>
    </EncryptionStatus>
  )
}
