import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'

import type { NormalizationProgress } from '../types'
import NormalizationProgressCard from './NormalizationProgressCard'

const render = (progress: NormalizationProgress) =>
  renderToStaticMarkup(createElement(NormalizationProgressCard, { progress }))

const BASE: NormalizationProgress = {
  unit: 'cell',
  total: 30,
  autoConfirmed: 20,
  reviewed: 5,
  pending: 3,
  inProgress: 0,
}

/** 막대 칸의 flex-grow 값들 (막대 = role=img 안의 span) */
const segmentGrows = (html: string) => {
  const bar = html.slice(html.indexOf('role="img"'))
  return [...bar.matchAll(/class="(bg-data-[a-z]+)" style="flex-grow:(\d+)"/g)].map((m) => [
    m[1],
    Number(m[2]),
  ])
}

describe('정규화 진행률 카드', () => {
  it('수정 요청이 있으면 막대에 자기 칸과 범례를 준다', () => {
    const html = render({ ...BASE, held: 2 })
    expect(html).toContain('수정 요청 2건')
    expect(segmentGrows(html)).toEqual([
      ['bg-data-positive', 20],
      ['bg-data-negative', 5],
      ['bg-data-idle', 3],
      ['bg-data-held', 2],
    ])
  })

  it('수정 요청이 없으면 막대 칸도 범례도 없다', () => {
    const html = render(BASE)
    expect(html).not.toContain('수정 요청')
    expect(segmentGrows(html).map(([key]) => key)).toEqual([
      'bg-data-positive',
      'bg-data-negative',
      'bg-data-idle',
    ])
  })

  it('칸 단위는 건, 옛 jev(행 단위)는 행으로 쓰고 대기 카드 수를 덧붙인다', () => {
    expect(render(BASE)).toContain('대기 3건')
    const legacy = render({ ...BASE, unit: 'row', pendingCards: 4 })
    expect(legacy).toContain('대기 3행')
    expect(legacy).toContain('검토 대기 카드 4건')
  })

  it('항목 안은 줄바꿈하지 않고 항목 사이에서만 줄이 바뀌게 한다', () => {
    const html = render({ ...BASE, held: 2, inProgress: 1 })
    expect(html).toContain('whitespace-nowrap')
    expect(html).toContain('flex-wrap')
  })
})
