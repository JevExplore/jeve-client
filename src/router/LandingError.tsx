import { Link } from 'react-router'

import { PATHS } from '@/router/paths'

/** 랜딩 코드를 못 불러옴 (배포 중 버전이 엇갈려 파일이 없는 경우 등) — 로그인으로 가는 길은 남김 */
export default function LandingError() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-4 bg-page text-primary">
      <p className="text-body-lead text-secondary">소개 화면을 불러오지 못했어요.</p>
      {/* 배포 직후 예전 파일이 없어 실패했을 수 있어 페이지를 새로 받음 (새 배포의 로그인 화면 파일로) */}
      <Link
        to={PATHS.LOGIN}
        reloadDocument
        className="inline-flex h-11 items-center rounded-full bg-selected px-6 text-label-button text-on-brand hover:opacity-90"
      >
        로그인
      </Link>
    </main>
  )
}
