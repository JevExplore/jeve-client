import type { ReactNode } from 'react'
import { motion } from 'motion/react'

import decoBottomLeft from '../assets/bg-deco-bottom-left.svg'
import decoTop from '../assets/bg-deco-top.svg'

/**
 * Figma F1 Peach 배경 — 복숭아색 그라데이션 + 모서리 원 2개 (박자를 달리해 천천히 흘러 다님)
 * 데스크톱 전용 (Figma 1440×900 기준). 카드보다 좁은 창에서는 잘리지 않고 가로 스크롤
 * 세 줄(위 여백 · 카드 · 아래 여백)로 나눠 창 높이를 위아래 여백이 반씩 나눠 가짐 — 900px 창이면 Figma처럼 150px씩,
 * 노트북처럼 낮은 창이면 같이 줄어서 카드와 바닥 표시가 한 화면에 들어옴. 아래 줄은 바닥 표시 자리만큼은 남김
 * 높이를 창 높이로 정해 둬야 1fr이 남는 자리를 나눔 (min-h만 주면 두 줄 중 큰 쪽에 맞춰 둘 다 커짐). 더 낮은 창이면 min-h-fit으로 늘어나 스크롤
 */
export default function LoginBackground({ children }: { children: ReactNode }) {
  return (
    <div className="relative grid h-screen min-h-fit min-w-fit grid-rows-[minmax(--spacing(10),1fr)_auto_minmax(--spacing(29),1fr)] justify-items-center overflow-clip bg-linear-148/srgb from-peach-25 via-peach-50 via-60% to-peach-150 px-10">
      <motion.img
        src={decoTop}
        alt=""
        className="pointer-events-none absolute -top-102.5 -right-97.5 max-w-none"
        animate={{ x: [0, -48, 0], y: [0, 36, 0], scale: [1, 1.06, 1] }}
        transition={{ duration: 19, ease: 'easeInOut', repeat: Infinity }}
      />
      <motion.img
        src={decoBottomLeft}
        alt=""
        className="pointer-events-none absolute -bottom-87.5 -left-72.5 max-w-none"
        animate={{ x: [0, 56, 0], y: [0, -40, 0], scale: [1, 1.08, 1] }}
        transition={{ duration: 23, ease: 'easeInOut', repeat: Infinity }}
      />
      {children}
    </div>
  )
}
