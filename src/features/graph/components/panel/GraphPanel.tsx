import { useLayoutEffect, useRef, useState, type ReactNode } from 'react'

import { cn } from '@/common/utils/cn'

import FollowUpInput, { type FollowUpHistory } from '../query/FollowUpInput'

interface GraphPanelProps {
  /** 머리 (질문 · 결과 수 · 검색 기준) */
  header: ReactNode
  /** 오른쪽 패널을 접었을 때 오른쪽 위에 둘 필터 · 결과 인물 버튼 */
  panelButtons?: ReactNode
  /** 관계 그래프 (패널을 꽉 채움) */
  canvas: ReactNode
  /** 왼쪽 아래 배치 (자유 · 열) */
  toolbar: ReactNode
  /** 후속 질문 입력창 오른쪽 (펼치기 · 뒤로 · 처음으로) */
  inputAction?: ReactNode
  /** 후속 질문 입력창 위 가운데에 짧게 띄우는 안내 (예: 더 펼칠 연결이 없어요) */
  inputNotice?: string | null
  /** 결과 안에서 다시 묻기 */
  onAsk: (question: string) => boolean
  /** 다시 묻기 답을 기다리는 중 (보내기 버튼 진행 표시) */
  asking?: boolean
  /** 있으면 질문 입력을 막고 이 안내를 보임 */
  askDisabledHint?: string
  /** 입력창 위 질문 기록 (후속 질문을 했을 때만 칩 · 상자가 생김) */
  history: FollowUpHistory
  /** 머리 줄(제목 · 결과 칩, 패널을 접었으면 버튼까지)의 아래 끝 px — 그래프가 그 아래만 비우고 맞추게 */
  onHeadBottomChange?: (bottom: number) => void
  className?: string
}

/** 머리 아래로 흰 막이 옅어지며 이어지는 길이 px (머리 글자가 그래프 위에서도 읽히게) */
const HEAD_FADE = 36

