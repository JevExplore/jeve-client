import type { ButtonHTMLAttributes, Ref } from 'react'

import Icon from '@/common/components/Icon/Icon'
import type { IconName } from '@/common/components/Icon/icons'
import { cn } from '@/common/utils/cn'

interface IconButtonProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'children'> {
  icon: IconName
  /** 화면에 글자가 없으니 스크린 리더용 이름은 필수 */
  'aria-label': string
  ref?: Ref<HTMLButtonElement>
}

/** Figma Icon Button (81:43) — 36px 원형, 흰 배경 + 옅은 테두리 */
export default function IconButton({
  icon,
  type = 'button',
  className,
  ...props
}: IconButtonProps) {
  return (
    <button
      type={type}
      className={cn(
        'inline-flex size-9 shrink-0 items-center justify-center rounded-full border border-subtle bg-surface text-icon-primary shadow-float transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus enabled:hover:bg-surface-hover disabled:cursor-not-allowed disabled:text-disabled',
        className,
      )}
      {...props}
    >
      <Icon name={icon} />
    </button>
  )
}
