import { useState, type ComponentProps } from 'react'

import { Icon, TextField } from '@/common/components'

type PasswordFieldProps = Omit<
  ComponentProps<typeof TextField>,
  'type' | 'leadingIcon' | 'trailing'
>

/** 자물쇠 아이콘 + 보기/숨기기 버튼이 붙은 비밀번호 입력창 */
export default function PasswordField(props: PasswordFieldProps) {
  const [visible, setVisible] = useState(false)

  return (
    <TextField
      {...props}
      type={visible ? 'text' : 'password'}
      leadingIcon="lock"
      trailing={
        <button
          type="button"
          aria-label={visible ? '비밀번호 숨기기' : '비밀번호 보기'}
          aria-pressed={visible}
          onClick={() => setVisible((prev) => !prev)}
          className="flex shrink-0 rounded-xs text-icon-default transition-colors hover:text-icon-primary focus-visible:outline-2 focus-visible:outline-focus"
        >
          <Icon name={visible ? 'eye' : 'eye-off'} />
        </button>
      }
    />
  )
}
