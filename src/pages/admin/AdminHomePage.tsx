import { useDisplayName } from '@/common/hooks/useDisplayName'
import {
  AdminIntro,
  HomeHeader,
  NormalizationProgressCard,
  PendingByTypeCard,
  ProcessingTrendCard,
  RepeatedUnmatchedCard,
  useShowOnce,
} from '@/features/dashboard'
import { MOCK_ADMIN } from '@/mocks/admin'
import {
  MOCK_PENDING_BY_TYPE,
  MOCK_PROGRESS,
  MOCK_REPEATED_UNMATCHED,
  MOCK_WEEKLY_APPROVALS,
} from '@/mocks/dashboard'

/**
 * Figma User2 / 홈 v2 – 색 · 오렌지 (178:4073). 글자색은 디자인 시스템 네이비
 * 처음 들어오면 User2 / Intro (122:2098) 인사를 잠깐 띄움 (탭을 연 동안 한 번)
 */
export default function AdminHomePage() {
  const [showIntro, markIntroSeen] = useShowOnce('jeve.admin-intro')
  const adminName = useDisplayName(MOCK_ADMIN.name)

  return (
    <>
      <div className="flex flex-col gap-4 px-8 pt-7 pb-4">
        <HomeHeader adminName={adminName} />
        <NormalizationProgressCard progress={MOCK_PROGRESS} />
        <div className="flex items-stretch gap-4">
          <PendingByTypeCard items={MOCK_PENDING_BY_TYPE} />
          <ProcessingTrendCard data={MOCK_WEEKLY_APPROVALS} />
        </div>
        <RepeatedUnmatchedCard items={MOCK_REPEATED_UNMATCHED} />
      </div>

      {showIntro && <AdminIntro adminName={adminName} onDone={markIntroSeen} />}
    </>
  )
}
