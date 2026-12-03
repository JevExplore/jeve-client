import { useEffect, useRef, useState, type MouseEvent } from 'react'

import { cn } from '@/common/utils/cn'

import { CENTER_NODE_ID, JOURNEY, LANDING_POINTS } from '../constants'
import { BADGE_TILT, useJourneyCanvas } from '../hooks/useJourneyCanvas'
import { burstAt, nodeAt } from '../utils/draw-journey'
import { scrollFromStory, smoothstep, storyFromScroll } from '../utils/math'
import { scrollToY, watchScrollProgress } from '../utils/smooth-scroll'
import HeroBadge from './HeroBadge'
import Loupe from './Loupe'
import PillButton from './PillButton'

/**
 * 랜딩 세 장면 (데스크톱) — 스크롤하면 화면에 붙은 무대에서 이어짐
 * 1. 나비 점 + 소개 · 2. 나비가 오른쪽으로 날아가고 돋보기가 홍길동의 관계 근거를 보여줌 · 3. 돋보기 안으로 들어가 관계망
 * 나비 점 · 선 · 이름은 캔버스(useJourneyCanvas), 글은 진행도에 따라 나타나고 사라짐
 */
interface HeroJourneyProps {
  /** 나비 데이터를 못 불러옴 (LandingPage가 글만 있는 화면으로 바꿈) */
  onUnavailable: () => void
}

