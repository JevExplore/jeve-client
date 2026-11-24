import { InfoRow } from '@/common/components'

import type { ReviewItem } from '../../types'

/** 상세 패널 위 — 원천 행 정보 (회색 상자) */
export default function RawInfo({ raw, rawNote }: Pick<ReviewItem, 'raw' | 'rawNote'>) {
  return (
    <section className="flex flex-col gap-2.5">
      <h3 className="text-body-strong text-primary">원천 행</h3>
      <div className="flex flex-col gap-2 rounded-control bg-page px-3.5 py-3">
        <dl className="flex flex-col gap-2">
          {raw.map((row) => (
            <InfoRow key={row.label} label={row.label} value={row.value} />
          ))}
        </dl>
        {rawNote && <p className="text-small text-secondary">{rawNote}</p>}
      </div>
    </section>
  )
}
