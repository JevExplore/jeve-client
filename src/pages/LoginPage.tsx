import {
  BrandPanel,
  FooterMark,
  LoginBackground,
  LoginForm,
  type LoginFormValues,
} from '@/features/auth'

/** Figma Login / Desktop (확정 · F1 Peach, 57:265) */
export default function LoginPage() {
  // TODO: 로그인 API 연결 후 토큰 저장 · 역할(USER/ADMIN)별 첫 화면으로 이동
  const handleLogin = async (_values: LoginFormValues) => {}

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
