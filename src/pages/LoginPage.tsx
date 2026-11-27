import { useNavigate } from 'react-router'

import { login } from '@/api/auth'
import { settlePendingRefresh } from '@/api/session'
import { useAuthStore } from '@/common/stores/auth-store'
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
  const signIn = useAuthStore((state) => state.signIn)

  // 실패하면 throw → LoginForm이 401 / 그 밖의 오류 문구를 보여줌
  const handleLogin = async ({ loginId, password, remember }: LoginFormValues) => {
    // 새로고침 복구가 아직 진행 중이면 끝난 뒤에 로그인 (복구 응답 쿠키가 새 로그인 쿠키를 덮지 않게)
    await settlePendingRefresh()
    const { accessToken, expiresIn, role, displayName } = await login({ loginId, password })
    signIn({ accessToken, role, displayName, expiresIn, remember })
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
