import { Icon } from '@/common/components'

interface LoginErrorMessageProps {
  id: string
  message?: string
}

/**
 * 비밀번호 칸 아래 오류 문구 자리 (Figma Login Message)
 * 문구가 없어도 두 줄 높이를 비워둬서, 오류가 떠도 아래 요소가 밀리지 않음
 */
export default function LoginErrorMessage({ id, message }: LoginErrorMessageProps) {
  return (
    <p id={id} role="alert" className="flex min-h-[2lh] gap-1.5 text-body text-error">
      {message && (
        <>
          <span className="flex h-lh shrink-0 items-center">
            <Icon name="alert-circle" size={16} className="text-icon-error" />
          </span>
          <span className="whitespace-pre-line">{message}</span>
        </>
      )}
    </p>
  )
}
