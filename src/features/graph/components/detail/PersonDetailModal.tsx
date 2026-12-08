import {
  type KeyboardEvent,
  type ReactNode,
  type Ref,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from 'react'

import { Dialog, Icon } from '@/common/components'
import { cn } from '@/common/utils/cn'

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

function PersonDetailTabs({
  detail,
  tabListRef,
  scrollRegionRef,
  scrollWholeContent,
  onTabChange,
}: {
  detail: PersonDetail
  tabListRef: Ref<HTMLDivElement>
  scrollRegionRef: Ref<HTMLElement>
  scrollWholeContent: boolean
  onTabChange: () => void
}) {
  const [activeTab, setActiveTab] = useState<DetailTab>('history')
  const tabsId = useId()
  const tabButtonsRef = useRef<Partial<Record<DetailTab, HTMLButtonElement>>>({})

  function selectTab(tab: DetailTab) {
    if (tab === activeTab) return
    onTabChange()
    setActiveTab(tab)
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
        'flex flex-col gap-4',
        scrollWholeContent ? 'shrink-0' : 'min-h-0 flex-1 overflow-hidden',
      )}
    >
      <div
        ref={tabListRef}
        role="tablist"
        aria-label="프로필 상세정보 탭"
        className={cn(
          'grid shrink-0 grid-cols-2 gap-x-3 gap-y-2 border-b border-divider sm:flex sm:items-center sm:gap-6',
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
              className={`relative shrink-0 pb-2.5 text-left text-body-medium transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus ${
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

      <section
        ref={scrollRegionRef}
        aria-label="프로필 상세 내용"
        className={cn(
          '-mx-2 px-2 pb-1',
          scrollWholeContent
            ? 'shrink-0'
            : 'min-h-0 flex-1 [scrollbar-gutter:stable] overflow-y-auto overscroll-y-contain',
        )}
      >
        <ProfileTabPanel tabsId={tabsId} tab="history" activeTab={activeTab}>
          <ProjectHistorySection history={detail.history} />
        </ProfileTabPanel>

        <ProfileTabPanel tabsId={tabsId} tab="skills" activeTab={activeTab}>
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
              <h3 className="text-body-medium text-primary">
                주요 고객사 ({detail.clients.length})
              </h3>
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
        </ProfileTabPanel>

        <ProfileTabPanel tabsId={tabsId} tab="certs" activeTab={activeTab}>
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
              <h3 className="text-body-medium text-primary">전문활동</h3>
              {detail.expertActivities?.trim() ? (
                <p className="rounded-lg bg-subtle/60 px-4 py-2.5 text-small wrap-anywhere whitespace-pre-wrap text-primary">
                  {detail.expertActivities}
                </p>
              ) : (
                <p className="text-small text-placeholder">
                  {detail.profileAvailable
                    ? '등록된 전문활동이 없어요.'
                    : '전문활동 정보를 확인할 수 없어요.'}
                </p>
              )}
            </section>
          </div>
        </ProfileTabPanel>

        <ProfileTabPanel tabsId={tabsId} tab="awards" activeTab={activeTab}>
          <div className="flex flex-col gap-2.5 py-1">
            <h3 className="text-body-medium text-primary">
              포상
              {(detail.profileAvailable || detail.awards.length > 0) &&
                ` (${detail.awards.length})`}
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
        </ProfileTabPanel>
      </section>
    </div>
  )
}

const MIN_TAB_PANEL_HEIGHT = 96

function ProfileContent({
  detail,
  nameId,
  onClose,
}: {
  detail: PersonDetail
  nameId: string
  onClose: () => void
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
    if (!content || !profile || !tabList) return

    const measure = () => {
      if (content.clientHeight === 0) {
        setScrollWholeContent(false)
        return
      }
      // 탭 바 높이와 탭·본문 간격(gap-4)까지 뺀 뒤 읽을 수 있는 최소 본문 높이가 남지 않으면 전체 스크롤로 전환합니다.
      const tabsWrapper = tabList.parentElement
      const tabsGap = tabsWrapper ? parseFloat(getComputedStyle(tabsWrapper).rowGap) || 16 : 16
      const remainingPanelHeight =
        content.clientHeight - profile.offsetHeight - tabList.offsetHeight - tabsGap
      setScrollWholeContent(remainingPanelHeight < MIN_TAB_PANEL_HEIGHT)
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
        '-mx-2 flex min-h-0 flex-1 [scrollbar-gutter:stable] flex-col px-2',
        scrollWholeContent ? 'overflow-y-auto overscroll-y-contain' : 'overflow-hidden',
      )}
    >
      <div ref={profileRef} className="shrink-0 pb-5">
        <DetailProfile detail={detail} nameId={nameId} onClose={onClose} />
      </div>
      <PersonDetailTabs
        detail={detail}
        tabListRef={tabListRef}
        scrollRegionRef={tabsRegionRef}
        scrollWholeContent={scrollWholeContent}
        onTabChange={showTabStart}
      />
    </div>
  )
}

/**
 * 역량 프로필 모달 — 상단 프로필 카드와 스크롤 가능한 하단 탭으로 구성합니다.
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
      aria-labelledby={state.status === 'ready' ? `${headId} ${nameId}` : headId}
      className="max-h-[calc(100dvh-2rem)] w-180 overflow-hidden rounded-xl border border-modal shadow-modal"
      bodyClassName="flex h-[min(44rem,calc(100dvh-2rem-2px))] flex-col p-5 sm:p-6"
    >
      <p id={headId} className="sr-only">
        프로필 상세정보
      </p>

      {state.status === 'ready' ? (
        <ProfileContent
          key={state.detail.id}
          detail={state.detail}
          nameId={nameId}
          onClose={onClose}
        />
      ) : state.status === 'idle' ? null : (
        <>
          <div className="flex shrink-0 items-center justify-end">
            <button
              type="button"
              aria-label="닫기"
              onClick={onClose}
              data-autofocus
              className="shadow-sm flex size-8 items-center justify-center rounded-full border border-divider bg-surface text-icon-primary transition-colors hover:bg-subtle focus-visible:outline-2 focus-visible:outline-focus"
            >
              <Icon name="x" />
            </button>
          </div>
          <p role="status" className="py-16 text-center text-body text-placeholder">
            {state.status === 'error'
              ? '인물 정보를 불러오지 못했어요. 잠시 뒤 다시 열어 주세요.'
              : '인물 정보를 불러오는 중이에요.'}
          </p>
        </>
      )}
    </Dialog>
  )
}
