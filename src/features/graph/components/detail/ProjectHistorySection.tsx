import { useState } from 'react'

import { Tabs, type TabOption } from '@/common/components'

import type { PersonDetail } from '../../types'
import { projectBadge } from '../../utils/person-detail'
import ProjectHistoryItem from './ProjectHistoryItem'

type HistoryTab = 'business' | 'history'

interface ProjectHistorySectionProps {
  businessProjects: PersonDetail['businessProjects']
  history: PersonDetail['history']
}

/** Figma Person Detail Modal – Tabs · Projects (96:70 · 96:79): 이 사업 프로젝트 / 전체 이력 */
export default function ProjectHistorySection({
  businessProjects,
  history,
}: ProjectHistorySectionProps) {
  // 사업 조건 없는 검색이면 전체 이력 탭부터 표시
  const [tab, setTab] = useState<HistoryTab>(() =>
    businessProjects.length > 0 ? 'business' : 'history',
  )

  const tabs: TabOption<HistoryTab>[] = [
    { value: 'business', label: '프로젝트 상세', count: businessProjects.length },
    { value: 'history', label: '전체 이력', count: history.length },
  ]
  const projects = tab === 'business' ? businessProjects : history

  return (
    <div className="flex flex-col gap-2.5">
      <Tabs
        options={tabs}
        value={tab}
        onChange={setTab}
        aria-label="프로젝트 이력"
        className="gap-5 border-b border-subtle"
      />
      <div role="tabpanel" aria-label={tabs.find((t) => t.value === tab)?.label}>
        {projects.length === 0 ? (
          <p className="py-6 text-center text-body text-placeholder">보여 줄 프로젝트가 없어요.</p>
        ) : (
          <ul className="flex flex-col gap-2.5">
            {projects.map((project) => (
              <ProjectHistoryItem
                key={project.id}
                project={project}
                badge={projectBadge(project, tab === 'business')}
              />
            ))}
          </ul>
        )}
      </div>
    </div>
  )
}
