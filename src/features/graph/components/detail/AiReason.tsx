import { useId } from 'react'

import { Icon } from '@/common/components'

/** Figma Person Detail Modal – AI Reason (96:63): 이 사람이 결과에 든 까닭 */
export default function AiReason({ reason }: { reason: string }) {
  const titleId = useId()

  return (
    <section
      aria-labelledby={titleId}
      className="flex flex-col gap-2 rounded-lg border border-ai bg-linear-to-r from-ai-start to-ai-end px-5 py-4"
    >
      <h3 id={titleId} className="flex items-center gap-1.5 text-label-strong text-brand">
        <Icon name="sparkle" className="text-icon-brand" />
        AI 추천 이유
      </h3>
      <p className="text-body-large text-primary">{reason}</p>
    </section>
  )
}
