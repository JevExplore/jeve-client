import { Badge, Button } from '@/common/components'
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
      <ul className="@container">
        {items.map((item) => (
          <li
            key={`${item.typeLabel}:${item.alias}`}
            // 종류 · 막대+건수 · 버튼은 고정 폭, 남는 폭은 표기와 설명이 반씩. 막대+건수 칸을 넓혀 시작점을 왼쪽으로 당김
            // 카드가 600px보다 좁으면 막대+건수 칸을 120px로 줄여 버튼이 넘치지 않게
            className="grid h-10.5 grid-cols-[3.5rem_minmax(150px,1fr)_7.5rem_minmax(0,1fr)_6rem] items-center gap-3 border-b border-divider last:border-b-0 @min-[600px]:grid-cols-[3.5rem_minmax(150px,1fr)_11.25rem_minmax(0,1fr)_6rem]"
          >
            {/* 종류는 테두리 칩. 표기 칩(회색 바탕)과 겹쳐 보이지 않게 outline */}
            <span>
              <Badge tone="outline">{item.typeLabel}</Badge>
            </span>
            <span className="min-w-0">
              {/* 빨강은 옆 건수 막대만. 표기 칩은 회색 */}
              <span className="inline-block max-w-full truncate rounded-sm bg-status-neutral px-2 py-0.75 align-middle text-body-medium text-primary">
                {item.alias}
              </span>
            </span>
            <span className="flex items-center gap-2">
              {/* 건수가 많을수록 길고 진한 막대 */}
              <span
                aria-hidden
                // 막대 자리는 64px로 고정해 건수가 줄마다 같은 자리에 섬
                className="h-1.5 w-16 shrink-0 origin-left rounded-full bg-data-negative"
                style={{
                  transform: `scaleX(${item.count / max})`,
                  opacity: 0.25 + 0.75 * (item.count / max),
                }}
              />
              <span className="text-body-strong text-primary">{item.count}건</span>
            </span>
            <span className="min-w-0 truncate text-body text-secondary">{item.hint}</span>
            {/* TODO: 검토 대기 화면이 나오면 각 행동을 연결 */}
            <Button
              size="small"
              variant={item.action === 'add-to-dictionary' ? 'tonal' : 'secondary'}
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
