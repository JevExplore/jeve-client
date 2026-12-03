import type { PersonDetail } from '../../types'
import { positionLabel, profileFacts } from '../../utils/person-detail'
import ProfileFacts from './ProfileFacts'

interface DetailProfileProps {
  detail: PersonDetail
  /** 이름 요소 id (모달 이름으로 읽힘) */
  nameId: string
}

/** Figma Person Detail Modal – Profile (96:37): 사진 자리 · 이름 · 소속 · 경력 · 고객사 · 자격 · 기술 */
export default function DetailProfile({ detail, nameId }: DetailProfileProps) {
  const position = positionLabel(detail)

  return (
    <div className="flex items-center gap-7">
      {/* 사진이 아직 없어서 이름 첫 글자 */}
      <span
        aria-hidden
        className="flex size-35 shrink-0 items-center justify-center rounded-full bg-linear-135 from-profile-start to-profile-end text-title-initial text-brand"
      >
        {detail.name.trim().charAt(0)}
      </span>

      <div className="flex min-w-0 flex-1 flex-col gap-3">
        <div className="flex min-w-0 items-center gap-2">
          <h2 id={nameId} className="truncate text-title-profile text-primary">
            {detail.name}
          </h2>
          {detail.employeeNo && (
            <span className="shrink-0 rounded-sm bg-subtle px-2 py-0.5 text-small-medium text-secondary">
              {detail.employeeNo}
            </span>
          )}
        </div>
        {position && <p className="text-label-nav text-primary">{position}</p>}
        <ProfileFacts facts={profileFacts(detail)} />
        {detail.skills.length > 0 && (
          <ul aria-label="보유 기술" className="flex flex-wrap gap-1.5">
            {detail.skills.map((skill) => (
              <li
                key={skill}
                className="max-w-75 truncate rounded-full bg-subtle px-2.5 py-1 text-small-medium text-secondary"
              >
                {skill}
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  )
}
