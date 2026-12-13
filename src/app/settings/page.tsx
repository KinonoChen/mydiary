'use client'

import { signOut, useSession } from 'next-auth/react'
import TimezoneSettings from '@/components/settings/TimezoneSettings'
import TwoFactorSettings from '@/components/settings/TwoFactorSettings'
import DiaryPrivacy from '@/components/settings/DiaryPrivacy'
import DeleteAccountSection from '@/components/settings/DeleteAccountSection'
import { LogoutIcon } from '@/components/ui/Icons'

export default function SettingsPage() {
  const { data: session } = useSession()

  if (!session) {
    return (
      <div className="max-w-3xl mx-auto py-12 text-center text-sm text-[var(--paper-text-muted)]">
        请登录后查看此页面
      </div>
    )
  }

  return (
    <div className="max-w-[720px] mx-auto">
      <div className="pb-6 border-b border-[var(--paper-border)]">
        <h1 className="text-2xl sm:text-3xl font-bold paper-heading text-[var(--paper-text)]">
          设置
        </h1>
        <p className="text-sm text-[var(--paper-text-secondary)] mt-1">
          管理你的安全验证、日记加密、个人偏好与账户信息
        </p>
      </div>

      <div className="divide-y divide-[var(--paper-border)]">
        <TwoFactorSettings />
        <DiaryPrivacy />
        <TimezoneSettings />

        {/* 账户信息 */}
        <section className="py-7 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <h3 className="text-lg font-bold paper-heading text-[var(--paper-text)]">
              账户信息
            </h3>
            <button
              type="button"
              onClick={() => signOut({ callbackUrl: '/auth/signin' })}
              className="paper-btn-secondary inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs cursor-pointer"
            >
              <LogoutIcon className="w-3.5 h-3.5" />
              <span>退出登录</span>
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 text-sm">
            <div>
              <div className="text-xs text-[var(--paper-text-muted)]">邮箱</div>
              <div className="mt-1 font-medium text-[var(--paper-text)] break-all">
                {session.user?.email}
              </div>
            </div>
            <div>
              <div className="text-xs text-[var(--paper-text-muted)]">用户名</div>
              <div className="mt-1 font-medium text-[var(--paper-text)]">
                {session.user?.name || '未设置'}
              </div>
            </div>
          </div>
        </section>

        <DeleteAccountSection userEmail={session.user?.email || ''} />
      </div>
    </div>
  )
}
