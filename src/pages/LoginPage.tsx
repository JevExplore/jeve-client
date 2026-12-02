import { loginSession } from '@/api/session'
import {
  BrandPanel,
  FooterMark,
  LoginBackground,
  LoginForm,
  type LoginFormValues,
} from '@/features/auth'

/** Figma Login / Desktop (확정 · F1 Peach, 57:265) */
export default function LoginPage() {
  // 로그인만 함. 로그인되면 GuestOnly가 원래 가려던 주소나 역할 첫 화면으로 보냄 (이동을 한 곳에서만)
  // 실패하면 throw → LoginForm이 401 / 그 밖의 오류 문구를 보여줌
  const handleLogin = async (values: LoginFormValues) => {
    await loginSession(values)
  }

  return (
    <LoginBackground>
      <section className="relative row-start-2 flex h-150 w-250 overflow-clip rounded-xl bg-surface shadow-card">
        <BrandPanel />
        <div className="flex-1 pt-21.25 pl-25">
          <LoginForm onSubmit={handleLogin} />
        </div>
      </section>
      {/* 아래 여백 줄 바닥에 — 창이 낮아도 카드와 겹치지 않음 */}
      <FooterMark className="row-start-3 mb-16.25 self-end" />
    </LoginBackground>
  )
}