export default function HeroJourney({ onUnavailable }: HeroJourneyProps) {
  const trackRef = useRef<HTMLElement>(null)
  const [progress, setProgress] = useState(0)
  const [selectedId, setSelectedId] = useState(CENTER_NODE_ID)
  // 캔버스는 매 프레임 ref로 읽음 (진행도가 바뀔 때마다 그리기를 다시 걸지 않게)
  const progressRef = useRef(0)
  const selectedRef = useRef(selectedId)
  useEffect(() => {
    selectedRef.current = selectedId
  }, [selectedId])

  const {
    sceneRef,
    canvasRef,
    stageRef,
    heroCopyRef,
    page2CopyRef,
    loupeRef,
    badgeRef,
    badgeLogoRef,
  } = useJourneyCanvas(progressRef, selectedRef, true, onUnavailable)

  useEffect(() => {
    const track = trackRef.current
    if (!track) return
    return watchScrollProgress(track, (value) => {
      const story = storyFromScroll(value, JOURNEY.slowIntro)
      progressRef.current = story
      setProgress(story)
    })
  }, [])

  // 첫 장면: 나비 점을 누르면 이웃 점으로 선이 뻗음 · 셋째 장면: 노드를 누르면 그 노드 관계를 보여줌
  const handleCanvasClick = (event: MouseEvent<HTMLCanvasElement>) => {
    const rect = event.currentTarget.getBoundingClientRect()
    const x = event.clientX - rect.left
    const y = event.clientY - rect.top
    if (progressRef.current > 0.72) {
      const id = nodeAt(sceneRef.current, x, y)
      if (id) setSelectedId(id)
    } else if (progressRef.current <= 0.18) {
      burstAt(sceneRef.current, x, y)
    }
  }

  // 장면 진행도 story 지점으로 스크롤
  const jumpTo = (story: number) => {
    const frac = scrollFromStory(story, JOURNEY.slowIntro)
    const track = trackRef.current
    if (!track) return
    const top = track.getBoundingClientRect().top + window.scrollY
    scrollToY(top + Math.max(1, track.offsetHeight - window.innerHeight) * frac, 1)
  }

  // 글은 나비가 날아 지나가기 전에 먼저 빠짐 · 사원증은 나비가 떠난 뒤 천천히 가라앉으며 사라짐
  const heroLeave = smoothstep(0.02, 0.12, progress)
  const badgeLeave = smoothstep(0.09, 0.24, progress)
  const page2Alpha = smoothstep(0.2, 0.32, progress) * (1 - smoothstep(0.64, 0.78, progress))
  const suction = Math.pow(smoothstep(0.64, 0.87, progress), 2.25)
  const page3Alpha = smoothstep(0.76, 0.91, progress)
  const clickable = progress < 0.18 || progress > 0.72
  const badgeActive = progress < 0.006

  return (
    <section
      id="hero"
      ref={trackRef}
      aria-label="JevE 소개 — 흩어진 이력을 관계로 잇기"
      className="relative h-[560vh] bg-page"
    >
      <div ref={stageRef} className="sticky top-0 h-dvh w-full overflow-hidden bg-page">
        <canvas
          ref={canvasRef}
          onClick={handleCanvasClick}
          aria-label="나비 모양 점들이 서로 이어지는 관계 그래프"
          className={cn(
            'absolute inset-0 z-10 size-full',
            clickable ? 'cursor-pointer' : 'pointer-events-none',
          )}
        />

        {/* 1. 왼쪽 사원증 (나비가 모서리에 앉아 있음) */}
        {/* 스크롤 전엔 캔버스 위로 올라와 마우스로 기울이고 끌 수 있음 · 스크롤하면 점 나비 아래로 */}
        <div
          className={cn(
            'pointer-events-none absolute inset-y-0 left-[17%] flex w-[min(25rem,24vw)] items-center pt-landing-nav',
            badgeActive ? 'z-[15]' : 'z-[5]',
          )}
        >
          <HeroBadge
            interactive={badgeActive}
            ref={badgeRef}
            logoRef={badgeLogoRef}
            // 스크롤을 시작하면 로고가 살짝 커지며 사라지고, 같은 자리에서 나비 점이 나와 흩어짐
            logoStyle={{
              opacity: 1 - smoothstep(0.008, 0.03, progress),
            }}
            style={{
              // 나비가 떠난 뒤 사원증이 아래로 툭 떨어지며 화면 밖으로 (흐려지는 건 거의 다 떨어졌을 때만)
              opacity: 1 - smoothstep(0.2, 0.26, progress),
              transform: `translate3d(0, ${(badgeLeave * badgeLeave * 90).toFixed(1)}vh, 0) rotate(${(BADGE_TILT + badgeLeave * badgeLeave * 14).toFixed(2)}deg)`,
            }}
          />
        </div>

        {/* 1. 오른쪽 소개 글 */}
        <div
          className="pointer-events-none relative z-20 flex h-full flex-col px-landing-gutter pt-[calc(var(--spacing-landing-nav)+1.5rem)] pb-8"
          style={{
            opacity: 1 - heroLeave,
            transform: `translate3d(0, ${(-heroLeave * 44).toFixed(1)}px, 0)`,
          }}
        >
          <div className="my-auto grid grid-cols-12 items-center">
            <div
              ref={heroCopyRef}
              className={cn(
                'col-span-5 col-start-8 pl-4',
                heroLeave < 0.65 && 'pointer-events-auto',
              )}
            >
              <h1 className="text-landing-hero text-balance text-primary">
                흩어진 이력을
                <br />
                연결하다<span className="text-brand">.</span>
              </h1>
              <p className="mt-6 max-w-[36ch] text-landing-lead text-pretty text-secondary">
                JevE는 구성원 프로필에 제각각 적힌 프로젝트 이력을 하나로 묶고,
                사람·프로젝트·고객사·기술을 그래프로 이어 관계를 따라 사람을 찾는 인재 탐색
                서비스입니다.
              </p>
              <div className="mt-8 flex flex-wrap items-center gap-3">
                <PillButton arrow="up-right" onClick={() => jumpTo(JOURNEY.page2At)}>
                  연결 흐름 보기
                </PillButton>
                <PillButton variant="plain" arrow="right" onClick={() => jumpTo(JOURNEY.page3At)}>
                  유기적 관계망
                </PillButton>
              </div>
            </div>
          </div>
        </div>

        {/* 2. 왼쪽 항목 (나비는 오른쪽, 돋보기가 홍길동을 따라감) */}
        <div
          className="pointer-events-none absolute inset-0 z-20 mx-auto grid max-w-350 grid-cols-12 items-center px-landing-gutter"
          style={{
            opacity: page2Alpha,
            transform: `translate3d(${(-suction * 70 - (1 - smoothstep(0.2, 0.34, progress)) * 28).toFixed(1)}px, 0, 0)`,
          }}
        >
          <div ref={page2CopyRef} className="col-span-5">
            <h2 className="text-landing-section text-balance text-primary">
              당신의 인재,
              <br />
              자연어로 질의하세요.
            </h2>
            <div className="mt-10 space-y-7">
              {LANDING_POINTS.map((point) => (
                <div key={point.no} className="border-t border-subtle pt-5">
                  <span className="text-label-strong text-placeholder tabular-nums">
                    {point.no}
                  </span>
                  <h3 className="mt-2 text-landing-point text-primary">{point.title}</h3>
                  <p className="mt-2.5 max-w-[40ch] text-landing-body text-pretty text-secondary">
                    {point.body}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div
          ref={loupeRef}
          aria-hidden
          className="pointer-events-none absolute top-0 left-0 z-30 origin-[120px_120px] opacity-0 will-change-transform"
        >
          <Loupe size={310} shadow={1 - smoothstep(0, 0.3, suction)} />
        </div>

        {/* 3. 위 가운데 제목 (관계망은 캔버스) */}
        <div
          className="pointer-events-none absolute inset-0 z-20 mx-auto max-w-350 px-landing-gutter pt-[calc(var(--spacing-landing-nav)+1.25rem)] text-center"
          style={{ opacity: page3Alpha }}
        >
          <h2 className="text-landing-title text-balance text-primary">
            돋보기 너머, 유기적으로 이어진 사람들
          </h2>
          <p className="mt-1.5 text-body-large text-secondary">
            점을 클릭하면 해당 사람·프로젝트·기술과 이어진 동료 및 연결 근거가 선 아래에 드러납니다.
          </p>
        </div>
      </div>
    </section>
  )
}
