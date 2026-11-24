import { useEffect, useState } from 'react'

import swallowLogo from '@/assets/logos/jeve-swallow.svg'
import { cn } from '@/common/utils/cn'

interface AdminIntroProps {
  adminName: string
  /** 다 사라진 뒤 호출 */
  onDone: () => void
}

// 제비가 날아와 앉는 1.4초 + 인사를 읽을 시간 → 0.7초 동안 홈으로 넘어감
const SHOW_MS = 2600
const FADE_MS = 700

/** 관리자 첫 인사 — 흐린 홈 위로 제비가 날아오고 인사말이 떴다가 사라짐 (Figma 122:2098) */
export default function AdminIntro({ adminName, onDone }: AdminIntroProps) {
  const [leaving, setLeaving] = useState(false)

  useEffect(() => {
    const timer = setTimeout(() => setLeaving(true), SHOW_MS)
    // 누르거나 Esc로 바로 넘기기
    const skip = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setLeaving(true)
    }
    window.addEventListener('keydown', skip)
    return () => {
      clearTimeout(timer)
      window.removeEventListener('keydown', skip)
    }
  }, [])

  useEffect(() => {
    if (!leaving) return
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const timer = setTimeout(onDone, reduceMotion ? 0 : FADE_MS)
    return () => clearTimeout(timer)
  }, [leaving, onDone])

  return (
    // 마우스로 누르면 넘기기 (키보드는 Esc) — 화면 읽기 도구에는 인사말만 읽힘
    <div
      onClick={() => setLeaving(true)}
      className={cn(
        'fixed inset-0 z-30 flex items-center justify-center overflow-hidden bg-surface/80 backdrop-blur-lg transition-opacity duration-700 ease-out motion-reduce:transition-none',
        leaving && 'pointer-events-none opacity-0',
      )}
    >
      {/* 가운데 은은한 복숭아빛 */}
      <span aria-hidden className="absolute size-180 rounded-full bg-peach-200/45 blur-3xl" />

      <div
        className={cn(
          'relative flex flex-col items-center gap-3.5 transition-transform duration-700 ease-out motion-reduce:transition-none',
          leaving && '-translate-y-4',
        )}
      >
        {/* 바깥: 곡선 경로로 날아옴 · 안쪽: 날갯짓 */}
        <span className="mb-1.5 animate-fly-in motion-reduce:animate-none">
          <img src={swallowLogo} alt="" className="animate-flap motion-reduce:animate-none" />
        </span>
        <div
          role="status"
          className="flex animate-fade-up flex-col items-center gap-3.5 motion-reduce:animate-none"
        >
          <p className="text-title-display text-primary">안녕하십니까, {adminName} 관리자님</p>
          <p className="text-title-panel font-normal text-secondary">오늘도 좋은 하루입니다.</p>
        </div>
      </div>
    </div>
  )
}
