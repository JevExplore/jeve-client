interface InfoRowProps {
  label: string
  value: string
}

/** Figma Info Row (267:93) — 회색 정보 상자 안의 이름–값 한 줄. 이름 칸 72px, 값은 넘치면 … */
export default function InfoRow({ label, value }: InfoRowProps) {
  return (
    <div className="flex gap-2.5">
      <dt className="w-18 shrink-0 truncate text-small text-placeholder">{label}</dt>
      <dd className="min-w-0 flex-1 truncate text-small-medium text-primary" title={value}>
        {value}
      </dd>
    </div>
  )
}
