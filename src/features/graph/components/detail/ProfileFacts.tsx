interface ProfileFactsProps {
  facts: { label: string; value: string }[]
}

/** Figma Person Detail Modal – Facts (96:46): 이름 칸 64px, 값은 줄바꿈해서 다 보임 */
export default function ProfileFacts({ facts }: ProfileFactsProps) {
  return (
    <dl className="flex flex-col gap-1.5 text-body">
      {facts.map((fact) => (
        <div key={fact.label} className="flex gap-3">
          <dt className="w-16 shrink-0 text-placeholder">{fact.label}</dt>
          <dd className="min-w-0 flex-1 text-primary">{fact.value}</dd>
        </div>
      ))}
    </dl>
  )
}
