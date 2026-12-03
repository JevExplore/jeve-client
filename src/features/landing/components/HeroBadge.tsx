import {
  motion,
  useMotionTemplate,
  useMotionValue,
  useReducedMotion,
  useSpring,
  useTransform,
} from 'motion/react'
import { useEffect, useRef, type CSSProperties, type PointerEvent, type Ref } from 'react'

import skLogoSvg from '@/assets/logos/sk-logo.svg?raw'
import { JevELogo } from '@/common/components'

interface HeroBadgeProps {
  ref?: Ref<HTMLDivElement>
  /** 사원증 구석 SK 로고 — 스크롤하면 이 자리에서 나비 점으로 흩어짐 */
  logoRef?: Ref<HTMLDivElement>
  style?: CSSProperties
  logoStyle?: CSSProperties
  /** 스크롤 전: 마우스로 기울이고 끌어서 흔들 수 있음 */
  interactive?: boolean
}

const SKILLS = ['Neo4j', 'GraphDB', 'Spring Boot', 'Kubernetes']

/** SK 로고 파일에서 'SK' 글자(앞 두 조각)를 빼고 나비 날개 조각만 그대로 가져옴 (다시 그리지 않음) */
const SK_WINGS = [...skLogoSvg.matchAll(/<path[^>]*\sd="([^"]+)"[^>]*fill="([^"]+)"/g)]
  .slice(2)
  .map(([, d, fill]) => ({ d, orange: fill.toUpperCase() === '#F47725' }))

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v))
/** 끈 거리(px) → 흔들림 각도(deg) */
const SWING_PER_PX = 0.11

/**
 * 첫 장면 사원증 — 흩어진 이력이 묶인 하나의 프로필
 * 목줄째 위에서 툭 내려오고, 마우스를 올리면 3D로 기울고, 끌면 집게를 축으로 흔들림
 * 이름 · 경력 · 얼굴은 예시 (실제 인물 아님)
 */
