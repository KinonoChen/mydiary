'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { signOut, useSession } from 'next-auth/react'
import { useEncryptionStatus } from '@/components/providers/EncryptionStatus'
import { confirmDiaryLeave } from '@/lib/use-unsaved-diary'
import {
  FeatherIcon,
  LogoutIcon,
  PenIcon,
  SearchIcon,
  SettingsIcon,
  ShieldCheckIcon,
} from '@/components/ui/Icons'
import ThemeToggle from '@/components/ui/ThemeToggle'

const navItems = [
  { name: '概览', href: '/dashboard' },
  { name: '所有日记', href: '/diary' },
  { name: '时间主线', href: '/timeline' },
  { name: '标签', href: '/tags' },
]

export default function Header() {
  const pathname = usePathname()
  const { status } = useSession()
  const stats = useEncryptionStatus()
  const complete = stats && stats.total > 0 && stats.encrypted === stats.total
  const encryptionLabel = stats === undefined
    ? '检查中…'
    : !stats
      ? '状态未知'
      : !stats.total
        ? '暂无日记'
        : complete
          ? '已全部加密'
          : '已加密 ' + stats.encrypted + '/' + stats.total

  const isActive = (href: string) => {
    if (href === '/diary') {
      return pathname === '/diary' || (pathname?.startsWith('/diary/') && pathname !== '/diary/new')
    }
    return pathname === href || pathname?.startsWith(`${href}/`)
  }

  return (
    <header className="sticky top-0 z-30 bg-[var(--paper-bg-translucent)] backdrop-blur-md border-b border-[var(--paper-border)]">
      <div className="max-w-[920px] mx-auto px-5 sm:px-8 h-16 flex items-center justify-between gap-4">
        {/* 左侧：极细羽毛笔 + MyDiary + 轻柔加密状态 */}
        <Link
          href="/dashboard"
          className="inline-flex items-center gap-2 text-[var(--paper-text)] hover:opacity-85 transition-opacity shrink-0"
        >
          <FeatherIcon className="w-5 h-5 text-[var(--paper-text-secondary)] shrink-0" />
          <div className="leading-tight">
            <span className="text-base sm:text-lg font-bold paper-heading tracking-tight block leading-none">
              MyDiary
            </span>
            <span
              className={`inline-flex items-center gap-1 text-[11px] paper-num mt-0.5 leading-none ${
                complete ? 'text-[var(--paper-ok)]' : 'text-[var(--paper-text-muted)]'
              }`}
            >
              {complete && <ShieldCheckIcon className="w-3 h-3 shrink-0" />}
              <span>{encryptionLabel}</span>
            </span>
          </div>
        </Link>

        {/* 中间：桌面端极简文字导航 + 陶红细下划线 */}
        <nav aria-label="主导航" className="hidden md:flex items-center gap-6 lg:gap-8 h-full">
          {navItems.map((item) => {
            const active = isActive(item.href)
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`relative h-full inline-flex items-center text-sm transition-colors ${
                  active
                    ? 'text-[var(--paper-text)] font-medium'
                    : 'text-[var(--paper-text-secondary)] hover:text-[var(--paper-text)]'
                }`}
              >
                <span>{item.name}</span>
                {active && (
                  <span className="absolute bottom-0 inset-x-0 h-[2px] rounded-full bg-[var(--paper-accent)]" />
                )}
              </Link>
            )
          })}
        </nav>

        {/* 移动端使用底部导航的写作入口 */}
        <div className="flex items-center gap-1 sm:gap-1.5">
          {pathname !== '/diary/new' && (
            <Link
              href="/diary/new"
              aria-label="写新日记"
              title="写新日记"
              className="hidden md:inline-flex items-center justify-center rounded-full p-2 text-[var(--paper-text-secondary)] hover:bg-[var(--paper-surface-hover)] hover:text-[var(--paper-text)] transition-colors"
            >
              <PenIcon className="w-[18px] h-[18px]" />
            </Link>
          )}
          <Link
            href="/search"
            aria-label="搜索日记"
            title="搜索日记"
            className={`inline-flex items-center justify-center rounded-full p-2 transition-colors ${
              pathname === '/search'
                ? 'text-[var(--paper-accent)] bg-[var(--paper-accent-soft)]'
                : 'text-[var(--paper-text-secondary)] hover:bg-[var(--paper-surface-hover)] hover:text-[var(--paper-text)]'
            }`}
          >
            <SearchIcon className="w-[18px] h-[18px]" />
          </Link>

          <ThemeToggle />

          <Link
            href="/settings"
            aria-label="安全与设置"
            title="安全与设置"
            className={`inline-flex items-center justify-center rounded-full p-2 transition-colors ${
              pathname === '/settings'
                ? 'text-[var(--paper-accent)] bg-[var(--paper-accent-soft)]'
                : 'text-[var(--paper-text-secondary)] hover:bg-[var(--paper-surface-hover)] hover:text-[var(--paper-text)]'
            }`}
          >
            <SettingsIcon className="w-[18px] h-[18px]" />
          </Link>

          {status === 'authenticated' && (
            <button
              type="button"
              onClick={() => {
                if (confirmDiaryLeave()) void signOut({ callbackUrl: '/auth/signin' })
              }}
              aria-label="退出登录"
              title="退出登录"
              className="hidden md:inline-flex items-center justify-center rounded-full p-2 text-[var(--paper-text-muted)] hover:bg-[var(--paper-surface-hover)] hover:text-[var(--paper-danger)] transition-colors cursor-pointer"
            >
              <LogoutIcon className="w-[18px] h-[18px]" />
            </button>
          )}
        </div>
      </div>
    </header>
  )
}
