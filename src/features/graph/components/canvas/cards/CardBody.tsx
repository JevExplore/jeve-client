import type { GraphNodeOf } from '../../../types'
import type { CanvasNode } from '../../../utils/looks'
import { CardLines } from './CardText'

/** 사람 카드 둘째 줄 — 경력 연수 (모르면 사내 참여 프로젝트 수) */
const personSub = ({ attrs }: GraphNodeOf<'person'>) =>
  attrs.careerYears !== null ? `경력 ${attrs.careerYears}년` : `프로젝트 ${attrs.projectCount}개`

/** 카드 안쪽 — 종류마다 글자 순서가 다름 (기술은 SkillCard가 따로 그림). 코드는 노드 id */
export default function CardBody({ node }: { node: CanvasNode }) {
  if (node.cluster) {
    const { hubName, sampleNames, count } = node.cluster
    const samples =
      sampleNames.length > 0
        ? `${sampleNames.slice(0, 2).join(', ')}${count > 2 ? ' 외' : ''}`
        : '눌러서 펼치기'
    return (
      <>
        <CardLines title={hubName} sub={samples} />
        <span className="shrink-0 rounded-full bg-brand px-2 py-0.5 text-caption-strong text-on-brand tabular-nums">
          +{count}
        </span>
      </>
    )
  }

  switch (node.kind) {
    case 'person':
      return <CardLines title={node.name} sub={personSub(node)} />
    case 'project':
      return <CardLines title={node.name} sub={`${node.id} · 프로젝트`} subFirst />
    case 'program':
      return <CardLines title={node.name} sub={`${node.id} · 사업`} subFirst />
    case 'client':
      return <CardLines title={node.name} sub={`고객사 · ${node.id}`} />
    case 'domain':
      return <CardLines title={node.name} sub={`${node.id} · 도메인`} subFirst />
    case 'skill':
      return null
  }
}
