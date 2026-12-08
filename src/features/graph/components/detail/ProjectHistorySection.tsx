import type { PersonDetail } from '../../types'
import { projectBadge } from '../../utils/person-detail'
import ProjectHistoryItem from './ProjectHistoryItem'

export default function ProjectHistorySection({ history }: { history: PersonDetail['history'] }) {
  if (history.length === 0) {
    return <p className="py-6 text-center text-body text-placeholder">보여 줄 프로젝트가 없어요.</p>
  }

  return (
    <ul aria-label="전체 프로젝트 이력" className="flex flex-col gap-2.5">
      {history.map((project) => (
        <ProjectHistoryItem key={project.id} project={project} badge={projectBadge(project)} />
      ))}
    </ul>
  )
}
