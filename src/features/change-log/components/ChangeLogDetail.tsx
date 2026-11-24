import { Badge, Button, Icon, InfoRow } from '@/common/components'
import { useEscapeKey } from '@/common/hooks/useEscapeKey'
import { REVIEW_TYPE_LABEL } from '@/common/types/review'
import { cn } from '@/common/utils/cn'

import { canRevert } from '../hooks/useChangeLog'
import { CHANGE_ACTION_LABEL, type ChangeCode, type ChangeLogEntry } from '../types'

interface ChangeLogDetailProps {
  entry: ChangeLogEntry
  active: boolean
  onRevert: () => void
  onClose: () => void
}

const SOURCE_LABEL = { review: '검토', alias: '별칭 사전', master: '마스터 데이터' } as const

/** 변경 전 · 후 카드 — 이전은 흐리게, 이후는 네이비 테두리 */
function CodeCard({ code, emphasized }: { code: ChangeCode; emphasized: boolean }) {
  return (
    <div
      className={cn(
        'flex flex-col gap-0.75 rounded-control bg-surface px-3 py-2.5',
        emphasized ? 'border-thick border-focus' : 'border border-subtle',
      )}
    >
      <p className="flex min-w-0 items-center gap-1.5">
        {code.code && (
          <span
            className={cn('shrink-0 text-badge', emphasized ? 'text-placeholder' : 'text-disabled')}
          >
            {code.code}
          </span>
        )}
        <span
          className={cn(
            'truncate text-body-strong',
            emphasized ? 'text-primary' : 'text-placeholder',
          )}
        >
          {code.label}
        </span>
      </p>
      <p className="truncate text-small text-secondary">{code.note}</p>
    </div>
  )
}

/** Figma 처리 내역 Side Panel (236:3826) — 원문 · 변경 내용 · 처리 정보 · 되돌리기 */
export default function ChangeLogDetail({
  entry,
  active,
  onRevert,
  onClose,
}: ChangeLogDetailProps) {
  const { detail } = entry
  const revertible = canRevert(entry)
  const title = entry.prefix ? `${entry.prefix.split(' ')[0]} ${entry.target}` : entry.target

  useEscapeKey(active, onClose)

  return (
    <div className="flex h-full flex-col">
      <header className="flex flex-col gap-1 px-6 pt-6 pb-4">
        <div className="flex items-center gap-2">
          <h2 className="max-w-58 truncate text-title-panel text-primary">{title}</h2>
          <Badge tone="danger">{REVIEW_TYPE_LABEL[entry.type]}</Badge>
          <button
            type="button"
            aria-label="닫기"
            onClick={onClose}
            className="ml-auto flex rounded-xs text-icon-default transition-colors hover:text-icon-primary focus-visible:outline-2 focus-visible:outline-focus"
          >
            <Icon name="x" />
          </button>
        </div>
        <p className="truncate text-body text-secondary">
          {SOURCE_LABEL[entry.source]} · {entry.date} {entry.time} · {entry.actor}{' '}
          {CHANGE_ACTION_LABEL[entry.action]}
        </p>
      </header>

      <div className="flex min-h-0 flex-1 flex-col gap-4.5 overflow-y-auto px-6 pb-6">
        <section className="flex flex-col gap-2">
          <h3 className="text-body-strong text-primary">{detail.sourceLabel}</h3>
          <p className="rounded-control bg-subtle px-3 py-2.5 text-body-medium text-primary">
            {entry.target.replace(/^'|'$/g, '')}
          </p>
        </section>

        <section className="flex flex-col gap-2">
          <h3 className="text-body-strong text-primary">변경 내용</h3>
          {detail.before && <CodeCard code={detail.before} emphasized={false} />}
          {detail.after.map((code) => (
            <CodeCard key={`${code.code}-${code.label}`} code={code} emphasized />
          ))}
        </section>

        <section className="flex flex-col gap-2">
          <h3 className="text-body-strong text-primary">처리 정보</h3>
          <dl className="flex flex-col gap-2 rounded-control bg-subtle px-3.5 py-3">
            {detail.info.map((row) => (
              <InfoRow key={row.label} label={row.label} value={row.value} />
            ))}
          </dl>
        </section>
      </div>

      <footer className="flex flex-col items-center gap-2.5 border-t border-subtle px-6 pt-4 pb-5">
        <p className="text-small text-placeholder">
          {revertible
            ? detail.revertNote
            : entry.action === 'revert'
              ? '이미 되돌린 기록이에요.'
              : '마스터 데이터 추가는 되돌릴 수 없어요.'}
        </p>
        <Button variant="secondary" className="w-full" disabled={!revertible} onClick={onRevert}>
          되돌리기
        </Button>
      </footer>
    </div>
  )
}
