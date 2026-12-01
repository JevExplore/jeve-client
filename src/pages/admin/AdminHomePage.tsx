import { Button } from '@/common/components'
import { useDisplayName } from '@/common/hooks/useDisplayName'
import {
  AdminIntro,
  HomeHeader,
  NormalizationProgressCard,
  PendingByTypeCard,
  ProcessingTrendCard,
  RepeatedUnmatchedCard,
  useDashboardSummary,
  useShowOnce,
} from '@/features/dashboard'
import { MOCK_ADMIN } from '@/mocks/admin'

/**
 * Figma User2 / 홈 v2 – 색 · 오렌지 (178:4073). 글자색은 디자인 시스템 네이비
 * 처음 들어오면 User2 / Intro (122:2098) 인사를 잠깐 띄움 (탭을 연 동안 한 번)
 */
export default function AdminHomePage() {
  const [showIntro, markIntroSeen] = useShowOnce('jeve.admin-intro')
  const adminName = useDisplayName(MOCK_ADMIN.name)
  const summary = useDashboardSummary()

  return (
    <>
      <div className="flex flex-col gap-4 px-8 pt-7 pb-4">
        <HomeHeader adminName={adminName} />

        {summary.isDenied && (
          <div className="rounded-lg border border-subtle bg-surface px-5 py-4 text-body text-secondary">
            관리자 홈 요약을 볼 권한이 없어요.
          </div>
        )}

        {summary.isError && !summary.isDenied && (
          <div className="flex items-center justify-between rounded-lg border border-subtle bg-surface px-5 py-3.5 text-body text-secondary">
            <span>관리자 홈 요약을 불러오지 못했어요.</span>
            <Button
              size="small"
              variant="secondary"
              disabled={summary.isRetrying}
              onClick={summary.retry}
            >
              다시 불러오기
            </Button>
          </div>
        )}

        <NormalizationProgressCard progress={summary.progress} />
        <div className="flex items-stretch gap-4">
          <PendingByTypeCard items={summary.pendingByType} overview={summary.pendingOverview} />
          <ProcessingTrendCard data={summary.dailyApprovals} />
        </div>
        <RepeatedUnmatchedCard items={summary.repeatedUnmatched} />
      </div>

      {showIntro && <AdminIntro adminName={adminName} onDone={markIntroSeen} />}
    </>
  )
}
