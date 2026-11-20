import jeveLogoWhite from '@/assets/logos/jeve-logo-white.svg'

import brandShape from '../assets/brand-shape.svg'
import sphereL from '../assets/sphere-l.svg'
import sphereM from '../assets/sphere-m.svg'

/**
 * Figma 로그인 카드 왼쪽 (Brand Shape · Sphere · Brand Copy)
 * 원 SVG는 그림자 여백까지 포함해서 Figma 원 위치보다 조금 바깥에 놓음
 */
export default function BrandPanel() {
  return (
    <div className="relative h-full w-120 shrink-0">
      <img src={brandShape} alt="" className="absolute inset-0 size-full" />
      <img src={sphereL} alt="" className="absolute top-96.5 -left-134.5 size-189 max-w-none" />
      <img src={sphereM} alt="" className="absolute top-94 left-65.5 size-64 max-w-none" />

      <div className="absolute top-16 left-16 flex w-85 flex-col text-on-brand">
        <img src={jeveLogoWhite} alt="JevE" className="self-start" />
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
