import { useId } from 'react'

import { Dialog, Icon } from '@/common/components'

import { usePersonDetail } from '../../hooks/usePersonDetail'
import type { Person } from '../../types'
import DetailProfile from './DetailProfile'
import ProjectHistorySection from './ProjectHistorySection'

interface PersonDetailModalProps {
  /** 상세를 볼 사람 (null이면 닫힘) */
  personId: string | null
  /** 검색 결과를 묶은 사업 — '프로젝트 상세'가 이 사업 기준 (없으면 빈 문자열) */
  businessCode: string
  /** 이 인물이 나온 검색 세션 id */
  sessionId?: string
  /** 결과 목록이나 그래프 노드에서 이미 알고 있는 이름·경력 연수 */
  person?: Pick<Person, 'name' | 'years'>
  onClose: () => void
}

/**
 * Figma User1 / Main – 인물 상세 모달 (96:812 · Person Detail Modal 96:31)
 * 아래 인물 카드를 누르거나, 그래프에서 고른 사람을 한 번 더 누르면 열림
 * 머리(닫기)는 고정하고 본문만 스크롤 — 화면이 낮아도 닫기 버튼이 늘 보임
 */
export default function PersonDetailModal({
  personId,
  businessCode,
  sessionId,
  person,
  onClose,
}: PersonDetailModalProps) {
  const headId = useId()
  const nameId = useId()
  const state = usePersonDetail(personId, businessCode, sessionId, person)

  return (
    <Dialog
      open={personId !== null}
      onClose={onClose}
      aria-labelledby={`${headId} ${nameId}`}
      className="w-180 rounded-xl border border-modal shadow-modal"
      bodyClassName="flex max-h-[calc(100dvh-4rem)] flex-col gap-5 px-8 pb-7"
    >
      <div className="flex shrink-0 items-center justify-between">
        <p id={headId} className="text-body-medium text-placeholder">
          인물 상세
        </p>
        <button
          type="button"
          aria-label="닫기"
          onClick={onClose}
          data-autofocus
          className="flex size-8 items-center justify-center rounded-full text-icon-default transition-colors hover:bg-subtle hover:text-icon-primary focus-visible:outline-2 focus-visible:outline-focus"
        >
          <Icon name="x" />
        </button>
      </div>

      <div className="-mx-2 flex min-h-0 flex-col gap-5 overflow-y-auto px-2 pb-1">
        {state.status === 'ready' ? (
          <>
            <DetailProfile detail={state.detail} nameId={nameId} />
            <ProjectHistorySection
              key={state.detail.id}
              businessProjects={state.detail.businessProjects}
              history={state.detail.history}
            />
          </>
        ) : state.status === 'idle' ? null : (
          <p role="status" className="py-16 text-center text-body text-placeholder">
            {state.status === 'error'
              ? '인물 정보를 불러오지 못했어요. 잠시 뒤 다시 열어 주세요.'
              : '인물 정보를 불러오는 중이에요.'}
          </p>
        )}
      </div>
    </Dialog>
  )
}
