import { useNavigate } from 'react-router'

import { loginSession } from '@/api/session'
import {
  BrandPanel,
  FooterMark,
  LoginBackground,
  LoginForm,
  type LoginFormValues,
} from '@/features/auth'
import { PATHS } from '@/router/paths'

/** Figma Login / Desktop (확정 · F1 Peach, 57:265) */
export default function LoginPage() {
  const navigate = useNavigate()

  // 실패하면 throw → LoginForm이 401 / 그 밖의 오류 문구를 보여줌.
  // 로그인은 재발급, 로그아웃과 한 줄로 세워서 보냄 (늦은 재발급 응답 쿠키가 새 로그인 쿠키를 덮지 않게)
  const handleLogin = async (values: LoginFormValues) => {
    const { role } = await loginSession(values)
    void navigate(role === 'ADMIN' ? PATHS.ADMIN_HOME : PATHS.USER_HOME, { replace: true })
  }

  return (
    <LoginBackground>
      <section className="relative flex h-150 w-250 overflow-clip rounded-xl bg-surface shadow-card">
        <BrandPanel />
        <div className="flex-1 pt-21.25 pl-25">
          <LoginForm onSubmit={handleLogin} />
        </div>
      </section>
      <FooterMark className="absolute bottom-16.25 left-1/2 -translate-x-1/2" />
    </LoginBackground>
  )
}
