'use client'

import { useEffect, useRef, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import toast from 'react-hot-toast'
import { ShuffleIcon } from '@/components/ui/Icons'
import { useEncryptionStatus } from '@/components/providers/EncryptionStatus'
import { confirmDiaryLeave } from '@/lib/use-unsaved-diary'

export default function RandomDiaryButton({ currentId }: { currentId?: string }) {
  const router = useRouter()
  const counts = useEncryptionStatus()
  const [pending, startTransition] = useTransition()
  const request = useRef<AbortController | null>(null)

  useEffect(() => () => request.current?.abort(), [currentId])

  if (currentId && counts && counts.total <= 1) return null

  function turnPage() {
    startTransition(async () => {
      const controller = new AbortController()
      request.current = controller
      const { signal } = controller
      try {
        const query = currentId ? '?exclude=' + encodeURIComponent(currentId) : ''
        const res = await fetch('/api/diaries/random' + query, { signal, cache: 'no-store' })
        if (!res.ok) throw new Error()
        const { id } = await res.json()
        if (signal.aborted) return
        if (!id) {
          toast(currentId ? '暂时没有其他日记可翻。' : '还没有日记，先写下第一篇吧。')
          return
        }
        // 确定有下一篇才询问是否放弃未保存的批注。
        confirmDiaryLeave(() => router.push('/diary/' + encodeURIComponent(id)))
      } catch {
        if (!signal.aborted) toast.error('翻页失败，请稍后重试。')
      }
    })
  }

  return (
    <button type="button" disabled={pending} aria-busy={pending} onClick={turnPage}
      className={`paper-btn-secondary inline-flex items-center justify-center gap-2 whitespace-nowrap text-sm cursor-pointer ${
        currentId ? 'px-4 py-2' : 'px-5 py-2.5'
      }`}>
      <ShuffleIcon className="h-4 w-4" />
      {pending ? '翻页中…' : currentId ? '再翻一页' : '随机翻一页'}
    </button>
  )
}
