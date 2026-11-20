import type { ReactNode } from 'react'

import decoBottomLeft from '../assets/bg-deco-bottom-left.svg'
import decoTop from '../assets/bg-deco-top.svg'

/**
 * Figma F1 Peach 배경 — 복숭아색 그라데이션 + 모서리 원 2개
 * 데스크톱 전용 (Figma 1440×900 기준). 카드보다 좁은 창에서는 잘리지 않고 가로 스크롤
 */
export default function LoginBackground({ children }: { children: ReactNode }) {
  return (
    <div className="relative flex min-h-screen min-w-fit items-center justify-center overflow-clip bg-linear-148/srgb from-peach-25 via-peach-50 via-60% to-peach-150 px-10 py-37.5">
      <img
        src={decoTop}
        alt=""
        className="pointer-events-none absolute -top-102.5 -right-97.5 max-w-none"
      />
      <img
        src={decoBottomLeft}
        alt=""
        className="pointer-events-none absolute -bottom-87.5 -left-72.5 max-w-none"
      />
      {children}
    </div>
  )
}