export default function HeroBadge({
  ref,
  logoRef,
  style,
  logoStyle,
  interactive = false,
}: HeroBadgeProps) {
  // 카드 위 마우스 자리 (-0.5 ~ 0.5)
  const mx = useMotionValue(0)
  const my = useMotionValue(0)
  const tiltSpring = { stiffness: 170, damping: 18 }
  const rotateY = useSpring(
    useTransform(mx, (v) => v * 24),
    tiltSpring,
  )
  const rotateX = useSpring(
    useTransform(my, (v) => -v * 16),
    tiltSpring,
  )
  // 끌었다 놓으면 집게를 축으로 몇 번 흔들리다 멈춤
  const swingTarget = useMotionValue(0)
  const swing = useSpring(swingTarget, { stiffness: 60, damping: 3.2, mass: 0.9 })
  const sheenX = useTransform(mx, (v) => 50 + v * 120)
  const sheenY = useTransform(my, (v) => 50 + v * 120)
  const sheenOn = useSpring(0, { stiffness: 120, damping: 20 })
  const sheen = useMotionTemplate`radial-gradient(circle at ${sheenX}% ${sheenY}%, color-mix(in srgb, var(--color-white) 60%, transparent), transparent 58%)`
  const dragRef = useRef<{ x: number; id: number } | null>(null)
  const reduceMotion = useReducedMotion()

  // 목줄째 내려와 닿는 순간 양옆으로 몇 번 흔들리다 멈춤
  useEffect(() => {
    if (reduceMotion) return
    const push = window.setTimeout(() => swingTarget.set(7), 620)
    const settle = window.setTimeout(() => swingTarget.set(0), 820)
    return () => {
      window.clearTimeout(push)
      window.clearTimeout(settle)
    }
  }, [reduceMotion, swingTarget])

  // 스크롤을 시작하면 손을 뗀 것처럼 바로 섬 (로고 자리에서 나비 점이 나와야 해서)
  useEffect(() => {
    if (interactive) return
    dragRef.current = null
    mx.set(0)
    my.set(0)
    swingTarget.set(0)
    sheenOn.set(0)
  }, [interactive, mx, my, swingTarget, sheenOn])

  const handleMove = (event: PointerEvent<HTMLDivElement>) => {
    if (!interactive) return
    const rect = event.currentTarget.getBoundingClientRect()
    mx.set(clamp((event.clientX - rect.left) / rect.width - 0.5, -0.5, 0.5))
    my.set(clamp((event.clientY - rect.top) / rect.height - 0.5, -0.5, 0.5))
    sheenOn.set(1)
    if (dragRef.current) {
      swingTarget.set(clamp((event.clientX - dragRef.current.x) * SWING_PER_PX, -26, 26))
    }
  }
  const handleDown = (event: PointerEvent<HTMLDivElement>) => {
    if (!interactive) return
    event.preventDefault()
    event.currentTarget.setPointerCapture(event.pointerId)
    dragRef.current = { x: event.clientX - swingTarget.get() / SWING_PER_PX, id: event.pointerId }
  }
  const release = (event: PointerEvent<HTMLDivElement>) => {
    if (dragRef.current?.id !== event.pointerId) return
    event.currentTarget.releasePointerCapture(event.pointerId)
    dragRef.current = null
    swingTarget.set(0)
  }
  const handleLeave = () => {
    if (dragRef.current) return
    mx.set(0)
    my.set(0)
    sheenOn.set(0)
  }

  return (
    <div
      ref={ref}
      style={style}
      className="relative w-full origin-top select-none"
      aria-hidden="true"
    >
      {/* 처음 뜰 때 목줄째 위에서 내려와 살짝 튕김 */}
      <motion.div
        initial={{ y: '-75vh' }}
        animate={{ y: 0 }}
        transition={{ type: 'spring', stiffness: 75, damping: 11, mass: 1.1, delay: 0.15 }}
        className="relative perspective-[1400px]"
      >
        {/* 목줄 (짜임 줄무늬) */}
        <div className="absolute -top-[150vh] left-1/2 h-[150vh] w-7 -translate-x-1/2 overflow-hidden rounded-sm bg-sk-navy">
          <div className="absolute inset-y-0 left-1 w-px bg-white/15" />
          <div className="absolute inset-y-0 right-1 w-px bg-white/15" />
          <div className="absolute inset-0 bg-[repeating-linear-gradient(180deg,transparent_0_10px,color-mix(in_srgb,var(--color-white)_6%,transparent)_10px_12px)]" />
        </div>

        <motion.div
          style={{ rotateX, rotateY, rotateZ: swing, transformOrigin: '50% 0%' }}
          onPointerMove={handleMove}
          onPointerDown={handleDown}
          onPointerUp={release}
          onPointerCancel={release}
          onPointerLeave={handleLeave}
          className={
            interactive
              ? 'pointer-events-auto relative cursor-grab touch-none transform-3d active:cursor-grabbing'
              : 'relative transform-3d'
          }
        >
          {/* 집게 (금속) */}
          <div className="absolute -top-4 left-1/2 z-20 h-8 w-16 -translate-x-1/2 rounded-md bg-linear-to-b from-gray-100 to-gray-300 shadow-raised">
            <div className="absolute inset-x-2 top-1 h-px bg-white" />
            <div className="absolute bottom-1.5 left-1/2 h-2 w-8 -translate-x-1/2 rounded-full bg-gray-400/50" />
          </div>

          {/* 카드 두께 (기울이면 옆면이 보임) */}
          <div
            className="absolute inset-0 rounded-xl bg-gray-300"
            style={{ transform: 'translateZ(-9px)' }}
          />
          <div
            className="absolute inset-0 rounded-xl bg-gray-200"
            style={{ transform: 'translateZ(-4px)' }}
          />

          <div className="relative rounded-xl bg-white shadow-modal">
            <div className="relative h-36 overflow-hidden rounded-t-xl bg-sk-navy px-7 pt-8">
              {/* 띠 위 은은한 빛 · 점 무늬 */}
              <div className="absolute inset-0 bg-linear-to-br from-transparent to-sk-blue/25" />
              <div className="absolute inset-0 bg-[radial-gradient(color-mix(in_srgb,var(--color-white)_14%,transparent)_1px,transparent_1.4px)] bg-size-[12px_12px]" />
              <div className="absolute top-4 left-1/2 h-3 w-20 -translate-x-1/2 rounded-full bg-page" />
              <JevELogo tone="white" className="relative h-6" />
              <div
                ref={logoRef}
                style={logoStyle}
                className="absolute top-7 right-7 h-7 w-[2.1875rem]"
              >
                <svg viewBox="13.5 0 25 20" className="size-full" aria-hidden="true">
                  {SK_WINGS.map((wing) => (
                    <path
                      key={wing.d.slice(0, 24)}
                      d={wing.d}
                      className={wing.orange ? 'fill-sk-orange' : 'fill-sk-red'}
                    />
                  ))}
                </svg>
              </div>
            </div>
            <div className="relative px-7 pb-7">
              <Avatar />
              <p className="mt-4 text-title-page text-primary">홍길동</p>
              <p className="mt-1 text-body-strong text-secondary">PL · 백엔드 · 금융 도메인</p>
              <ul className="mt-5 flex flex-wrap gap-2">
                {SKILLS.map((skill) => (
                  <li
                    key={skill}
                    className="rounded-full bg-navy-50 px-3 py-1.5 text-small-strong text-primary"
                  >
                    {skill}
                  </li>
                ))}
              </ul>
              <div className="mt-6 border-t border-subtle pt-4 text-small text-secondary">
                <p>
                  <span className="text-small-strong text-primary">JevE 프로젝트</span> · 2026
                </p>
                <p className="mt-1">A은행 차세대 시스템 구축 · 2024</p>
                <p className="mt-1">표기 3건 → 1건으로 묶음</p>
              </div>
            </div>

            {/* 마우스를 따라 움직이는 빛 반사 */}
            <motion.div
              style={{ backgroundImage: sheen, opacity: sheenOn }}
              className="pointer-events-none absolute inset-0 rounded-xl mix-blend-overlay"
            />
          </div>
        </motion.div>
      </motion.div>
    </div>
  )
}

/** 사원증 사진 자리 — 실제 사진 대신 단순한 인물 그림 (머리 · 어깨 · 셔츠 깃) */
function Avatar() {
  return (
    <div className="relative -mt-14 size-28 overflow-hidden rounded-full border-[6px] border-white bg-linear-to-br from-peach-50 to-peach-150 shadow-raised">
      <svg viewBox="0 0 100 100" className="absolute inset-0 size-full">
        {/* 어깨 · 재킷 */}
        <path d="M14 104c2-20 16-31 36-31s34 11 36 31z" className="fill-sk-navy" />
        {/* 셔츠 깃 */}
        <path d="M40 74l10 13 10-13z" className="fill-white" />
        {/* 목 · 얼굴 */}
        <rect x="43" y="56" width="14" height="16" rx="6" className="fill-orange-100" />
        <circle cx="50" cy="44" r="17" className="fill-orange-100" />
        {/* 머리카락 */}
        <path
          d="M33 43c0-12 8-19 18-19s17 7 17 17c-5-6-13-8-21-6-6 1-10 4-14 8z"
          className="fill-gray-800"
        />
      </svg>
    </div>
  )
}
