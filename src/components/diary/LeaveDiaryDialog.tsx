import type { RefObject } from 'react'

interface Props {
  dialog: RefObject<HTMLDialogElement | null>
  decide: (discard: boolean) => void
  title?: string
}

export default function LeaveDiaryDialog({ dialog, decide, title = '日记尚未保存' }: Props) {
  return (
    <dialog
      ref={dialog}
      aria-labelledby="leave-title"
      aria-describedby="leave-message"
      onCancel={() => decide(false)}
      className="m-auto w-[calc(100%-2rem)] max-w-sm rounded-2xl border border-[var(--paper-border)] bg-[var(--paper-surface-elevated)] p-5 text-[var(--paper-text)] shadow-xl backdrop:bg-black/45"
    >
      <h2 id="leave-title" className="text-lg font-bold">{title}</h2>
      <p id="leave-message" className="mt-2 text-sm text-[var(--paper-text-secondary)]">现在离开会丢失未保存的修改。确定离开吗？</p>
      <div className="mt-6 grid grid-cols-2 gap-3 text-sm">
        <button type="button" className="paper-btn-primary py-3" onClick={() => decide(false)}>继续编辑</button>
        <button type="button" className="paper-btn-danger py-3" onClick={() => decide(true)}>放弃并离开</button>
      </div>
    </dialog>
  )
}