/** Figma Graph Panel (82:223) — 머리 · 그래프 · 확대 버튼 · 후속 질문 */
export default function GraphPanel({
  header,
  panelButtons,
  canvas,
  toolbar,
  inputAction,
  inputNotice = null,
  onAsk,
  asking = false,
  askDisabledHint,
  history,
  onHeadBottomChange,
  className,
}: GraphPanelProps) {
  // 머리 줄 실제 높이를 재서 흰 막 · 그래프 맞춤 여백을 맞춤 (폭으로 짐작하면 버튼이 없을 때도 크게 비움)
  const headRef = useRef<HTMLDivElement>(null)
  const [headBottom, setHeadBottom] = useState<number | null>(null)
  const onHeadBottomRef = useRef(onHeadBottomChange)
  useLayoutEffect(() => {
    onHeadBottomRef.current = onHeadBottomChange
  })
  useLayoutEffect(() => {
    const head = headRef.current
    if (!head) return
    const measure = () => {
      const bottom = Math.ceil(head.offsetTop + head.offsetHeight)
      setHeadBottom(bottom)
      onHeadBottomRef.current?.(bottom)
    }
    measure()
    // 테스트(jsdom)처럼 ResizeObserver가 없으면 처음 잰 값만 씀
    if (typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(measure)
    observer.observe(head)
    return () => observer.disconnect()
  }, [])

  // 질문 기록이 열리면 입력창 · 기록 상자만 또렷하고 나머지(그래프 · 머리 · 도구 · 처음으로)는 흐림
  const [historyOpen, setHistoryOpen] = useState(false)

  return (
    <section
      aria-label="관계 그래프"
      className={cn(
        // 너비(@4xl 등)와 높이(질문 기록 상자 최대 높이 100cqh) 둘 다 이 패널 기준. 높이는 바깥 flex가 정함
        // 테두리 없이 두어 그래프 영역이 상자에 갇혀 보이지 않게
        '[container-type:size] relative isolate min-w-0 overflow-hidden rounded-lg bg-surface',
        className,
      )}
    >
      {canvas}
      {/* 그래프 위에 떠 있는 머리 줄 — 빈 곳은 그래프를 끌 수 있게 통과시킴 */}
      {/* 그래프가 다 안 들어와 위쪽 노드가 머리 밑으로 들어가도 제목 · 필터 버튼이 읽히게 흰 막 (아래로 옅어짐). 누르기는 통과 */}
      <div
        aria-hidden
        style={headBottom === null ? undefined : { height: headBottom + HEAD_FADE }}
        className="pointer-events-none absolute inset-x-0 top-0 h-34 bg-surface mask-b-from-60%"
      />
      {/* 아주 넓으면(@6xl 이상) 질문 · 필터 버튼이 한 줄 양끝. 그보다 좁으면 필터 버튼을 제목 아래 줄로 내림
          (실제 높이를 재서 흰 막 · 그래프 맞춤 여백에 씀) */}
      <div
        ref={headRef}
        className="pointer-events-none absolute inset-x-6 top-5 flex flex-col items-start gap-3 *:pointer-events-auto @6xl:flex-row @6xl:justify-between @6xl:gap-6"
      >
        {header}
        {panelButtons ? (
          <div className="flex max-w-full shrink-0 flex-wrap items-center gap-x-5 gap-y-2">
            {panelButtons}
          </div>
        ) : null}
      </div>
      {/* 질문 기록 뒤를 흐리는 막 (Figma Backdrop Blur · blur/backdrop). 누르면 FollowUpInput이 기록을 닫음 */}
      <div
        aria-hidden
        className={cn(
          // 닫히는 0.24초 동안은 막이 아직 클릭을 받음 (사라지는 기록 줄을 또 누르면 뒤 그래프 노드가 눌려서 방금 되돌린 강조가 풀리지 않게)
          'absolute inset-0 z-10 bg-surface/40 backdrop-blur-backdrop transition-[opacity,visibility] duration-240 motion-reduce:transition-none',
          historyOpen ? 'visible opacity-100' : 'invisible opacity-0',
        )}
      />
      {/* 넓으면 도구 모음은 왼쪽 아래, 질문 입력은 가운데. 좁으면(사이드바 레일 + 필터가 열린 1280px 등)
          입력이 도구 모음과 겹치지 않게 도구 모음 아래로 내려서 오른쪽 확대 버튼 자리만 비우고 꽉 채움 */}
      <div className="pointer-events-none absolute inset-x-6 bottom-5 flex flex-col items-start gap-3 pr-14 @5xl:block @5xl:pr-0">
        <div className="pointer-events-auto @5xl:absolute @5xl:bottom-0 @5xl:left-0">{toolbar}</div>
        {/* 넓으면 입력창이 패널 가운데에 오고 처음으로는 그 오른쪽에 붙음 (둘을 묶어 가운데 두면 왼쪽으로 쏠려 보임).
            양옆 23rem은 왼쪽 도구 모음(배치 · 정렬 · 결과만 보기), 오른쪽 뒤로 · 처음으로 · 확대 버튼 자리 */}
        {/* 질문 기록이 열려도 흐림 막(z-10) 위에 있게 z-20 */}
        <div className="relative z-20 flex w-full flex-col items-center gap-2.5 *:pointer-events-auto @5xl:absolute @5xl:bottom-0 @5xl:left-1/2 @5xl:w-140 @5xl:max-w-[calc(100%-46rem)] @5xl:-translate-x-1/2">
          {inputNotice && (
            <p
              role="status"
              className="pointer-events-none! rounded-full border border-focus bg-selected px-4 py-1.5 text-small-strong whitespace-nowrap text-on-brand shadow-popover select-none"
            >
              {inputNotice}
            </p>
          )}
          <div className="relative flex w-full items-center gap-2">
            <FollowUpInput
              onAsk={onAsk}
              asking={asking}
              disabledHint={askDisabledHint}
              history={history}
              historyOpen={historyOpen}
              onHistoryOpenChange={setHistoryOpen}
              className="min-w-0 flex-1"
            />
            {/* 입력창과 같은 층이라 막에 안 가려서, 열렸을 때 직접 흐리고 못 누르게 함.
                처음으로(36px)는 입력창(52px)보다 낮아서 세로 가운데에 맞춤 */}
            <div
              inert={historyOpen}
              className={cn(
                'shrink-0 transition-[opacity,filter] duration-240 motion-reduce:transition-none @5xl:absolute @5xl:top-1/2 @5xl:left-full @5xl:ml-2 @5xl:-translate-y-1/2',
                historyOpen && 'opacity-60 blur-backdrop',
              )}
            >
              {inputAction}
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
