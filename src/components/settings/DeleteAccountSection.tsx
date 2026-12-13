'use client'

import { useState } from 'react'
import { signOut } from 'next-auth/react'
import { useRouter } from 'next/navigation'

interface DeleteAccountSectionProps {
  userEmail: string
}

export default function DeleteAccountSection({ userEmail }: DeleteAccountSectionProps) {
  const [showConfirmDialog, setShowConfirmDialog] = useState(false)
  const [confirmText, setConfirmText] = useState('')
  const [isDeleting, setIsDeleting] = useState(false)
  const [error, setError] = useState('')
  const router = useRouter()

  const handleDeleteAccount = async () => {
    if (confirmText !== '删除我的账号') {
      setError('请输入正确的确认文字')
      return
    }

    setIsDeleting(true)
    setError('')

    try {
      const response = await fetch('/api/user/delete-account', {
        method: 'DELETE',
        headers: {
          'Content-Type': 'application/json',
        },
      })

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.error || '删除账号失败')
      }

      await signOut({
        redirect: false,
        callbackUrl: '/',
      })

      alert('账号已成功注销，所有数据已清除')
      router.push('/')
    } catch (err) {
      setError(err instanceof Error ? err.message : '删除账号失败，请重试')
    } finally {
      setIsDeleting(false)
    }
  }

  return (
    <>
      <section className="py-7 space-y-4">
        <h3 className="text-lg font-bold paper-heading text-[var(--paper-danger)]">危险区域</h3>

        <div className="border-l-2 border-[var(--paper-danger-border)] pl-4 space-y-2.5 text-sm text-[var(--paper-text-secondary)]">
          <h4 className="font-semibold text-[var(--paper-text)]">注销账号</h4>
          <p>注销账号将永久删除您的所有数据，包括：</p>
          <ul className="ml-4 list-disc space-y-1 text-xs text-[var(--paper-text-muted)]">
            <li>所有日记内容</li>
            <li>个人标签和设置</li>
            <li>账号信息</li>
            <li>登录会话</li>
          </ul>
          <p className="text-xs font-medium text-[var(--paper-danger)]">
            此操作不可撤销，请谨慎操作！
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowConfirmDialog(true)}
          className="paper-btn-danger px-5 py-2 text-xs sm:text-sm cursor-pointer"
        >
          注销账号
        </button>
      </section>

      {showConfirmDialog && (
        <div className="fixed inset-0 bg-black/45 backdrop-blur-[2px] flex items-center justify-center z-50 p-4">
          <div className="paper-popover p-6 sm:p-7 max-w-md w-full space-y-4">
            <h3 className="text-lg font-bold paper-heading text-[var(--paper-text)]">
              确认注销账号
            </h3>

            <div className="space-y-3 text-sm">
              <p className="text-[var(--paper-text-secondary)]">
                您即将注销账号 <strong className="text-[var(--paper-text)]">{userEmail}</strong>
              </p>

              <p className="text-[var(--paper-danger)] font-medium">
                此操作将永久删除您的所有数据，且无法恢复！
              </p>

              <div>
                <label className="block text-xs font-medium text-[var(--paper-text-secondary)] mb-2">
                  请输入 “删除我的账号” 来确认：
                </label>
                <input
                  type="text"
                  value={confirmText}
                  onChange={(e) => setConfirmText(e.target.value)}
                  className="paper-input w-full px-3 py-2 text-sm"
                  placeholder="删除我的账号"
                />
              </div>

              {error && <p className="text-xs text-[var(--paper-danger)]">{error}</p>}
            </div>

            <div className="flex gap-3 pt-2">
              <button
                type="button"
                onClick={() => {
                  setShowConfirmDialog(false)
                  setConfirmText('')
                  setError('')
                }}
                disabled={isDeleting}
                className="paper-btn-secondary flex-1 px-4 py-2 text-sm cursor-pointer"
              >
                取消
              </button>
              <button
                type="button"
                onClick={handleDeleteAccount}
                disabled={isDeleting || confirmText !== '删除我的账号'}
                className="flex-1 px-4 py-2 rounded-full bg-[var(--paper-danger)] hover:bg-[var(--paper-danger-hover)] disabled:opacity-45 text-white text-sm font-medium transition-colors cursor-pointer"
              >
                {isDeleting ? '删除中...' : '确认删除'}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  )
}
