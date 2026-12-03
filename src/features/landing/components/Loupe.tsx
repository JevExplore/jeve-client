import loupeUrl from '../assets/loupe.svg'

/** 그림 원본 크기 · 렌즈 자리 (loupe.svg viewBox 310 기준, 렌즈 가운데 120 · 반지름 92) */
const VIEW = 310
const LENS = { cx: 120, r: 92 }
const pct = (v: number) => `${(v / VIEW) * 100}%`

interface LoupeProps {
  size: number
  /** 그림자 세기 0~1 (셋째 장면으로 빨려 들어가며 옅어짐) */
  shadow: number
}

/** 금속 돋보기 그림 — 렌즈 안쪽은 뒤 화면을 살짝 또렷하게(backdrop-filter) */
export default function Loupe({ size, shadow }: LoupeProps) {
  return (
    <div className="pointer-events-none relative select-none" style={{ width: size, height: size }}>
      <div
        className="absolute rounded-full shadow-loupe-glass backdrop-brightness-103 backdrop-contrast-106 backdrop-saturate-112"
        style={{
          left: pct(LENS.cx - LENS.r),
          top: pct(LENS.cx - LENS.r),
          width: pct(LENS.r * 2),
          height: pct(LENS.r * 2),
        }}
      />
      {/* 그림자는 필터를 고정한 아래층의 진하기로만 조절 (필터 값을 매 프레임 바꾸면 커진 돋보기를 통째로 다시 그려 끊김) */}
      <img
        src={loupeUrl}
        alt=""
        width={size}
        height={size}
        className="absolute inset-0 block max-w-none drop-shadow-[12px_22px_26px_var(--color-loupe-shadow)]"
        style={{ opacity: shadow, visibility: shadow < 0.02 ? 'hidden' : 'visible' }}
      />
      <img src={loupeUrl} alt="" width={size} height={size} className="relative block max-w-none" />
    </div>
  )
}
