import { useId } from 'react'

import { Button, Dialog } from '@/common/components'

import type { QuestionRecord } from '../types'

interface DeleteQuestionDialogProps {
  /** 지우려는 질문 (없으면 닫힘) */
  record: QuestionRecord | null
  onConfirm: () => void
  onClose: () => void
}

/** Figma User1 / Home – 삭제 확인 (227:3498) */
export default function DeleteQuestionDialog({
  record,
  onConfirm,
  onClose,
}: DeleteQuestionDialogProps) {
  const titleId = useId()
  const bodyId = useId()

  return (
    <Dialog
      open={record !== null}
      onClose={onClose}
      aria-labelledby={titleId}
      aria-describedby={bodyId}
    >
      <div className="flex flex-col gap-2">
        <h2 id={titleId} className="truncate text-title-panel text-primary">
          질문을 삭제할까요?
        </h2>
        <p id={bodyId} className="text-body text-secondary">
          &apos;{record?.title}&apos; 질문과 검색 결과가 기록에서 지워져요. 삭제하면 되돌릴 수
          없어요.
        </p>
        <div className="flex items-start gap-2.5 pt-4">
          {/* 되돌릴 수 없는 일이라 취소에 먼저 포커스 */}
          <Button variant="secondary" className="flex-1" onClick={onClose} data-autofocus>
            취소
          </Button>
          <Button className="flex-1" onClick={onConfirm}>
            삭제
          </Button>
        </div>
      </div>
    </Dialog>
  )
}
