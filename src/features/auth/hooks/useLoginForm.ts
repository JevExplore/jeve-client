import { useRef, useState, type ChangeEvent, type FormEvent } from 'react'

import { getApiErrorCode } from '@/api/response'

import { loginSchema, type LoginFormValues } from '../schemas/login-schema'

type InvalidFields = Record<'loginId' | 'password', boolean>

const INITIAL_VALUES: LoginFormValues = { loginId: '', password: '', remember: false }
const NO_INVALID: InvalidFields = { loginId: false, password: false }

/** 아이디, 비밀번호가 틀렸을 때만 그 문구. 경로나 서버 문제로 난 401을 비밀번호 문제처럼 보이지 않게 함 */
function getSubmitErrorMessage(error: unknown) {
  const code = getApiErrorCode(error)
  if (code === 'AUTH4001') {
    return '아이디 또는 비밀번호가 올바르지 않습니다.\n입력한 정보를 다시 확인해 주세요.'
  }
  // 서버 로그인 시도 제한 (같은 아이디 + IP 5번, 같은 아이디 20번, 15분)
  if (code === 'AUTH4291') {
    return '로그인 시도가 너무 많습니다.\n15분 뒤에 다시 시도해 주세요.'
  }
  return '로그인하지 못했습니다.\n잠시 후 다시 시도해 주세요.'
}

/** 로그인 폼 값 · zod 검사 · 제출 상태. 오류 문구는 한 곳(비밀번호 아래)에만 보여줌 */
export function useLoginForm(onSubmit: (values: LoginFormValues) => Promise<void>) {
  const [values, setValues] = useState(INITIAL_VALUES)
  const [invalid, setInvalid] = useState<InvalidFields>(NO_INVALID)
  const [errorMessage, setErrorMessage] = useState<string>()
  const [isSubmitting, setIsSubmitting] = useState(false)
  // 아이디·비밀번호가 바뀔 때마다 +1. 요청 중에 고쳤으면 그 요청의 오류는 무시
  const revisionRef = useRef(0)

  const handleChange = (event: ChangeEvent<HTMLInputElement>) => {
    const { name, value, type, checked } = event.target
    setValues((prev) => ({ ...prev, [name]: type === 'checkbox' ? checked : value }))

    // '로그인 상태 유지' 체크는 계정 정보가 아니라서 오류를 지우지 않음
    if (name === 'loginId' || name === 'password') {
      revisionRef.current += 1
      setInvalid(NO_INVALID)
      setErrorMessage(undefined)
    }
  }

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (isSubmitting) return

    // 오류가 나면 첫 오류 칸으로 포커스 (키보드 사용자용)
    const form = event.currentTarget
    const focusField = (name: keyof InvalidFields) =>
      (form.elements.namedItem(name) as HTMLInputElement | null)?.focus()

    const result = loginSchema.safeParse(values)
    if (!result.success) {
      const paths = new Set(result.error.issues.map((issue) => issue.path[0]))
      const next = { loginId: paths.has('loginId'), password: paths.has('password') }
      setInvalid(next)
      setErrorMessage(
        next.loginId && next.password
          ? '아이디와 비밀번호를 입력해 주세요.'
          : result.error.issues[0].message,
      )
      focusField(next.loginId ? 'loginId' : 'password')
      return
    }

    const revision = revisionRef.current
    setIsSubmitting(true)
    try {
      await onSubmit(result.data)
    } catch (error) {
      if (revision !== revisionRef.current) return
      setErrorMessage(getSubmitErrorMessage(error))
      // 시도 제한은 입력 문제가 아님 (비밀번호가 맞아도 막힘). 칸을 빨갛게 하거나 포커스를 옮기지 않고 문구만
      if (getApiErrorCode(error) === 'AUTH4291') {
        setInvalid(NO_INVALID)
        return
      }
      setInvalid({ loginId: true, password: true })
      focusField('loginId')
    } finally {
      setIsSubmitting(false)
    }
  }

  return { values, invalid, errorMessage, isSubmitting, handleChange, handleSubmit }
}
