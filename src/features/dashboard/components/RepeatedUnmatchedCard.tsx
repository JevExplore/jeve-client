import { Button } from '@/common/components'
import { PATHS } from '@/router/paths'

import type { RepeatedUnmatched, UnmatchedAction } from '../types'
import DashboardCard from './DashboardCard'

const ACTION_LABEL: Record<UnmatchedAction, string> = {
  'assign-role': '역할 지정',
  'add-to-dictionary': '사전에 추가',
  'check-context': '문맥 확인',
}

/** 반복되는 미매칭 표기 — 같은 표기로 자주 나온 미매칭과 다음 행동 */
export default function RepeatedUnmatchedCard({ items }: { items: RepeatedUnmatched[] }) {
  const total = items.reduce((acc, item) => acc + item.count, 0)
  const max = Math.max(1, ...items.map((item) => item.count))

  return (
    <DashboardCard
      title="반복되는 미매칭 표기"
      description={`같은 표기로 묶인 ${total}건`}
      link={{ label: '검토 대기에서 보기', to: PATHS.ADMIN_REVIEW }}
      className="gap-1.5"
    >
      <ul>
        {items.map((item) => (
          <li
            key={`${item.typeLabel}:${item.alias}`}
            className="flex h-10.5 items-center gap-3 border-b border-divider last:border-b-0"
          >
            {/* 표기 칸 폭은 고정 (Solution Architect 정도까지 안 잘림). 남는 폭은 설명 칸이 가져감 */}
            <span className="w-48 shrink-0">
              <span className="inline-block max-w-full truncate rounded-sm bg-brand-subtle px-2 py-0.75 align-middle text-body-medium text-brand">
                {item.alias}
              </span>
            </span>
            <span className="w-14 shrink-0 text-small text-secondary">{item.typeLabel}</span>
            <span className="flex w-30 shrink-0 items-center gap-2">
              {/* 건수가 많을수록 길고 진한 막대 */}
              <span
                aria-hidden
                className="h-1.5 w-16 origin-left rounded-full bg-data-negative"
                style={{
                  transform: `scaleX(${item.count / max})`,
                  opacity: 0.25 + 0.75 * (item.count / max),
                }}
              />
              <span className="text-body-strong text-primary">{item.count}건</span>
            </span>
            <span className="min-w-0 flex-1 truncate text-body text-secondary">{item.hint}</span>
            {/* TODO: 검토 대기 화면이 나오면 각 행동을 연결 */}
            <Button
              size="small"
              variant={item.action === 'add-to-dictionary' ? 'tonal' : 'secondary'}
              className="w-24"
            >
              {ACTION_LABEL[item.action]}
            </Button>
          </li>
        ))}
        {items.length === 0 && (
          <li className="py-6 text-center text-body text-placeholder">
            반복되는 미매칭 표기가 없어요.
          </li>
        )}
      </ul>
    </DashboardCard>
  )
}
