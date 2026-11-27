import { useId } from 'react'

import { Button, Checkbox, TextField } from '@/common/components'

import { useLoginForm } from '../hooks/useLoginForm'
import type { LoginFormValues } from '../schemas/login-schema'
import LoginErrorMessage from './LoginErrorMessage'
import PasswordField from './PasswordField'

interface LoginFormProps {
  /** 실패하면 throw — 401이면 아이디·비밀번호 불일치 문구를 보여줌 */
  onSubmit: (values: LoginFormValues) => Promise<void>
}

/** Figma Login Form (57:280) · 오류 상태 (64:47) */
export default function LoginForm({ onSubmit }: LoginFormProps) {
  const { values, invalid, errorMessage, isSubmitting, handleChange, handleSubmit } =
    useLoginForm(onSubmit)
  const messageId = useId()
  const describedBy = errorMessage ? messageId : undefined

  return (
    <form noValidate onSubmit={handleSubmit} className="flex w-90 flex-col gap-8">
      <header className="flex flex-col gap-2">
        <h1 className="text-title-large text-primary">로그인</h1>
        <p className="text-body-lead text-secondary">관리자에게 발급받은 계정으로 로그인하세요.</p>
      </header>

      <div className="flex flex-col gap-2">
        <div className="flex flex-col gap-5">
          <TextField
            label="아이디"
            name="loginId"
            leadingIcon="user"
            placeholder="아이디를 입력하세요"
            autoComplete="username"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            maxLength={100}
            value={values.loginId}
            onChange={handleChange}
            invalid={invalid.loginId}
            aria-describedby={describedBy}
          />
          <PasswordField
            label="비밀번호"
            name="password"
            placeholder="비밀번호를 입력하세요"
            autoComplete="current-password"
            value={values.password}
            onChange={handleChange}
            invalid={invalid.password}
            aria-describedby={describedBy}
          />
        </div>
        <LoginErrorMessage id={messageId} message={errorMessage} />
        <Checkbox name="remember" checked={values.remember} onChange={handleChange}>
          로그인 상태 유지
        </Checkbox>
      </div>

      <div className="flex flex-col gap-5">
        <Button type="submit" disabled={isSubmitting} aria-busy={isSubmitting} className="w-full">
          {isSubmitting ? '로그인 중...' : '로그인'}
        </Button>
        <p className="text-center text-body text-secondary">
          계정 발급이나 비밀번호 초기화는 관리자에게 문의하세요.
        </p>
      </div>
    </form>
  )
}
