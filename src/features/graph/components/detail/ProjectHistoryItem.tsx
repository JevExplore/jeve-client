import type { ProjectHistory } from '../../types'
import { projectMetaLabel } from '../../utils/person-detail'

interface ProjectHistoryItemProps {
  project: ProjectHistory
  /** 왼쪽 남색 칸 (사업 안 단계 '3차' 또는 시작 연도 '2024') */
  badge: string
}

/** Figma Person Detail Modal – Project (96:80): 단계 · 이름 · 코드 · 기간 · 역할 · 기술 · 원천 표기 */
export default function ProjectHistoryItem({ project, badge }: ProjectHistoryItemProps) {
  const meta = projectMetaLabel(project)

  return (
    <li className="flex gap-3.5 rounded-tile bg-page px-4 py-3">
      <span className="flex size-11 shrink-0 items-center justify-center rounded-popover bg-selected text-body-strong text-on-brand">
        {badge}
      </span>
      <div className="flex min-w-0 flex-1 flex-col gap-0.75">
        <p className="text-label-strong text-primary">{project.name}</p>
        {meta && <p className="text-small text-secondary">{meta}</p>}
        {project.skills.length > 0 && (
          <p className="text-small text-secondary">{project.skills.join(' · ')}</p>
        )}
        {project.sourceName && (
          <p className="text-caption text-placeholder">원천 표기 · {project.sourceName}</p>
        )}
      </div>
    </li>
  )
}
