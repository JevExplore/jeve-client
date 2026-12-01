import type { CanvasNode } from '../../../utils/looks'
import { CardLines } from './CardText'

/** 카드 안쪽 — 종류마다 글자 순서가 다름 (기술은 SkillCard가 따로 그림) */
export default function CardBody({ node }: { node: CanvasNode }) {
  switch (node.card) {
    case 'result':
    case 'person':
      return <CardLines title={node.name} sub={node.caption} />
    case 'project':
      return <CardLines title={node.name} sub={`${node.code} · 프로젝트`} subFirst />
    case 'program':
      return <CardLines title={node.name} sub={`${node.code} · 사업`} subFirst />
    case 'client':
      return <CardLines title={node.name} sub={`고객사 · ${node.code}`} />
    case 'domain':
      return (
        <CardLines
          title={node.name}
          sub={node.code ? `${node.code} · 도메인` : '도메인'}
          subFirst
        />
      )
    case 'skill':
      return null
  }
}
