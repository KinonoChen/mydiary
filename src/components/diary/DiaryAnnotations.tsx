'use client'

import { useEffect, useRef, useState } from 'react'
import type { Annotation } from '@/lib/diary-annotations'
import { getCurrentTimezone, isValidTimezone } from '@/lib/timezone-client'
import { formatDateTime } from '@/lib/utils'
import { confirmDiaryLeave, useUnsavedDiary } from '@/lib/use-unsaved-diary'
import { PenIcon } from '@/components/ui/Icons'
import LeaveDiaryDialog from './LeaveDiaryDialog'

const action = 'py-2 text-xs cursor-pointer text-[var(--paper-text-secondary)] hover:text-[var(--paper-accent)] disabled:opacity-50'

function intervalLabel(start: string, end: string, timeZone: string) {
  const format = new Intl.DateTimeFormat('sv-SE', { timeZone })
  const from = format.format(new Date(start))
  const to = format.format(new Date(end))
  if (to === from) return '当天'
  if (to < from) return '批注'
  const [y, m, d] = from.split('-').map(Number)
  const [year, month, day] = to.split('-').map(Number)
  const months = (year - y) * 12 + month - m - Number(day < d)
  if (months >= 12) return Math.floor(months / 12) + ' 年后'
  if (months > 0) return months + ' 个月后'
  return (Date.parse(to) - Date.parse(from)) / 86400000 + ' 天后'
}

async function checkResponse(response: Response) {
  if (response.ok) return
  const data = await response.json().catch(() => null)
  throw new Error(data?.error || (response.status === 401 ? '请先解锁日记。' : '批注操作失败，请稍后重试。'))
}

function Editor({ note, url, close }: {
  note?: Annotation
  url: string
  close: (saved?: Annotation) => void
}) {
  const [text, setText] = useState(note?.content ?? '')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const input = useRef<HTMLTextAreaElement>(null)
  const { markSaved, dialogProps } = useUnsavedDiary({ text })

  useEffect(() => {
    input.current?.focus({ preventScroll: true })
    input.current?.scrollIntoView({ block: 'center' })
  }, [])

  async function save() {
    if (busy || !text.trim()) return
    setBusy(true)
    setError('')
    try {
      const res = await fetch(url, {
        method: note ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: note?.id, updatedAt: note?.updatedAt, content: text }),
      })
      await checkResponse(res)
      const saved: Annotation = await res.json()
      markSaved()
      close(saved)
    } catch (err) {
      setError(err instanceof Error ? err.message : '保存失败，请重试。')
      setBusy(false)
    }
  }

  return (
    <form className="space-y-2" onSubmit={event => { event.preventDefault(); void save() }}>
      <textarea ref={input} aria-label="批注内容" rows={5} readOnly={busy}
        className="paper-input block w-full resize-y p-4 text-base leading-7"
        placeholder="重读这一天，想对那时的自己说些什么？"
        value={text} onChange={event => setText(event.target.value)} />
      {error && <p role="alert" className="text-sm text-[var(--paper-danger)]">{error}</p>}
      <div className="flex items-center justify-end gap-4">
        <span className="text-xs text-[var(--paper-text-muted)] mr-auto">加密保存</span>
        <button type="button" disabled={busy} className={action}
          onClick={() => confirmDiaryLeave(() => close())}>取消</button>
        <button type="submit" disabled={busy || !text.trim()}
          className="paper-btn-primary px-4 py-2 text-sm cursor-pointer disabled:opacity-50">
          {busy ? '保存中…' : '保存批注'}
        </button>
      </div>
      <LeaveDiaryDialog {...dialogProps} title="批注尚未保存" />
    </form>
  )
}

