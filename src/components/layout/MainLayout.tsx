'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { useSession } from 'next-auth/react'
import { EncryptionStatus } from '@/components/providers/EncryptionStatus'
import Header from './Header'
import BrowserUnlock from './BrowserUnlock'
import Sidebar from './Sidebar'
import {
  BookIcon,
  HomeIcon,
  MenuIcon,
  PlusIcon,
  TimelineIcon,
} from '@/components/ui/Icons'

interface MainLayoutProps {
  children: React.ReactNode
}

export default function MainLayout({ children }: MainLayoutProps) {
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const pathname = usePathname()

  // 检查是否为认证页面
  const isAuthPage = pathname?.startsWith('/auth/')
  const { status, data } = useSession()
  const router = useRouter()

  useEffect(() => {
    if (!isAuthPage && status === 'unauthenticated') router.replace('/auth/signin')
  }, [isAuthPage, status, router])

  if (!isAuthPage && status !== 'authenticated') return null
  if (!isAuthPage && data?.locked) return <BrowserUnlock />

  // 认证页面使用简洁布局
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

  return (
    <EncryptionStatus key={data?.user.id}>
      <div className="min-h-screen bg-[var(--paper-bg)] text-[var(--paper-text)] transition-colors-smooth">
        {/* 桌面端固定左侧边栏 + 移动端抽屉 */}
        <Sidebar isOpen={sidebarOpen} onClose={() => setSidebarOpen(false)} />

        {/* 主内容区域：仅在 lg+ 为 w-60 固定侧栏留出精确 240px 左边距，消除双重偏移 */}
        <div className="min-h-screen flex flex-col lg:pl-60">
          {/* 移动端单顶栏（桌面端由侧栏统一承担，不再重复显示顶栏） */}
          <Header />

          {/* 页面内容 */}
          <main className="flex-1 px-4 py-6 pb-24 sm:px-6 lg:px-10 lg:py-8 lg:pb-10 animate-fade-in">
            <div className="max-w-5xl mx-auto">
              {children}
            </div>
          </main>

          {/* 桌面端轻量页脚 */}
          <footer className="hidden lg:block border-t border-[var(--paper-border)] py-5 mt-auto">
            <div className="max-w-5xl mx-auto px-10 flex items-center justify-between text-xs text-[var(--paper-text-muted)]">
              <span>MyDiary · 用心记录生活的每一天</span>
              <span>安全私密 · 纸墨留痕</span>
            </div>
          </footer>
        </div>

        {/* 移动端底部原生导航栏（替代原双汉堡菜单，居中拇指热区直达写日记） */}
        <nav
          aria-label="移动端底部导航"
          className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-[var(--paper-surface)]/95 backdrop-blur-md border-t border-[var(--paper-border)] px-2 pt-1.5 pb-[max(0.625rem,env(safe-area-inset-bottom))]"
        >
          <div className="grid grid-cols-5 items-center max-w-lg mx-auto">
            <Link
              href="/dashboard"
              className={`flex flex-col items-center gap-1 py-1 text-xs transition-colors ${
                isDashboard ? 'text-[var(--paper-accent)] font-medium' : 'text-[var(--paper-text-muted)]'
              }`}
            >
              <HomeIcon className="w-5 h-5" />
              <span>概览</span>
            </Link>

            <Link
              href="/diary"
              className={`flex flex-col items-center gap-1 py-1 text-xs transition-colors ${
                isDiary ? 'text-[var(--paper-accent)] font-medium' : 'text-[var(--paper-text-muted)]'
              }`}
            >
              <BookIcon className="w-5 h-5" />
              <span>日记</span>
            </Link>

            <Link
              href="/diary/new"
              aria-label="写新日记"
              className="flex flex-col items-center justify-center -mt-5"
            >
              <span className="w-12 h-12 rounded-2xl bg-[var(--paper-accent)] text-[var(--paper-accent-fg)] shadow-md flex items-center justify-center active:scale-95 transition-transform">
                <PlusIcon className="w-6 h-6" />
              </span>
            </Link>

            <Link
              href="/timeline"
              className={`flex flex-col items-center gap-1 py-1 text-xs transition-colors ${
                isTimeline ? 'text-[var(--paper-accent)] font-medium' : 'text-[var(--paper-text-muted)]'
              }`}
            >
              <TimelineIcon className="w-5 h-5" />
              <span>时间轴</span>
            </Link>

            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className={`flex flex-col items-center gap-1 py-1 text-xs transition-colors cursor-pointer ${
                sidebarOpen ? 'text-[var(--paper-accent)] font-medium' : 'text-[var(--paper-text-muted)]'
              }`}
            >
              <MenuIcon className="w-5 h-5" />
              <span>更多</span>
            </button>
          </div>
        </nav>
      </div>
    </EncryptionStatus>
  )
}
