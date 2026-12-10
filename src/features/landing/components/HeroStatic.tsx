import { useState } from 'react'

import { cn } from '@/common/utils/cn'

import { CENTER_NODE_ID, LANDING_EDGES, LANDING_NODES, LANDING_POINTS } from '../constants'

/** 좁은 창 · 움직임 줄이기 설정 — 스크롤 연출 없이 세 장면 글만 차례로 (관계는 사람 칩으로 골라 목록) */
export default function HeroStatic() {
  const [selectedId, setSelectedId] = useState(CENTER_NODE_ID)
  const people = LANDING_NODES.filter((node) => node.kind === 'person')
  const edges = LANDING_EDGES.filter((e) => e.from === selectedId || e.to === selectedId)

  return (
    <section
      id="hero"
      className="bg-page px-landing-gutter pt-[calc(var(--spacing-landing-nav)+1rem)]"
    >
      <div className="mx-auto max-w-350 pb-14">
        <h1 className="text-landing-hero text-primary">
          흩어진 이력을
          <br />
          연결하다<span className="text-brand">.</span>
        </h1>
        <p className="mt-4 text-landing-lead text-secondary">
          JevE는 구성원 프로필에 제각각 적힌 프로젝트 이력을 하나로 묶고,
          사람·프로젝트·고객사·기술을 그래프로 이어 관계를 따라 사람을 찾는 인재 탐색 서비스입니다.
        </p>
      </div>

      <div className="mx-auto max-w-350 border-t border-subtle py-14">
        <h2 className="text-landing-section text-primary">하나로 묶고, 관계로 잇습니다.</h2>
        <div className="mt-8 space-y-6">
          {LANDING_POINTS.map((point) => (
            <div key={point.no} className="border-t border-subtle pt-4">
              <span className="text-small-medium text-placeholder tabular-nums">{point.no}</span>
              <h3 className="mt-1.5 text-landing-point text-primary">{point.title}</h3>
              <p className="mt-1.5 text-body-large whitespace-pre-line text-secondary">
                {point.body}
              </p>
            </div>
          ))}
        </div>
      </div>

      <div className="mx-auto max-w-350 border-t border-subtle py-14">
        <h2 className="text-landing-title text-primary">돋보기 너머, 유기적으로 이어진 사람들</h2>
        <div className="mt-5 flex flex-wrap gap-1.5">
          {people.map((person) => (
            <button
              key={person.id}
              type="button"
              aria-pressed={selectedId === person.id}
              onClick={() => setSelectedId(person.id)}
              className={cn(
                'rounded-full border px-3 py-1 text-small-medium',
                selectedId === person.id
                  ? 'border-selected bg-selected text-on-brand'
                  : 'border-subtle bg-surface text-secondary',
              )}
            >
              {person.label}
            </button>
          ))}
        </div>
        <ul className="mt-4 space-y-2">
          {edges.map((edge) => {
            const otherId = edge.from === selectedId ? edge.to : edge.from
            return (
              <li
                key={`${edge.from}-${edge.to}`}
                className="flex items-center justify-between gap-3 rounded-md border border-subtle bg-surface px-3 py-2.5"
              >
                <span className="text-small-strong text-primary">
                  {LANDING_NODES.find((n) => n.id === otherId)?.label}
                </span>
                <span className="text-caption text-secondary">{edge.reason}</span>
              </li>
            )
          })}
        </ul>
      </div>
    </section>
  )
}
