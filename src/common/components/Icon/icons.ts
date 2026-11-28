// src/assets/icons/*.svg = Figma 컴포넌트 페이지의 icon/* 를 그대로 내보낸 파일
const files = import.meta.glob<string>('/src/assets/icons/*.svg', {
  eager: true,
  query: '?url',
  import: 'default',
})

export const ICON_NAMES = [
  'alert-circle',
  'arrow-up',
  'bar-chart',
  'book',
  'calendar',
  'check',
  'chevron-down',
  'chevron-left',
  'chevron-right',
  'database',
  'eye',
  'eye-off',
  'graph',
  'history',
  'home',
  'inbox',
  'lock',
  'log-out',
  'maximize',
  'minus',
  'more-horizontal',
  'panel-left',
  'panel-right',
  'pencil',
  'pin',
  'plus',
  'search',
  'sliders',
  'sparkle',
  'trash',
  'trend-up',
  'user',
  'x',
] as const

export type IconName = (typeof ICON_NAMES)[number]

export const ICON_URLS = Object.fromEntries(
  ICON_NAMES.map((name) => [name, files[`/src/assets/icons/${name}.svg`]]),
) as Record<IconName, string>
