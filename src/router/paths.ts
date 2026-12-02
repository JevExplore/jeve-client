export const PATHS = {
  LANDING: '/',
  LOGIN: '/login',

  // User1 · 인재 검색
  USER_HOME: '/search',
  SEARCH_RESULT: '/search/:questionId',

  // User2 · 정규화 관리
  ADMIN_HOME: '/admin',
  ADMIN_REVIEW: '/admin/review',
  ADMIN_CHANGE_REQUESTS: '/admin/change-requests',
  ADMIN_ALIAS_DICTIONARY: '/admin/alias-dictionary',
  ADMIN_MASTER: '/admin/master',
  ADMIN_CHANGE_LOG: '/admin/change-log',

  // 개발용
  DESIGN_SYSTEM: '/design-system',
} as const

export const searchResultPath = (questionId: string) => `/search/${questionId}`

/** 역할별 첫 화면 (USER → 검색, ADMIN → 정규화 관리) */
export const homePathOf = (role: 'USER' | 'ADMIN') =>
  role === 'ADMIN' ? PATHS.ADMIN_HOME : PATHS.USER_HOME
