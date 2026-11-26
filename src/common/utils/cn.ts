import { clsx, type ClassValue } from 'clsx'
import { extendTailwindMerge } from 'tailwind-merge'

// globals.css의 글자 스타일 토큰. 등록하지 않으면 text-title-page(크기)와
// text-primary(색)를 같은 그룹으로 보고 하나를 지워버림
const TEXT_STYLES = [
  'title-page',
  'title-panel',
  'title-display',
  'title-hero',
  'title-large',
  'title-initial',
  'title-profile',
  'title-card',
  'label-eyebrow',
  'label-button',
  'label-strong',
  'label-nav',
  'body-input',
  'body-lead',
  'body-large',
  'body-strong',
  'body-medium',
  'body',
  'small-strong',
  'small-medium',
  'small',
  'caption-strong',
  'caption',
  'badge',
]

const twMerge = extendTailwindMerge({
  extend: {
    classGroups: {
      'font-size': [{ text: TEXT_STYLES }],
      'border-w': [{ border: ['thick'] }],
      shadow: [
        {
          shadow: [
            'raised',
            'float',
            'card',
            'composer',
            'popover',
            'floating',
            'tooltip',
            'selected',
            'modal',
          ],
        },
      ],
    },
  },
})

/** 조건부 클래스 + Tailwind 클래스 충돌 정리 (뒤에 온 클래스가 이김) */
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}
