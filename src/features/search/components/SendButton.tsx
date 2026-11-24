import { Icon } from '@/common/components'
import { cn } from '@/common/utils/cn'

/**
 * Figma Question Input / Send (66:71) — 36px 빨간 원형 보내기 버튼
 * Figma처럼 비어 있어도 빨간 버튼. 보낼 수 없으면 눌러도 아무 일도 없고 aria-disabled로만 알림
 */
export default function SendButton({ enabled }: { enabled: boolean }) {
  return (
    <button
      type="submit"
      aria-label="질문 보내기"
      aria-disabled={!enabled}
      className={cn(
        'flex size-9 items-center justify-center rounded-full bg-action-primary text-on-brand transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus',
        enabled ? 'hover:bg-action-primary-hover' : 'cursor-default',
      )}
    >
      <Icon name="arrow-up" size={18} />
    </button>
  )
}
