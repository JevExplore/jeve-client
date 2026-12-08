import { useId, useState } from 'react'

import { Dialog, Icon } from '@/common/components'

import { usePersonDetail } from '../../hooks/usePersonDetail'
import type { Person, PersonDetail } from '../../types'
import DetailProfile from './DetailProfile'
import ProjectHistorySection from './ProjectHistorySection'

interface PersonDetailModalProps {
  /** 상세를 볼 사람 (null이면 닫힘) */
  personId: string | null
  /** 검색 결과를 묶은 사업 — '프로젝트 상세'가 이 사업 기준 (없으면 빈 문자열) */
  businessCode: string
  /** 결과 목록이나 그래프 노드에서 이미 알고 있는 이름·경력 연수 */
  person?: Pick<Person, 'name' | 'years'>
  onClose: () => void
}

type DetailTab = 'history' | 'skills' | 'certs' | 'awards'

const TABS: { id: DetailTab; label: string }[] = [
  { id: 'history', label: '경력 및 이력' },
  { id: 'skills', label: '보유 역량 및 기술' },
  { id: 'certs', label: '자격 및 전문활동' },
  { id: 'awards', label: '포상' },
]

function PersonDetailTabs({ detail }: { detail: PersonDetail }) {
  const [activeTab, setActiveTab] = useState<DetailTab>('history')

  return (
    <div className="flex flex-col gap-4">
      <div
        role="tablist"
        aria-label="역량 프로필 상세 탭"
        className="flex items-center gap-6 border-b border-divider"
      >
        {TABS.map((tab) => {
          const active = activeTab === tab.id
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setActiveTab(tab.id)}
              className={`relative pb-2.5 text-body-medium transition-colors ${
                active ? 'text-primary' : 'text-placeholder hover:text-secondary'
              }`}
            >
              {tab.label}
              {active && (
                <span
                  aria-hidden
                  className="absolute right-0 bottom-0 left-0 h-0.5 rounded-full bg-brand"
                />
              )}
            </button>
          )
        })}
      </div>

      {activeTab === 'history' && (
        <ProjectHistorySection
          businessProjects={detail.businessProjects}
          history={detail.history}
        />
      )}

      {activeTab === 'skills' && (
        <div className="flex flex-col gap-5 py-1">
          <section className="flex flex-col gap-2.5">
            <h3 className="text-body-medium text-primary">보유 기술 ({detail.skills.length})</h3>
            {detail.skills.length > 0 ? (
              <ul aria-label="보유 기술" className="flex flex-wrap gap-2">
                {detail.skills.map((skill) => (
                  <li
                    key={skill}
                    className="rounded-full bg-subtle px-3 py-1 text-small-medium text-secondary"
                  >
                    {skill}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-small text-placeholder">등록된 보유 기술이 없어요.</p>
            )}
          </section>

          <section className="flex flex-col gap-2.5">
            <h3 className="text-body-medium text-primary">주요 고객사 ({detail.clients.length})</h3>
            {detail.clients.length > 0 ? (
              <ul aria-label="주요 고객사" className="flex flex-wrap gap-2">
                {detail.clients.map((client) => (
                  <li
                    key={client}
                    className="rounded-full border border-divider px-3 py-1 text-small text-secondary"
                  >
                    {client}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-small text-placeholder">등록된 고객사 이력이 없어요.</p>
            )}
          </section>
        </div>
      )}

      {activeTab === 'certs' && (
        <div className="flex flex-col gap-5 py-1">
          <section className="flex flex-col gap-2.5">
            <h3 className="text-body-medium text-primary">
              자격증
              {(detail.profileAvailable || detail.certifications.length > 0) &&
                ` (${detail.certifications.length})`}
            </h3>
            {detail.certifications.length > 0 ? (
              <ul className="flex flex-col gap-2">
                {detail.certifications.map((cert, idx) => (
                  <li
                    key={`${cert.name}-${idx}`}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-divider px-4 py-2.5 text-small"
                  >
                    <span className="font-medium text-primary">{cert.name}</span>
                    <span className="text-placeholder">
                      {[cert.issuer, cert.acquiredDate].filter(Boolean).join(' · ') || '-'}
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-small text-placeholder">
                {detail.profileAvailable
                  ? '등록된 자격증 정보가 없어요.'
                  : '자격증 정보를 확인할 수 없어요.'}
              </p>
            )}
          </section>

          <section className="flex flex-col gap-2.5">
            <h3 className="text-body-medium text-primary">
              전문활동
              {(detail.profileAvailable || detail.expertActivities.length > 0) &&
                ` (${detail.expertActivities.length})`}
            </h3>
            {detail.expertActivities.length > 0 ? (
              <ul className="flex flex-col gap-2">
                {detail.expertActivities.map((item, idx) => (
                  <li
                    key={idx}
                    className="rounded-lg bg-subtle/60 px-4 py-2.5 text-small text-primary"
                  >
                    {item}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-small text-placeholder">
                {detail.profileAvailable
                  ? '등록된 전문활동이 없어요.'
                  : '전문활동 정보를 확인할 수 없어요.'}
              </p>
            )}
          </section>
        </div>
      )}

      {activeTab === 'awards' && (
        <div className="flex flex-col gap-2.5 py-1">
          <h3 className="text-body-medium text-primary">
            포상
            {(detail.profileAvailable || detail.awards.length > 0) && ` (${detail.awards.length})`}
          </h3>
          {detail.awards.length > 0 ? (
            <ul className="flex flex-col gap-2">
              {detail.awards.map((award, idx) => (
                <li
                  key={idx}
                  className="rounded-lg bg-subtle/60 px-4 py-2.5 text-small text-primary"
                >
                  {award}
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-small text-placeholder">
              {detail.profileAvailable
                ? '등록된 포상 이력이 없어요.'
                : '포상 정보를 확인할 수 없어요.'}
            </p>
          )}
        </div>
      )}
    </div>
  )
}

/**
 * 역량 프로필 모달 — 상단 프로필·AI 3줄 요약 + 하단 4개 탭(경력 및 이력 · 보유 역량 및 기술 · 자격 및 전문활동 · 포상)
 */
export default function PersonDetailModal({
  personId,
  businessCode,
  person,
  onClose,
}: PersonDetailModalProps) {
  const headId = useId()
  const nameId = useId()
  const state = usePersonDetail(personId, businessCode, person)

  return (
    <Dialog
      open={personId !== null}
      onClose={onClose}
      aria-labelledby={`${headId} ${nameId}`}
      className="w-180 rounded-xl border border-modal shadow-modal"
      bodyClassName="flex max-h-[calc(100dvh-4rem)] flex-col gap-5 px-8 pb-7"
    >
      <div className="flex shrink-0 items-center justify-between">
        <p id={headId} className="text-body-medium text-primary">
          역량 프로필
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
            <PersonDetailTabs key={state.detail.id} detail={state.detail} />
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
