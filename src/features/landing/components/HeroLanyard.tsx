import { useCallback, useEffect, useMemo, useState, type Ref } from 'react'

import { BADGE_PEOPLE } from '../constants'
import { BADGE, loadBadgeFonts, loadBadgePhoto } from '../utils/paint-badge'
import Lanyard, { type CardMaterial, type LanyardApi } from './lanyard/Lanyard'

/**
 * 첫 장면 3D 사원증 설정 — 바꿀 일이 있으면 여기만 고치면 됨
 * 카드 그림을 이미지로 바꾸려면 FRONT_IMAGE · BACK_IMAGE에 public 경로를 넣음 (예: '/assets/lanyard/card-front.png')
 * 목줄 무늬는 STRAP_IMAGE (가로로 긴 그림, 끈 방향으로 반복됨). 비워 두면 연한 베이지 끈 (FRAMING.strapStyle로 두 갈래 · 띠 선택)
 */
const FRONT_IMAGE: string | undefined = undefined
const BACK_IMAGE: string | undefined = undefined
const STRAP_IMAGE: string | undefined = undefined

/** 카드 재질 (거칠기 · 금속감 · 코팅) */
const CARD_MATERIAL: CardMaterial = {
  roughness: 0.48,
  metalness: 0,
  clearcoat: 0.9,
  clearcoatRoughness: 0.1,
}

const PHYSICS = {
  /** 중력 0~3 (1이 기본) */
  gravity: 1,
  /** 흔들림이 잦아드는 정도 0~1 */
  damping: 0.5,
  /** 끈이 늘었다 돌아오는 정도 0~1 */
  elasticity: 0.5,
  /** 가만히 있을 때 바람에 살랑이는 정도 0~1 */
  breeze: 0.45,
}

/** 화면 안 카드 크기 · 끈 길이 (둘 다 컨테이너 높이 비율) · 카메라 자리 (비우면 크기에 맞춰 알아서) */
const FRAMING = {
  /** 끈 매단 자리 — left는 화면 너비 27% */
  anchor: 'left' as const,
  size: 0.48,
  strapLength: 0.84,
  /** 목줄 — cords: 실제 사원증처럼 가는 끈 두 갈래가 집게 없이 케이스 위에 바로 꽂힘 / band: 넓은 띠 한 줄 + 집게 */
  strapStyle: 'cords' as const,
  /** 끈 폭 (두 갈래면 두 끈 사이 간격) — 케이스 위 덮개 양쪽에 맞춤 */
  strapWidth: 1.3,
  cameraPosition: undefined as [number, number, number] | undefined,
}

/** 색은 globals.css 토큰에서 읽음 (집게 · 목줄 · 카드 옆면) */
const readColors = () => {
  const css = getComputedStyle(document.documentElement)
  const read = (name: string) => css.getPropertyValue(name).trim()
  return {
    clip: read('--color-gray-200'),
    strap: read('--color-peach-50'),
    card: read('--color-white'),
    page: read('--background-color-page'),
  }
}

export interface HeroLanyardProps {
  apiRef?: Ref<LanyardApi>
  /** 스크롤 전: 끌고 던지고 눌러서 뒤집을 수 있음 */
  interactive: boolean
  /** 앞면 SK 로고 진하기 (스크롤하면 점으로 바뀌며 사라짐) */
  logoAlpha: number
  /** 3D를 못 그림 (WebGL 없음) */
  onUnavailable: () => void
  /** 첫 3D 프레임이 그려진 직후 호출 */
  onReady?: () => void
  /** 위에서 떨어지는 등장 연출 사용 여부 (물결 전환 복귀 시에는 꺼서 바로 보이게) */
  intro?: boolean
}

/**
 * 첫 장면 사원증 — React Bits Lanyard에 JevE 사원증 앞뒤를 그려 붙임
 * 위에서 끈째 떨어져 흔들리고, 끌면 끈이 늘었다 돌아오고, 짧게 누르면 뒤집힘
 * 이름은 열 때마다 팀원(BADGE_PEOPLE) 중 한 명, 뒷면은 그 사람 증명사진 · 역할
 */
export default function HeroLanyard({
  apiRef,
  interactive,
  logoAlpha,
  onUnavailable,
  onReady,
  intro = true,
}: HeroLanyardProps) {
  const [colors] = useState(readColors)
  // 열 때마다 팀원 한 명을 골라 사원증에 적음 (뒷면 증명사진은 불러온 뒤 다시 그림)
  const [member] = useState(() => BADGE_PEOPLE[Math.floor(Math.random() * BADGE_PEOPLE.length)])
  const [photo, setPhoto] = useState<HTMLImageElement | null>(null)
  useEffect(() => {
    let alive = true
    loadBadgePhoto(member.photo).then(
      (image) => {
        if (alive) setPhoto(image)
      },
      () => {},
    )
    return () => {
      alive = false
    }
  }, [member.photo])
  const person = useMemo(() => ({ ...member, photo }), [member, photo])
  const [fontsReady, setFontsReady] = useState(false)
  useEffect(() => {
    let alive = true
    void loadBadgeFonts(member.name).then(() => {
      if (alive) setFontsReady(true)
    })
    return () => {
      alive = false
    }
  }, [member.name])

  // 로고는 몇 단계로만 바꿔 다시 그림 (매 프레임 카드 그림을 새로 올리지 않게)
  const logoStep = Math.round(logoAlpha * 8) / 8
  const paintFront = useCallback(
    (ctx: CanvasRenderingContext2D, width: number, height: number) =>
      BADGE.front(ctx, width, height, logoStep, person),
    [logoStep, person],
  )

  const paintBack = useCallback(
    (ctx: CanvasRenderingContext2D, width: number, height: number) =>
      BADGE.back(ctx, width, height, 1, person),
    [person],
  )

  return (
    <Lanyard
      apiRef={apiRef}
      onUnavailable={onUnavailable}
      onReady={onReady}
      frontImage={FRONT_IMAGE}
      backImage={BACK_IMAGE}
      strapImage={STRAP_IMAGE}
      paintFront={FRONT_IMAGE ? undefined : paintFront}
      paintBack={BACK_IMAGE ? undefined : paintBack}
      paintKey={`${logoStep}|${fontsReady}|${photo ? 'photo' : ''}`}
      material={CARD_MATERIAL}
      clipColor={colors.clip}
      strapColor={colors.strap}
      strapStyle={FRAMING.strapStyle}
      strapWidth={FRAMING.strapWidth}
      shadow
      cardColor={colors.card}
      background={colors.page}
      transparent
      cameraPosition={FRAMING.cameraPosition}
      orientation={BADGE.orientation}
      anchor={FRAMING.anchor}
      size={FRAMING.size}
      strapLength={FRAMING.strapLength}
      gravity={PHYSICS.gravity}
      damping={PHYSICS.damping}
      elasticity={PHYSICS.elasticity}
      breeze={interactive ? PHYSICS.breeze : 0}
      interactive={interactive}
      intro={intro}
      finish="glossy"
      cornerRadius={0.3}
      metal="silver"
    />
  )
}
