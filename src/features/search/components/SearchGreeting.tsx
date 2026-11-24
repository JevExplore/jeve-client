import swallowLogo from '@/assets/logos/jeve-swallow.svg'

interface SearchGreetingProps {
  userName: string
}

/** Figma User1 / Home Greeting (67:130) — 제비 + 인사 + 안내 한 줄 */
export default function SearchGreeting({ userName }: SearchGreetingProps) {
  return (
    <header className="flex flex-col items-center gap-2.5 text-center">
      <div className="flex max-w-full items-center gap-3">
        <img src={swallowLogo} alt="" className="h-9.5 shrink-0" />
        <h1 className="truncate text-title-hero text-primary">{userName}님, 안녕하세요</h1>
      </div>
      <p className="max-w-full truncate text-body-lead text-secondary">
        프로젝트, 고객사, 기술, 역할로 함께 일한 인재를 찾아드려요.
      </p>
    </header>
  )
}
