import { useQuery } from '@tanstack/react-query'

import type { SimilarPerson } from '@/api/graph'
import { graphQueries } from '@/api/query-keys'
import { Badge, Button } from '@/common/components'
import { useQuerySession } from '@/common/hooks/useQuerySession'

interface SimilarPeopleProps {
  personId: string
  /** 지금 화면의 결과 인물. 이 사람들을 먼저 보여 줌 */
  resultPeople: readonly string[]
  onOpen: (person: SimilarPerson) => void
}

const KIND_LABELS: Record<string, string> = {
  role: '역할',
  tech: '기술',
  client: '고객사',
  domain: '도메인',
}

/** 비슷한 인재 — 이 사람이 안 될 때 대신할 사람. 무엇이 겹치는지 종류별로 보여 주고 고르게 함 */
export default function SimilarPeople({ personId, resultPeople, onOpen }: SimilarPeopleProps) {
  const { data, isPending, isFetching, refetch } = useQuery(
    graphQueries.similar(useQuerySession(), personId, resultPeople),
  )

  if (!data) {
    const waiting = isPending && isFetching
    return (
      <div className="flex flex-col items-center gap-3 py-10 text-body-large text-placeholder">
        <p role="status">
          {waiting ? '비슷한 인재를 찾는 중이에요.' : '비슷한 인재를 불러오지 못했어요.'}
        </p>
        {!waiting && (
          <Button variant="secondary" onClick={() => void refetch()}>
            다시 불러오기
          </Button>
        )}
      </div>
    )
  }
  if (data.length === 0) {
    return (
      <p className="px-4 py-1 text-body-large text-placeholder sm:px-5">
        지금은 보여 줄 비슷한 인재가 없어요.
      </p>
    )
  }
  return (
    <div className="flex flex-col gap-2.5 px-4 py-1 sm:px-5">
      <p className="text-body-medium text-secondary">
        역할, 기술, 고객사, 도메인 경험이 많이 겹치는 순서예요.
        {data.some(({ inResult }) => inResult) && ' 지금 검색 결과에 있는 사람이 먼저 나와요.'}
      </p>
      <ul aria-label="비슷한 인재" className="flex flex-col gap-2">
        {data.map((person) => (
          <li key={person.personId}>
            <button
              type="button"
              onClick={() => onOpen(person)}
              className="flex w-full flex-col gap-1.5 rounded-lg border border-divider px-4 py-2.5 text-left transition-colors hover:border-brand-subtle hover:bg-brand-faint focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus"
            >
              <span className="flex w-full flex-wrap items-center gap-x-2 gap-y-1">
                <span className="text-label-strong text-primary">{person.name}</span>
                {person.inResult && <Badge tone="info">검색 결과</Badge>}
                {person.busy && (
                  <span className="ml-auto text-body-medium text-placeholder">{person.busy}</span>
                )}
              </span>
              <span className="flex flex-col gap-0.5 text-body-medium text-secondary">
                {person.overlap.map(({ kind, names }) => (
                  <span key={kind} className="flex gap-2">
                    <span className="w-12 shrink-0 text-placeholder">
                      {Object.hasOwn(KIND_LABELS, kind) ? KIND_LABELS[kind] : kind}
                    </span>
                    <span className="min-w-0 break-words">{names.join(', ')}</span>
                  </span>
                ))}
              </span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  )
}
