import { useAuthStore } from '@/common/stores/auth-store'

/**
 * 로그인한 사람 이름. 라우트 가드(#13)가 로그인한 사람만 들여보내서 보통은 store 값.
 * 디자인 시스템 화면처럼 가드 밖에서 그릴 때만 예시 이름
 */
export function useDisplayName(fallback: string) {
  return useAuthStore((state) => state.displayName) ?? fallback
}
