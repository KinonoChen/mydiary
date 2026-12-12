'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { confirmDiaryLeave } from '@/lib/use-unsaved-diary'
import { signOut, useSession } from 'next-auth/react'
import {
  BookIcon,
  CloseIcon,
  HomeIcon,
  LogoutIcon,
  PenIcon,
  SearchIcon,
  SettingsIcon,
  ShieldCheckIcon,
  TagIcon,
  TimelineIcon,
} from '@/components/ui/Icons'
import ThemeToggle from '@/components/ui/ThemeToggle'

const navigation = [
  { name: '仪表板', href: '/dashboard', icon: HomeIcon, description: '数据概览' },
  { name: '所有日记', href: '/diary', icon: BookIcon, description: '浏览与筛选' },
  { name: '时间主线', href: '/timeline', icon: TimelineIcon, description: '按月回溯' },
  { name: '搜索', href: '/search', icon: SearchIcon, description: '全文与标签' },
  { name: '标签', href: '/tags', icon: TagIcon, description: '心情·天气·标签' },
  { name: '设置', href: '/settings', icon: SettingsIcon, description: '安全与偏好' },
]

interface SidebarProps {
  isOpen: boolean
  onClose: () => void
}

export default function Sidebar({ isOpen, onClose }: SidebarProps) {
  const pathname = usePathname()
  const { data: session } = useSession()

  const isRouteActive = (href: string) => {
    if (href === '/diary') {
      return pathname === '/diary' || (pathname?.startsWith('/diary/') && pathname !== '/diary/new')
    }
    return pathname === href || pathname?.startsWith(`${href}/`)
  }

  return (
    <>
      {/* 移动端遮罩 */}
      {isOpen && (
        <div
          className="fixed inset-0 bg-black/40 backdrop-blur-[2px] lg:hidden z-40 animate-fade-in"
          onClick={onClose}
        />
      )}

      {/* 桌面端固定左栏 / 移动端抽屉 */}
      <aside
        aria-label="主导航"
        className={`fixed inset-y-0 left-0 w-60 bg-[var(--paper-sidebar)] border-r border-[var(--paper-border)] flex flex-col justify-between z-50 lg:z-20 transform transition-transform duration-200 ease-out lg:translate-x-0 ${
          isOpen ? 'translate-x-0 shadow-2xl' : '-translate-x-full'
        }`}
      >
        <div className="flex flex-col min-h-0 flex-1">
          {/* 顶部刊头 */}
          <div className="flex items-center justify-between px-4 pt-5 pb-4">
            <Link
              href="/dashboard"
              onClick={onClose}
              className="flex items-center gap-2.5 group min-w-0"
            >
              <div className="w-9 h-9 rounded-lg bg-[var(--paper-accent)] text-[var(--paper-accent-fg)] flex items-center justify-center font-bold text-base paper-heading shadow-sm shrink-0">
                墨
              </div>
              <div className="min-w-0">
                <div className="text-base font-bold text-[var(--paper-text)] paper-heading leading-tight tracking-tight">
                  MyDiary
                </div>
                <div className="flex items-center gap-1 text-xs text-[var(--paper-ok)] leading-tight mt-0.5">
                  <ShieldCheckIcon className="w-3.5 h-3.5 shrink-0" />
                  <span>加密手账</span>
                </div>
              </div>
            </Link>

            <div className="flex items-center gap-1.5">
              <ThemeToggle className="w-8 h-8 !p-1.5" />
              <button
                type="button"
                onClick={onClose}
                aria-label="关闭菜单"
                className="lg:hidden inline-flex items-center justify-center w-8 h-8 rounded-lg border border-[var(--paper-border)] bg-[var(--paper-surface)] text-[var(--paper-text-secondary)] hover:text-[var(--paper-text)] cursor-pointer"
              >
                <CloseIcon className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* 写日记主入口 */}
          <div className="px-4 pb-4">
            <Link
              href="/diary/new"
              onClick={onClose}
              className="paper-btn-primary w-full py-2.5 px-3.5 text-sm flex items-center justify-center gap-2 shadow-sm"
            >
              <PenIcon className="w-4 h-4" />
              <span>写新日记</span>
            </Link>
          </div>

          {/* 主导航菜单 */}
          <nav className="flex-1 px-3 pb-4 space-y-1 overflow-y-auto custom-scrollbar">
            {navigation.map((item) => {
              const Icon = item.icon
              const active = isRouteActive(item.href)
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={onClose}
                  className={`group flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm transition-all ${
                    active
                      ? 'bg-[var(--paper-surface)] text-[var(--paper-text)] font-medium border border-[var(--paper-border)] shadow-[var(--paper-shadow-sm)]'
                      : 'text-[var(--paper-text-secondary)] border border-transparent hover:bg-[var(--paper-surface-hover)] hover:text-[var(--paper-text)]'
                  }`}
                >
                  <Icon
                    className={`w-4 h-4 shrink-0 transition-colors ${
                      active
                        ? 'text-[var(--paper-accent)]'
                        : 'text-[var(--paper-text-muted)] group-hover:text-[var(--paper-text-secondary)]'
                    }`}
                  />
                  <div className="min-w-0 flex-1">
                    <div className="leading-snug truncate">{item.name}</div>
                    <div className="text-xs text-[var(--paper-text-muted)] leading-tight truncate mt-0.5">
                      {item.description}
                    </div>
                  </div>
                  {active && (
                    <span className="w-1 h-4 rounded-full bg-[var(--paper-accent)] shrink-0" />
                  )}
                </Link>
              )
            })}
          </nav>
        </div>

        {/* 底部账户与退出登录 */}
        {session?.user && (
          <div className="border-t border-[var(--paper-border)] p-3.5">
            <div className="flex items-center gap-2.5 px-1">
              <div className="w-8 h-8 rounded-full bg-[var(--paper-accent-soft)] text-[var(--paper-accent)] flex items-center justify-center text-xs font-semibold overflow-hidden shrink-0">
                {session.user.image ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={session.user.image}
                    alt={session.user.name ?? 'User avatar'}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <span>{(session.user.name || session.user.email || 'U').slice(0, 1).toUpperCase()}</span>
                )}
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium text-[var(--paper-text)] truncate leading-tight">
                  {session.user.name || '用户'}
                </p>
                <p className="text-xs text-[var(--paper-text-muted)] truncate leading-tight mt-0.5">
                  {session.user.email}
                </p>
              </div>
              <button
                type="button"
                onClick={() => { if (confirmDiaryLeave()) void signOut({ callbackUrl: '/auth/signin' }) }}
                aria-label="退出登录"
                title="退出登录"
                className="inline-flex items-center justify-center w-8 h-8 rounded-lg border border-[var(--paper-border)] bg-[var(--paper-surface)] text-[var(--paper-text-muted)] hover:text-[var(--paper-danger)] hover:border-[var(--paper-danger-border)] transition-colors cursor-pointer shrink-0"
              >
                <LogoutIcon className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
      </aside>
    </>
  )
}
