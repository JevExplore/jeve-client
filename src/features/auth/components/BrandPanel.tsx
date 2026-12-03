import { motion } from 'motion/react'
import { Link } from 'react-router'

import { JevELogo } from '@/common/components'
import { PATHS } from '@/router/paths'

import sphereL from '../assets/sphere-l.svg'
import BrandWave from './BrandWave'

/**
 * Figma 로그인 카드 왼쪽 (Brand Shape · Sphere · Brand Copy)
 * 오른쪽 물결 경계가 출렁이고 (BrandWave), 아래 큰 공은 물에 뜬 듯 떠다님
 * 원 SVG는 그림자 여백까지 포함해서 Figma 원 위치보다 조금 바깥에 놓음
 */
export default function BrandPanel() {
  return (
    <div className="relative h-full w-120 shrink-0">
      <BrandWave className="absolute inset-0 size-full overflow-visible" />
      <motion.img
        src={sphereL}
        alt=""
        className="absolute top-96.5 -left-134.5 size-189 max-w-none"
        animate={{ x: [0, 14, -10, 0], y: [0, -22, -8, 0], rotate: [0, 4, -3, 0] }}
        transition={{ duration: 13, ease: 'easeInOut', repeat: Infinity }}
      />

      <div className="absolute top-16 left-16 flex w-85 flex-col text-on-brand">
        {/* 로고를 누르면 첫 화면(랜딩)으로 */}
        <Link
          to={PATHS.LANDING}
          aria-label="JevE 첫 화면으로"
          className="self-start rounded-md focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-focus"
        >
          <JevELogo className="block h-10" />
        </Link>
        <p className="mt-24 text-label-eyebrow">WELCOME</p>
        <p className="mt-3 text-title-display">
          JevE에 오신 것을
          <br />
          환영합니다
        </p>
      </div>
    </div>
  )
}
