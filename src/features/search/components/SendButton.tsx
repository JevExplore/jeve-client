import { Icon } from '@/common/components'
import { cn } from '@/common/utils/cn'

/**
 * Figma Question Input / Send (66:71) — 36px 빨간 원형 보내기 버튼
 * Figma처럼 비어 있어도 빨간 버튼이라 커서도 늘 손가락. 보낼 수 없으면 눌러도 아무 일도 없고 aria-disabled로만 알림
 */
export default function SendButton({
  enabled,
  pending = false,
}: {
  enabled: boolean
  pending?: boolean
}) {
  return (
    <button
      type="submit"
      disabled={pending}
      aria-label={pending ? '검색 중' : '질문 보내기'}
      aria-disabled={!enabled || pending}
      className={cn(
        'flex size-9 shrink-0 items-center justify-center rounded-full bg-action-primary text-on-brand transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus disabled:opacity-70',
        enabled && !pending && 'hover:bg-action-primary-hover',
      )}
    >
      {pending ? (
        <span
          aria-hidden="true"
          className="size-4 animate-spin rounded-full border-2 border-on-brand border-t-transparent"
        />
      ) : (
        <Icon name="arrow-up" size={18} />
      )}
    </button>
  )
}
