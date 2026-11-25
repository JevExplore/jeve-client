import { useEffect, useRef, type ReactNode } from 'react'

import { cn } from '@/common/utils/cn'

interface DialogProps {
  open: boolean
  onClose: () => void
  /** 제목 요소의 id (화면 읽기 도구가 대화상자 이름으로 읽음) */
  'aria-labelledby': string
  /** 본문 요소의 id */
  'aria-describedby'?: string
  children: ReactNode
  className?: string
  /** 대화상자 안쪽 상자의 클래스 — 여백 · 배치 · 최대 높이 (기본 p-6) */
  bodyClassName?: string
}

/**
 * 화면 가운데 띄우는 대화상자 (Figma Delete Dialog 227:3498 · 400px, 반경 16)
 * 브라우저 기본 <dialog>를 써서 포커스 가두기 · Esc 닫기 · 닫은 뒤 포커스 되돌리기를 그대로 씀
 * 열릴 때 포커스할 요소에는 data-autofocus (없으면 브라우저가 첫 포커스 가능 요소로)
 */
export default function Dialog({
  open,
  onClose,
  'aria-labelledby': labelledBy,
  'aria-describedby': describedBy,
  children,
  className,
  bodyClassName,
}: DialogProps) {
  const ref = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    const dialog = ref.current
    if (!dialog) return
    if (open && !dialog.open) {
      dialog.showModal()
      // React의 autoFocus는 처음 그려질 때 한 번뿐이라 (그땐 아직 닫혀 있음) 열릴 때마다 직접 포커스
      dialog.querySelector<HTMLElement>('[data-autofocus]')?.focus()
    }
    if (!open && dialog.open) dialog.close()
  }, [open])

  return (
    <dialog
      ref={ref}
      aria-labelledby={labelledBy}
      aria-describedby={describedBy}
      // Esc로 닫혀도 상태를 함께 바꿈
      onCancel={(event) => {
        event.preventDefault()
        onClose()
      }}
      // 바깥(막)을 누르면 닫기 — <dialog>에는 여백을 두지 않아서, 안쪽(여백 포함)을 누르면 target이 안쪽 요소라 걸러짐
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
      className={cn(
        'm-auto w-100 max-w-[calc(100vw-2rem)] rounded-lg bg-surface p-0 shadow-popover backdrop:bg-scrim',
        className,
      )}
    >
      <div className={cn('p-6', bodyClassName)}>{children}</div>
    </dialog>
  )
}
