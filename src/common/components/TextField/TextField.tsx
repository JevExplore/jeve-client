import { useId, type InputHTMLAttributes, type ReactNode } from 'react'

import Icon from '@/common/components/Icon/Icon'
import type { IconName } from '@/common/components/Icon/icons'
import { cn } from '@/common/utils/cn'

interface TextFieldProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'size'> {
  label: string
  leadingIcon?: IconName
  /** 입력창 오른쪽 끝 (예: 비밀번호 보기 버튼) */
  trailing?: ReactNode
  helperText?: string
  /** 값이 있으면 Error 상태로 보여주고 helperText 대신 이 문구를 표시 */
  errorText?: string
  /** 문구 없이 Error 테두리만 (예: 로그인 실패 시 아이디 칸) */
  invalid?: boolean
}

/** Figma Text Field (39:76) — 라벨 + 입력창 + 도움말. State: Default / Focus / Error */
export default function TextField({
  label,
  leadingIcon,
  trailing,
  helperText,
  errorText,
  invalid = false,
  id,
  className,
  'aria-describedby': describedBy,
  'aria-invalid': ariaInvalid,
  ...inputProps
}: TextFieldProps) {
  const autoId = useId()
  const inputId = id ?? autoId
  const messageId = `${inputId}-message`
  const isError = invalid || Boolean(errorText)
  const message = errorText ?? helperText
  // 밖에서 넘긴 설명 id와 도움말 id를 함께 연결
  const describedByIds = [describedBy, message && messageId].filter(Boolean).join(' ')

  return (
    <div className={cn('flex w-full flex-col gap-2', className)}>
      <label htmlFor={inputId} className="text-label-nav text-primary">
        {label}
      </label>

      <div
        className={cn(
          'group flex h-12 items-center gap-3 overflow-hidden rounded-md border bg-surface px-4',
          isError
            ? 'border-thick border-error'
            : 'border-default transition-colors focus-within:border-thick focus-within:border-focus not-focus-within:hover:border-strong',
        )}
      >
        {leadingIcon && (
          <Icon
            name={leadingIcon}
            className={
              isError ? 'text-icon-error' : 'text-icon-default group-focus-within:text-icon-primary'
            }
          />
        )}
        <input
          {...inputProps}
          id={inputId}
          aria-invalid={isError || ariaInvalid || undefined}
          aria-describedby={describedByIds || undefined}
          className="min-w-0 flex-1 bg-transparent text-body-lead text-primary outline-none placeholder:text-placeholder"
        />
        {trailing}
      </div>

      {message && (
        <p
          id={messageId}
          className={cn(
            'flex items-center gap-1.5 truncate text-body',
            isError ? 'text-error' : 'text-secondary',
          )}
        >
          {isError && <Icon name="alert-circle" size={16} className="text-icon-error" />}
          {message}
        </p>
      )}
    </div>
  )
}
