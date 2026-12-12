'use client'

import { useEncryptionStatus } from '@/components/providers/EncryptionStatus'
import Link from 'next/link'
import { SearchIcon, SettingsIcon, ShieldCheckIcon } from '@/components/ui/Icons'
import ThemeToggle from '@/components/ui/ThemeToggle'

export default function Header() {
  const stats = useEncryptionStatus()
  const complete = stats && stats.total > 0 && stats.encrypted === stats.total
  const label = stats === undefined ? '检查中…' : !stats ? '状态未知' : !stats.total ? '暂无日记'
    : complete ? '已全部加密' : '已加密 ' + stats.encrypted + '/' + stats.total
  return (
    <header className="lg:hidden sticky top-0 z-30 bg-[var(--paper-bg-translucent)] backdrop-blur-md border-b border-[var(--paper-border)]">
      <div className="px-4 h-14 flex items-center justify-between gap-3">
        <Link href="/dashboard" className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-lg bg-[var(--paper-accent)] text-[var(--paper-accent-fg)] flex items-center justify-center font-bold text-sm paper-heading shrink-0">
            墨
          </div>
          <div className="min-w-0">
            <span className="text-base font-bold text-[var(--paper-text)] paper-heading block leading-tight">
              MyDiary
            </span>
            <span className={'flex items-center gap-1 text-xs leading-tight ' + (complete ? 'text-[var(--paper-ok)]' : 'text-[var(--paper-text-muted)]')}>
              {complete && <ShieldCheckIcon className="w-3 h-3 shrink-0" />}
              <span>{label}</span>
            </span>
          </div>
        </Link>

        <div className="flex items-center gap-2">
          <Link
            href="/search"
            aria-label="搜索日记"
            className="inline-flex items-center justify-center w-9 h-9 rounded-lg border border-[var(--paper-border)] bg-[var(--paper-surface)] text-[var(--paper-text-secondary)] hover:text-[var(--paper-text)] transition-colors"
          >
            <SearchIcon className="w-4 h-4" />
          </Link>
          <ThemeToggle className="w-9 h-9" />
          <Link
            href="/settings"
            aria-label="安全与设置"
            className="inline-flex items-center justify-center w-9 h-9 rounded-lg border border-[var(--paper-border)] bg-[var(--paper-surface)] text-[var(--paper-text-secondary)] hover:text-[var(--paper-text)] transition-colors"
          >
            <SettingsIcon className="w-4 h-4" />
          </Link>
        </div>
      </div>
    </header>
  )
}