export default function DiaryAnnotations({ diaryId, diaryDate }: { diaryId: string; diaryDate: string }) {
  const url = '/api/diaries/' + diaryId + '/annotations'
  const [notes, setNotes] = useState<Annotation[] | null>(null)
  const [editing, setEditing] = useState<string | null>(null)
  const [deleting, setDeleting] = useState(false)
  const savedNote = useRef<string | null>(null)
  const [error, setError] = useState('')
  const [retry, setRetry] = useState(0)
  const zone = getCurrentTimezone()
  const timeZone = isValidTimezone(zone) ? zone : 'UTC'
  const disabled = editing !== null || deleting

  useEffect(() => {
    const controller = new AbortController()
    const { signal } = controller
    async function load() {
      try {
        const res = await fetch(url, { signal, cache: 'no-store' })
        await checkResponse(res)
        const data: Annotation[] = await res.json()
        if (signal.aborted) return
        setNotes(data)
        if (location.hash === '#annotate') setEditing('new')
      } catch (err) {
        if (!signal.aborted) setError(err instanceof Error ? err.message : '读取批注失败。')
      }
    }
    load()
    return () => controller.abort()
  }, [url, retry])

  useEffect(() => {
    if (!savedNote.current) return
    document.getElementById('annotation-' + savedNote.current)?.scrollIntoView({ block: 'nearest' })
    savedNote.current = null
  }, [notes])

  function close(saved?: Annotation) {
    if (saved) {
      savedNote.current = saved.id
      setNotes(items => editing === 'new' ? [...(items ?? []), saved]
        : (items ?? []).map(note => note.id === saved.id ? saved : note))
    }
    setEditing(null)
    if (location.hash === '#annotate') history.replaceState(history.state, '', location.pathname + location.search)
  }

  async function remove(note: Annotation) {
    if (!confirm('确定删除这条批注吗？删除后无法恢复。')) return
    setDeleting(true)
    setError('')
    try {
      const res = await fetch(url, {
        method: 'DELETE', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: note.id, updatedAt: note.updatedAt }),
      })
      await checkResponse(res)
      setNotes(items => items?.filter(item => item.id !== note.id) ?? [])
    } catch (err) {
      setError(err instanceof Error ? err.message : '删除失败，请重试。')
    } finally {
      setDeleting(false)
    }
  }

  return (
    <section id="annotate" aria-label="多年后的批注" className="border-t border-[var(--paper-border)] pt-6 space-y-5 scroll-mt-24 scroll-mb-24">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-lg font-bold paper-heading">多年后的批注</h2>
        {notes && !disabled && (
          <button type="button" onClick={() => { setError(''); setEditing('new') }}
            className="inline-flex items-center gap-1.5 py-2 text-sm text-[var(--paper-accent)] cursor-pointer">
            <PenIcon className="w-4 h-4" />写批注
          </button>
        )}
      </div>
      {error && (
        <div role="alert" className="text-sm text-[var(--paper-danger)]">
          {error}
          {!notes && <button type="button" className="underline ml-2 cursor-pointer"
            onClick={() => { setError(''); setRetry(n => n + 1) }}>重试</button>}
        </div>
      )}
      {!notes && !error && <p role="status" className="text-xs text-[var(--paper-text-muted)]">正在读取批注…</p>}
      {notes?.map(note => (
        <div key={note.id} id={'annotation-' + note.id}
          className="border-l-2 border-[var(--paper-accent-border)] pl-4 sm:pl-5 space-y-2 scroll-mt-20 scroll-mb-24">
          <div className="flex flex-wrap items-center gap-x-3 text-xs paper-num text-[var(--paper-text-muted)]">
            <span className="font-semibold text-[var(--paper-accent)]">{intervalLabel(diaryDate, note.createdAt, timeZone)}</span>
            <time dateTime={note.createdAt}>{formatDateTime(note.createdAt, true, timeZone)}</time>
            {note.updatedAt !== note.createdAt && <span title={formatDateTime(note.updatedAt, true, timeZone)}>已编辑</span>}
            {!disabled && (
              <div className="flex gap-3 ml-auto">
                <button type="button" className={action} aria-label="编辑批注"
                  onClick={() => { setError(''); setEditing(note.id) }}>编辑</button>
                <button type="button" className={action} aria-label="删除批注" onClick={() => remove(note)}>删除</button>
              </div>
            )}
          </div>
          {editing === note.id ? <Editor note={note} url={url} close={close} /> : (
            <p className="whitespace-pre-wrap [overflow-wrap:anywhere] text-[15px] sm:text-base leading-[1.9]">{note.content}</p>
          )}
        </div>
      ))}
      {editing === 'new' && <Editor url={url} close={close} />}
    </section>
  )
}
