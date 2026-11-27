import { useEffect, useRef, useState, type ComponentProps } from 'react'

import { Icon, TextField } from '@/common/components'

type PasswordFieldProps = Omit<
  ComponentProps<typeof TextField>,
  'type' | 'leadingIcon' | 'trailing'
>

/** 자물쇠 아이콘 + 보기/숨기기 버튼이 붙은 비밀번호 입력창 */
export default function PasswordField(props: PasswordFieldProps) {
  const [visible, setVisible] = useState(false)
  const toggleRef = useRef<HTMLButtonElement>(null)

  // 보기 상태(type="text")로 제출하면 브라우저가 비밀번호를 일반 입력 기록으로 저장할 수 있음.
  // 제출 이벤트가 퍼지기 전에(capture) 숨김으로 되돌림
  useEffect(() => {
    const form = toggleRef.current?.form
    if (!form) return
    const hide = () => {
      // 리렌더를 기다리지 않고 DOM부터 바로 바꿈. 상태도 같이 맞춰서 다음 렌더가 되돌리지 않게
      const input = toggleRef.current?.parentElement?.querySelector('input')
      if (input) input.type = 'password'
      setVisible(false)
    }
    form.addEventListener('submit', hide, true)
    return () => form.removeEventListener('submit', hide, true)
  }, [])

  return (
    <TextField
      maxLength={100}
      {...props}
      type={visible ? 'text' : 'password'}
      // 보기 상태일 때 맞춤법 검사기(브라우저 확장, 향상된 맞춤법 검사)로 값이 넘어가지 않게
      spellCheck={false}
      autoCapitalize="none"
      autoCorrect="off"
      leadingIcon="lock"
      trailing={
        <button
          ref={toggleRef}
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
