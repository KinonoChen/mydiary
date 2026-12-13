'use client'

import { useState } from 'react'
import { signOut, useSession } from 'next-auth/react'
import { LockIcon } from '@/components/ui/Icons'

export default function BrowserUnlock() {
  const { update } = useSession()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = event.currentTarget
    const code = new FormData(form).get('code')
    setBusy(true)
    setError('')
    try {
      const result = await fetch('/api/security/unlock', {
        method: 'POST', headers: { 'Content-Type': 'application/json', 'X-MyDiary': 'unlock' },
        body: JSON.stringify({ code })
      })
      if (result.ok) {
        const refreshed = await update()
        if (refreshed?.locked) setError('无法确认标签页状态，请刷新后重试。')
        return
      }
      if (result.status === 401) return window.location.replace('/auth/signin')
      setError(result.status === 429 ? '尝试次数过多，请等 5 分钟。'
        : result.status === 400 ? '验证码无效或已使用，请等待下一组动态码。' : '验证服务暂不可用，请稍后重试。')
      form.reset()
    } catch {
      setError('连接失败，请重试。')
    } finally {
      setBusy(false)
    }
  }
  return (
    <main className="min-h-screen grid place-items-center px-5 bg-[var(--paper-bg)] text-[var(--paper-text)]">
      <form onSubmit={submit} className="paper-popover w-full max-w-sm p-8 space-y-5 text-center">
        <div className="w-11 h-11 rounded-full bg-[var(--paper-ok-soft)] text-[var(--paper-pine)] mx-auto flex items-center justify-center">
          <LockIcon className="w-5 h-5" />
        </div>
        <h1 className="text-2xl font-bold paper-heading">解锁 MyDiary</h1>
        <label className="block text-sm text-[var(--paper-text-secondary)]">输入 Google Authenticator 中的 6 位动态码
          <input autoFocus required autoComplete="one-time-code" name="code" inputMode="numeric"
            maxLength={6} pattern="[0-9]{6}" placeholder="000000"
            className="paper-input block w-full mt-4 p-3 font-mono text-xl tracking-[.4em] text-center" />
        </label>
        {error && <p role="alert" className="text-sm text-[var(--paper-danger)]">{error}</p>}
        <button className="paper-btn-primary py-2.5 w-full cursor-pointer text-sm" disabled={busy}>
          {busy ? '验证中…' : '解锁'}
        </button>
        <button type="button" className="text-xs text-[var(--paper-text-secondary)] hover:text-[var(--paper-accent)] cursor-pointer"
          onClick={() => signOut({ callbackUrl: '/auth/signin' })}>退出登录或改用密码和恢复码</button>
      </form>
    </main>
  )
}
