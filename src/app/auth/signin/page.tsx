'use client'

import { Suspense, useState, useEffect } from 'react'
import { signIn } from 'next-auth/react'
import { useRouter, useSearchParams } from 'next/navigation'
import Link from 'next/link'
import ThemeToggle from '@/components/ui/ThemeToggle'
import { FeatherIcon } from '@/components/ui/Icons'

export default function SignInPage() {
  return <Suspense fallback={null}><SignInContent /></Suspense>
}

function SignInContent() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [challenge, setChallenge] = useState(false)
  const [code, setCode] = useState('')
  const [recovery, setRecovery] = useState(false)
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState('')
  const [successMessage, setSuccessMessage] = useState('')
  const router = useRouter()
  const searchParams = useSearchParams()

  useEffect(() => {
    const message = searchParams.get('message')
    if (message) {
      setSuccessMessage(message)
    }
  }, [searchParams])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setIsLoading(true)
    setError('')
    setSuccessMessage('')

    try {
      const result = await signIn('credentials', {
        email,
        password,
        code: challenge ? code : '',
        redirect: false,
      })

      if (result?.error === 'MFA_REQUIRED') {
        setChallenge(true)
      } else if (challenge && (!result?.ok || result.error)) {
        setCode('')
        setError('验证码无效或已使用，请换一组再试。尝试过多时请等待 5 分钟。')
      } else if (!result?.ok || result.error) {
        setError('登录失败，请核对邮箱和密码。尝试过多时请稍后再试。')
      } else {
        router.replace(recovery ? '/settings' : '/dashboard')
      }
    } catch {
      setError('登录失败，请重试')
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-[var(--paper-bg)] py-12 px-4 sm:px-6 relative">
      <div className="fixed top-4 right-4">
        <ThemeToggle />
      </div>

      <div className="paper-popover max-w-md w-full p-7 sm:p-9 space-y-6">
        <div className="text-center space-y-2.5">
          <div className="inline-flex items-center justify-center gap-2 text-[var(--paper-text)]">
            <FeatherIcon className="w-5 h-5 text-[var(--paper-pine)]" />
            <span className="text-base font-bold paper-heading tracking-tight">MyDiary</span>
          </div>
          <h2 className="text-2xl font-bold paper-heading text-[var(--paper-text)]">
            {challenge ? '双重验证' : '登录到 MyDiary'}
          </h2>
          <p className="text-sm text-[var(--paper-text-secondary)]">
            {challenge ? email : '记录生活的美好时光'}
          </p>
        </div>

        <form className="space-y-5" onSubmit={handleSubmit}>
          {challenge ? (
            <div className="space-y-4">
              <label htmlFor="code" className="block text-sm text-[var(--paper-text-secondary)]">
                {recovery ? '输入一个未使用的恢复码' : '输入 Google Authenticator 中的 6 位动态码'}
              </label>
              <input
                id="code"
                autoFocus
                required
                autoComplete="one-time-code"
                inputMode={recovery ? 'text' : 'numeric'}
                maxLength={recovery ? 30 : 6}
                pattern={recovery ? undefined : '[0-9]{6}'}
                value={code}
                onChange={(e) => setCode(e.target.value)}
                className="paper-input w-full p-3 text-center font-mono text-lg tracking-wider"
                placeholder={recovery ? 'XXXX-XXXX-XXXX-XXXX-XXXX' : '000000'}
              />
              <div className="flex justify-between text-xs text-[var(--paper-accent)]">
                <button
                  type="button"
                  disabled={isLoading}
                  className="hover:underline cursor-pointer"
                  onClick={() => {
                    setRecovery(!recovery)
                    setCode('')
                    setError('')
                  }}
                >
                  {recovery ? '使用动态码' : '使用恢复码'}
                </button>
                <button
                  type="button"
                  disabled={isLoading}
                  className="hover:underline cursor-pointer"
                  onClick={() => {
                    setChallenge(false)
                    setRecovery(false)
                    setPassword('')
                    setCode('')
                    setError('')
                  }}
                >
                  返回登录
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <div>
                <label
                  htmlFor="email"
                  className="block text-xs font-medium text-[var(--paper-text-secondary)] mb-1.5"
                >
                  邮箱地址
                </label>
                <input
                  id="email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="paper-input w-full px-3.5 py-2.5 text-sm"
                  placeholder="输入你的邮箱"
                />
              </div>

              <div>
                <label
                  htmlFor="password"
                  className="block text-xs font-medium text-[var(--paper-text-secondary)] mb-1.5"
                >
                  密码
                </label>
                <input
                  id="password"
                  name="password"
                  type="password"
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="paper-input w-full px-3.5 py-2.5 text-sm"
                  placeholder="输入你的密码"
                />
              </div>
            </div>
          )}

          {successMessage && (
            <div className="paper-alert-ok px-3.5 py-2.5 text-xs">
              {successMessage}
            </div>
          )}

          {error && (
            <div role="alert" className="paper-alert-error px-3.5 py-2.5 text-xs">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={isLoading}
            className="paper-btn-primary w-full py-2.5 px-4 text-sm cursor-pointer"
          >
            {isLoading ? '登录中...' : challenge ? '验证并登录' : '登录'}
          </button>

          <div className="text-center space-y-2 pt-2 border-t border-[var(--paper-border)]">
            <p className="text-xs text-[var(--paper-text-secondary)]">
              还没有账号？{' '}
              <Link href="/auth/signup" className="font-medium text-[var(--paper-accent)] hover:underline">
                立即注册
              </Link>
            </p>
            <p className="text-xs text-[var(--paper-text-muted)]">
              注册需要邀请码，请联系管理员获取
            </p>
          </div>
        </form>
      </div>
    </div>
  )
}
