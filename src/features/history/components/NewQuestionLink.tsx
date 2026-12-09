import type { Ref } from 'react'
import { Link } from 'react-router'

import { Icon } from '@/common/components'
import { PATHS } from '@/router/paths'

/** Figma Nav / 새 질문 (67:84) — 늘 강조된 40px 줄. 홈에서 눌러도 새로 이동해 입력창을 비움 */
export default function NewQuestionLink({ ref }: { ref?: Ref<HTMLAnchorElement> }) {
  return (
    <Link
      ref={ref}
      to={PATHS.USER_HOME}
      className="flex h-10 shrink-0 items-center gap-2.5 rounded-md bg-action-primary px-3 text-on-brand transition-colors hover:bg-action-primary-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
    >
      <Icon name="plus" className="text-icon-on-brand" />
      <span className="min-w-0 flex-1 truncate text-label-strong text-on-brand">새 질문</span>
    </Link>
  )
}
