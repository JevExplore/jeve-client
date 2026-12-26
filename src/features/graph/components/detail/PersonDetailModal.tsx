import {
  type KeyboardEvent,
  type ReactNode,
  type Ref,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from 'react'

import type { SimilarPerson } from '@/api/graph'
import { Dialog, Icon } from '@/common/components'
import { isFromTextInput } from '@/common/hooks/useEscapeKey'
import { cn } from '@/common/utils/cn'

import type { CompareSelection } from '../../hooks/useCompareSelection'
import { usePersonDetail } from '../../hooks/usePersonDetail'
import type { Person, PersonDetail } from '../../types'
import DetailActions, { type DetailPosition } from './DetailActions'
import DetailProfile from './DetailProfile'
import ProjectHistorySection from './ProjectHistorySection'
import SimilarPeople from './SimilarPeople'

interface PersonDetailModalProps {
  /** 상세를 볼 사람 (null이면 닫힘) */
  personId: string | null
  /** 검색 결과를 묶은 사업 — '프로젝트 상세'가 이 사업 기준 (없으면 빈 문자열) */
  businessCode: string
  /** 결과 목록이나 그래프 노드에서 이미 알고 있는 이름·경력 연수 */
  person?: Pick<Person, 'name' | 'years'>
  /** 지금 화면의 결과 인물. '비슷한 인재'에서 이 사람들을 먼저 보여 줌 */
  resultPeople?: readonly string[]
  /** 결과 인물 목록에서의 자리. 있으면 이전 · 다음 인물 버튼과 ← → 키로 옮김 */
  position?: DetailPosition
  /** 비교에 담은 사람. 있으면 창에서 바로 담거나 뺌 */
  compared?: CompareSelection
  onClose: () => void
}

const NO_PEOPLE: readonly string[] = []

type DetailTab = 'history' | 'skills' | 'certs' | 'awards' | 'similar'

const TABS: { id: DetailTab; label: string }[] = [
  { id: 'history', label: '경력 및 이력' },
  { id: 'skills', label: '보유 기술 및 주요 고객사' },
  { id: 'certs', label: '자격 및 전문활동' },
  { id: 'awards', label: '포상' },
  { id: 'similar', label: '비슷한 인재' },
]

function ProfileTabPanel({
  tabsId,
  tab,
  activeTab,
  children,
}: {
  tabsId: string
  tab: DetailTab
  activeTab: DetailTab
  children: ReactNode
}) {
  return (
    <div
      id={`${tabsId}-${tab}-panel`}
      role="tabpanel"
      aria-labelledby={`${tabsId}-${tab}`}
      hidden={activeTab !== tab}
      tabIndex={0}
    >
      {children}
    </div>
  )
}

/** 상세 창에서 이어 연 '비슷한 인재' */
interface SimilarLink {
  resultPeople: readonly string[]
  onOpen: (person: SimilarPerson) => void
}

function PersonDetailTabs({
  detail,
  activeTab,
  similar,
  tabListRef,
  scrollRegionRef,
  scrollWholeContent,
  onTabChange,
}: {
  detail: PersonDetail
  activeTab: DetailTab
  similar: SimilarLink
  tabListRef: Ref<HTMLDivElement>
  scrollRegionRef: Ref<HTMLElement>
  scrollWholeContent: boolean
  onTabChange: (tab: DetailTab) => void
}) {
  const tabsId = useId()
  const tabButtonsRef = useRef<Partial<Record<DetailTab, HTMLButtonElement>>>({})

  function selectTab(tab: DetailTab) {
    if (tab === activeTab) return
    onTabChange(tab)
  }

  function handleTabKey(event: KeyboardEvent, index: number) {
    let nextIndex: number
    switch (event.key) {
      case 'ArrowLeft':
        nextIndex = (index + TABS.length - 1) % TABS.length
        break
      case 'ArrowRight':
        nextIndex = (index + 1) % TABS.length
        break
      case 'Home':
        nextIndex = 0
        break
      case 'End':
        nextIndex = TABS.length - 1
        break
      default:
        return
    }
    event.preventDefault()
    const nextTab = TABS[nextIndex].id
    selectTab(nextTab)
    tabButtonsRef.current[nextTab]?.focus({ preventScroll: true })
  }

  return (
    <div
      className={cn(
        'flex flex-col gap-2',
        scrollWholeContent ? 'shrink-0' : 'min-h-0 flex-1 overflow-hidden',
      )}
    >
      <div
        ref={tabListRef}
        role="tablist"
        aria-label="프로필 상세정보 탭"
        className={cn(
          'grid shrink-0 grid-cols-[repeat(2,max-content)] justify-start justify-items-start gap-x-4 gap-y-1 border-b border-divider ps-3 sm:flex sm:flex-wrap sm:gap-x-6 sm:ps-4',
          scrollWholeContent && 'sticky top-0 z-10 bg-surface',
        )}
      >
        {TABS.map((tab, index) => {
          const active = activeTab === tab.id
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              id={`${tabsId}-${tab.id}`}
              aria-controls={`${tabsId}-${tab.id}-panel`}
              aria-selected={active}
              tabIndex={active ? 0 : -1}
              ref={(button) => {
                if (button) tabButtonsRef.current[tab.id] = button
              }}
              onKeyDown={(event) => handleTabKey(event, index)}
              onClick={() => selectTab(tab.id)}
              className={`relative min-w-0 px-1 pb-2 text-left text-label-nav transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus ${
                active ? 'font-semibold text-primary' : 'text-placeholder hover:text-secondary'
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

      <section
        ref={scrollRegionRef}
        aria-label="프로필 상세 내용"
        className={cn(
          '-mx-1 px-1 pb-1',
          scrollWholeContent
            ? 'shrink-0'
            : 'min-h-0 flex-1 [scrollbar-gutter:stable] overflow-y-auto overscroll-y-contain',
        )}
      >
        <ProfileTabPanel tabsId={tabsId} tab="history" activeTab={activeTab}>
          <ProjectHistorySection history={detail.history} />
        </ProfileTabPanel>

        <ProfileTabPanel tabsId={tabsId} tab="skills" activeTab={activeTab}>
          <div className="flex flex-col gap-5 px-4 py-1 sm:px-5">
            <section className="flex flex-col gap-2.5">
              <h3 className="text-label-strong text-primary">보유 기술 ({detail.skills.length})</h3>
              {detail.skills.length > 0 ? (
                <ul aria-label="보유 기술" className="flex flex-wrap gap-2">
                  {detail.skills.map((skill) => (
                    <li
                      key={skill}
                      className="rounded-full bg-subtle px-3 py-1.5 text-body-medium text-secondary"
                    >
                      {skill}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-body-large text-placeholder">등록된 보유 기술이 없어요.</p>
              )}
            </section>

            <section className="flex flex-col gap-2.5">
              <h3 className="text-label-strong text-primary">
                주요 고객사 ({detail.clients.length})
              </h3>
              {detail.clients.length > 0 ? (
                <ul aria-label="주요 고객사" className="flex flex-wrap gap-2">
                  {detail.clients.map((client) => (
                    <li
                      key={client}
                      className="rounded-full border border-divider px-3 py-1.5 text-body text-secondary"
                    >
                      {client}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-body-large text-placeholder">등록된 고객사 이력이 없어요.</p>
              )}
            </section>
          </div>
        </ProfileTabPanel>

        <ProfileTabPanel tabsId={tabsId} tab="certs" activeTab={activeTab}>
          <div className="flex flex-col gap-5 px-4 py-1 sm:px-5">
            <section className="flex flex-col gap-2.5">
              <h3 className="text-label-strong text-primary">
                자격증
                {(detail.profileAvailable || detail.certifications.length > 0) &&
                  ` (${detail.certifications.length})`}
              </h3>
              {detail.certifications.length > 0 ? (
                <ul className="flex flex-col gap-2">
                  {detail.certifications.map((cert, idx) => (
                    <li
                      key={`${cert.name}-${idx}`}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-divider px-4 py-2.5 text-body-large"
                    >
                      <span className="font-medium text-primary">{cert.name}</span>
                      <span className="text-placeholder">
                        {[cert.issuer, cert.acquiredDate].filter(Boolean).join(' · ') || '-'}
                      </span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-body-large text-placeholder">
                  {detail.profileAvailable
                    ? '등록된 자격증 정보가 없어요.'
                    : '자격증 정보를 확인할 수 없어요.'}
                </p>
              )}
            </section>

            <section className="flex flex-col gap-2.5">
              <h3 className="text-label-strong text-primary">전문활동</h3>
              {detail.expertActivities?.trim() ? (
                <p className="rounded-lg bg-subtle/60 px-4 py-2.5 text-body-large wrap-anywhere whitespace-pre-wrap text-primary">
                  {detail.expertActivities}
                </p>
              ) : (
                <p className="text-body-large text-placeholder">
                  {detail.profileAvailable
                    ? '등록된 전문활동이 없어요.'
                    : '전문활동 정보를 확인할 수 없어요.'}
                </p>
              )}
            </section>
          </div>
        </ProfileTabPanel>

        <ProfileTabPanel tabsId={tabsId} tab="awards" activeTab={activeTab}>
          <div className="flex flex-col gap-2.5 px-4 py-1 sm:px-5">
            <h3 className="text-label-strong text-primary">
              포상
              {(detail.profileAvailable || detail.awards.length > 0) &&
                ` (${detail.awards.length})`}
            </h3>
            {detail.awards.length > 0 ? (
              <ul className="flex flex-col gap-2">
                {detail.awards.map((award, idx) => (
                  <li
                    key={idx}
                    className="rounded-lg bg-subtle/60 px-4 py-2.5 text-body-large text-primary"
                  >
                    {award}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-body-large text-placeholder">
                {detail.profileAvailable
                  ? '등록된 포상 이력이 없어요.'
                  : '포상 정보를 확인할 수 없어요.'}
              </p>
            )}
          </div>
        </ProfileTabPanel>

        <ProfileTabPanel tabsId={tabsId} tab="similar" activeTab={activeTab}>
          {/* 탭을 열 때만 불러옴 */}
          {activeTab === 'similar' && (
            <SimilarPeople
              personId={detail.id}
              resultPeople={similar.resultPeople}
              onOpen={similar.onOpen}
            />
          )}
        </ProfileTabPanel>
      </section>
    </div>
  )
}

const MIN_TAB_PANEL_HEIGHT = 96

function ProfileContent({
  detail,
  nameId,
  withActions,
  similar,
  activeTab,
  onTabChange,
}: {
  detail: PersonDetail
  nameId: string
  /** 오른쪽 위에 닫기 말고 다른 버튼도 있음 */
  withActions: boolean
  similar: SimilarLink
  activeTab: DetailTab
  onTabChange: (tab: DetailTab) => void
}) {
  const contentRef = useRef<HTMLDivElement>(null)
  const profileRef = useRef<HTMLDivElement>(null)
  const tabsRegionRef = useRef<HTMLElement>(null)
  const tabListRef = useRef<HTMLDivElement>(null)
  const [scrollWholeContent, setScrollWholeContent] = useState(false)

  useLayoutEffect(() => {
    const content = contentRef.current
    const profile = profileRef.current
    const tabList = tabListRef.current
    const tabsWrapper = tabList?.parentElement
    if (!content || !profile || !tabList || !tabsWrapper) return

    const measure = () => {
      // 전체 스크롤 모드에서 확보한 닫기 버튼 여백을 더해 같은 높이를 기준으로 비교합니다.
      const topMargin = parseFloat(getComputedStyle(content).marginTop) || 0
      const availableHeight = content.clientHeight + topMargin
      const tabsGap = parseFloat(getComputedStyle(tabsWrapper).rowGap) || 8
      const remainingPanelHeight =
        availableHeight - profile.offsetHeight - tabList.offsetHeight - tabsGap
      setScrollWholeContent(availableHeight > 0 && remainingPanelHeight < MIN_TAB_PANEL_HEIGHT)
    }
    measure()

    const observer = new ResizeObserver(measure)
    observer.observe(content)
    observer.observe(profile)
    observer.observe(tabList)
    return () => observer.disconnect()
  }, [])

  function showTabStart() {
    const content = contentRef.current
    const tabsRegion = tabsRegionRef.current
    const tabList = tabListRef.current
    if (!content || !tabsRegion) return

    if (scrollWholeContent) {
      // 고정된 탭 바 대신 탭 영역의 원래 위치를 기준으로 되돌아갑니다.
      const anchor = tabList?.parentElement ?? tabsRegion
      const aboveViewport = content.getBoundingClientRect().top - anchor.getBoundingClientRect().top
      if (aboveViewport > 0) content.scrollTop -= aboveViewport
    } else {
      tabsRegion.scrollTop = 0
    }
  }

  return (
    <div
      ref={contentRef}
      className={cn(
        '-mx-1 flex min-h-0 flex-1 flex-col px-1',
        scrollWholeContent
          ? 'mt-11 [scrollbar-gutter:stable] overflow-y-auto overscroll-y-contain'
          : 'overflow-hidden',
      )}
    >
      <div ref={profileRef} className="shrink-0 pb-5">
        <DetailProfile detail={detail} nameId={nameId} withActions={withActions} />
      </div>
      <PersonDetailTabs
        detail={detail}
        activeTab={activeTab}
        similar={similar}
        tabListRef={tabListRef}
        scrollRegionRef={tabsRegionRef}
        scrollWholeContent={scrollWholeContent}
        onTabChange={(tab) => {
          showTabStart()
          onTabChange(tab)
        }}
      />
    </div>
  )
}

interface Trail {
  /** 처음 연 사람 */
  from: string | null
  /** 이어 연 사람들. from은 그때 보던 사람 이름 */
  people: { id: string; name: string; from: string }[]
  /** 보던 탭. 이전 · 다음 인물로 옮겨도 그대로 두고, 이어 연 사람에서 돌아오면 '비슷한 인재' */
  tab: DetailTab
}

/**
 * 역량 프로필 모달 — 상단 프로필 카드와 스크롤 가능한 하단 탭으로 구성합니다.
 */
export default function PersonDetailModal({
  personId,
  businessCode,
  person,
  resultPeople = NO_PEOPLE,
  position,
  compared,
  onClose,
}: PersonDetailModalProps) {
  const headId = useId()
  const nameId = useId()
  const closeRef = useRef<HTMLButtonElement>(null)
  // '비슷한 인재'에서 이어 연 사람들. 창을 닫거나 다른 사람으로 열면 비움
  const [trail, setTrail] = useState<Trail>({ from: personId, people: [], tab: 'history' })
  if (trail.from !== personId) {
    const moved = personId !== null && trail.from !== null
    setTrail({ from: personId, people: [], tab: moved ? trail.tab : 'history' })
  }
  const opened = trail.from === personId ? trail.people : []
  const current = opened.at(-1)
  const state = usePersonDetail(
    personId && (current?.id ?? personId),
    businessCode,
    current ? { name: current.name, years: null } : person,
  )

  // '비슷한 인재'에서 이어 연 사람은 목록에 있는 사람이 아니라 돌아가기만
  const shownPosition = current ? undefined : position
  useEffect(() => {
    if (personId === null || !shownPosition) return
    const { index, total, onMove } = shownPosition
    const onKey = (event: globalThis.KeyboardEvent) => {
      const step = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : null
      // 탭 위에서 누른 화살표는 탭을 옮기고 끝냄 (defaultPrevented)
      if (step === null || event.defaultPrevented || event.repeat || isFromTextInput(event)) return
      if (event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return
      if (index + step < 0 || index + step >= total) return
      event.preventDefault()
      onMove(step)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [personId, shownPosition])

  const shownId = current?.id ?? personId
  const shownName = state.status === 'ready' ? state.detail.name : (current ?? person)?.name

  // 누르던 줄이나 버튼이 사라지므로 포커스를 창 안에 남김
  const show = (people: Trail['people'], tab: DetailTab) => {
    setTrail({ from: personId, people, tab })
    closeRef.current?.focus()
  }
  const openSimilar = ({ personId: id, name }: SimilarPerson) => {
    const from = state.status === 'ready' ? state.detail.name : ''
    show([...opened, { id, name, from }], 'history')
  }

  return (
    <Dialog
      open={personId !== null}
      onClose={onClose}
      aria-labelledby={state.status === 'ready' ? `${headId} ${nameId}` : headId}
      className="max-h-[calc(100dvh-1rem)] w-180 overflow-hidden rounded-xl border border-modal shadow-modal"
      bodyClassName="relative flex h-[min(42rem,calc(100dvh-1rem-2px))] flex-col p-2 sm:p-3"
    >
      <p id={headId} className="sr-only">
        프로필 상세정보
      </p>

      {current && (
        <button
          type="button"
          onClick={() => show(opened.slice(0, -1), 'similar')}
          className="flex max-w-[calc(100%-10rem)] shrink-0 items-center gap-1 self-start rounded-full py-1 pr-3 pl-2 text-left text-body-medium text-secondary transition-colors hover:bg-subtle hover:text-primary focus-visible:outline-2 focus-visible:outline-focus sm:ms-2"
        >
          <Icon name="chevron-left" size={14} />
          {current.from} 상세로 돌아가기
        </button>
      )}

      <DetailActions
        person={shownId && shownName ? { id: shownId, name: shownName } : null}
        compared={compared}
        position={shownPosition}
        closeRef={closeRef}
        onClose={onClose}
      />

      {state.status === 'ready' ? (
        <ProfileContent
          key={state.detail.id}
          detail={state.detail}
          nameId={nameId}
          withActions={compared !== undefined || shownPosition !== undefined}
          similar={{ resultPeople, onOpen: openSimilar }}
          activeTab={trail.tab}
          onTabChange={(tab) => setTrail((prev) => ({ ...prev, tab }))}
        />
      ) : state.status === 'idle' ? null : (
        <p role="status" className="py-16 text-center text-body text-placeholder">
          {state.status === 'error'
            ? '인물 정보를 불러오지 못했어요. 잠시 뒤 다시 열어 주세요.'
            : '인물 정보를 불러오는 중이에요.'}
        </p>
      )}
    </Dialog>
  )
}
