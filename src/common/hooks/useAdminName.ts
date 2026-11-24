import { useAuthStore } from '@/common/stores/auth-store'
import { MOCK_ADMIN } from '@/mocks/admin'

/**
 * 로그인한 관리자 이름. 로그인하지 않고 화면을 바로 열면(라우트 가드 전) Figma 예시 이름을 씀
 * TODO: 라우트 가드(#13)가 들어오면 예시 이름 대신 로그인 화면으로 보냄
 */
export function useAdminName() {
  return useAuthStore((state) => state.displayName) ?? MOCK_ADMIN.name
}
