import { motion } from 'motion/react'

/** 오른쪽 경계 모양 3개 — 같은 명령 구조(H · C · C)라 사이를 부드럽게 이어 감 (Figma Brand Shape가 첫 모양) */
const SHAPES = [
  'M0 0H420C500 110 430 250 455 380C472 470 430 540 395 600H0V0Z',
  'M0 0H432C468 130 462 240 440 372C422 482 452 546 410 600H0V0Z',
  'M0 0H410C488 92 412 268 464 394C486 462 418 530 386 600H0V0Z',
]

/**
 * 로그인 카드 왼쪽 빨간 면 (Figma Brand Shape) — 오른쪽 물결 경계가 물 흐르듯 천천히 출렁임
 * 끝에서 처음 모양으로 돌아와 끊김 없이 반복
 */
export default function BrandWave({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 480 600" preserveAspectRatio="none" aria-hidden className={className}>
      <defs>
        <linearGradient id="brand-wave-fill" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="var(--color-sk-red)" />
          <stop offset="0.6" stopColor="var(--color-red-550)" />
          <stop offset="1" stopColor="var(--color-orange-500)" />
        </linearGradient>
      </defs>
      <motion.path
        fill="url(#brand-wave-fill)"
        initial={{ d: SHAPES[0] }}
        animate={{ d: [...SHAPES, SHAPES[0]] }}
        transition={{ duration: 14, ease: 'easeInOut', repeat: Infinity }}
      />
    </svg>
  )
}
