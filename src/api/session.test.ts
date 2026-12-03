import { AxiosError, AxiosHeaders, type InternalAxiosRequestConfig } from 'axios'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { tokensFor } from '@/test/tokens'

const authApi = vi.hoisted(() => ({
  login: vi.fn(),
  refresh: vi.fn(),
  logout: vi.fn(),
}))
vi.mock('./auth', () => authApi)

// session.ts가 모듈 변수(진행 중인 재발급, 로그아웃 기준 등)를 들고 있어서 테스트마다 새로 불러옴
async function load() {
  vi.resetModules()
  const store = await import('@/common/stores/auth-store')
  const session = await import('./session')
  const { apiClient } = await import('./client')
  return { ...store, ...session, apiClient }
}

function unauthorized(config: InternalAxiosRequestConfig) {
  return new AxiosError('401', 'ERR_BAD_REQUEST', config, null, {
    status: 401,
    statusText: 'Unauthorized',
    data: null,
    headers: {},
    config,
  })
}

beforeEach(() => {
  localStorage.clear()
  sessionStorage.clear()
  authApi.login.mockReset()
  authApi.refresh.mockReset()
  authApi.logout.mockReset().mockResolvedValue(undefined)
})

describe('refreshSession', () => {
  it('동시에 불러도 refresh 요청은 한 번', async () => {
    const { useAuthStore, refreshSession } = await load()
    useAuthStore.getState().signIn({ ...tokensFor('user-1'), remember: false, afterLogoutId: null })
    authApi.refresh.mockResolvedValue(tokensFor('user-1'))

    const results = await Promise.all([refreshSession(), refreshSession(), refreshSession()])

    expect(authApi.refresh).toHaveBeenCalledTimes(1)
    expect(new Set(results).size).toBe(1)
    expect(results[0]).toBe(tokensFor('user-1').accessToken)
  })

  it('다른 계정 토큰이 오면 적용하지 않고 이 탭만 비움 (공용 표시는 남김)', async () => {
    const { useAuthStore, refreshSession } = await load()
    useAuthStore.getState().signIn({ ...tokensFor('user-1'), remember: true, afterLogoutId: null })
    authApi.refresh.mockResolvedValue(tokensFor('user-2'))

    expect(await refreshSession()).toBeNull()
    expect(useAuthStore.getState().accessToken).toBeNull()
    expect(sessionStorage.getItem('jeve.session')).toBeNull()
    expect(localStorage.getItem('jeve.session')).not.toBeNull()
  })

  it('서버가 401로 거절하면 공용 표시까지 지움', async () => {
    const { useAuthStore, refreshSession, hasRestoreMark } = await load()
    useAuthStore.getState().signIn({ ...tokensFor('user-1'), remember: true, afterLogoutId: null })
    authApi.refresh.mockRejectedValue(unauthorized({ headers: new AxiosHeaders() }))

    expect(await refreshSession()).toBeNull()
    expect(hasRestoreMark()).toBe(false)
  })

  it('일시적인 실패면 상태 유지 표시는 남김', async () => {
    const { useAuthStore, refreshSession } = await load()
    useAuthStore.getState().signIn({ ...tokensFor('user-1'), remember: true, afterLogoutId: null })
    authApi.refresh.mockRejectedValue(new AxiosError('timeout', 'ECONNABORTED'))

    expect(await refreshSession()).toBeNull()
    expect(useAuthStore.getState().accessToken).toBeNull()
    expect(localStorage.getItem('jeve.session')).not.toBeNull()
  })

  it('재발급 응답을 기다리는 사이 로그아웃하면 결과를 버림', async () => {
    const { useAuthStore, refreshSession, logout } = await load()
    useAuthStore.getState().signIn({ ...tokensFor('user-1'), remember: false, afterLogoutId: null })
    let resolveRefresh: (value: unknown) => void = () => {}
    authApi.refresh.mockReturnValue(new Promise((resolve) => (resolveRefresh = resolve)))

    const pending = refreshSession()
    await Promise.resolve()
    void logout()
    resolveRefresh(tokensFor('user-1'))

    expect(await pending).toBeNull()
    expect(useAuthStore.getState().accessToken).toBeNull()
  })
})

describe('loginSession, logout', () => {
  it('로그인하면 store와 로그인 기록이 채워짐', async () => {
    const { useAuthStore, loginSession } = await load()
    authApi.login.mockResolvedValue(tokensFor('user-1'))

    await loginSession({ loginId: 'u1', password: 'pw', remember: false })

    expect(useAuthStore.getState().accountId).toBe('user-1')
    expect(JSON.parse(localStorage.getItem('jeve.login') ?? 'null')).toMatchObject({
      accountId: 'user-1',
    })
  })

  it('로그아웃하면 바로 비우고 로그아웃 ID를 남긴 뒤 서버 로그아웃', async () => {
    const { useAuthStore, loginSession, logout } = await load()
    authApi.login.mockResolvedValue(tokensFor('user-1'))
    await loginSession({ loginId: 'u1', password: 'pw', remember: true })

    const done = logout()
    expect(useAuthStore.getState().accessToken).toBeNull()
    expect(localStorage.getItem('jeve.logout')).not.toBeNull()
    expect(localStorage.getItem('jeve.session')).toBeNull()
    await done
    expect(authApi.logout).toHaveBeenCalledTimes(1)
  })

  it('로그인 응답을 기다리는 사이 로그아웃하면 로그인을 취소하고 받은 쿠키를 폐기', async () => {
    const { useAuthStore, loginSession, logout } = await load()
    let resolveLogin: (value: unknown) => void = () => {}
    authApi.login.mockReturnValue(new Promise((resolve) => (resolveLogin = resolve)))

    const pending = loginSession({ loginId: 'u1', password: 'pw', remember: false })
    await Promise.resolve()
    void logout()
    resolveLogin(tokensFor('user-1'))

    await expect(pending).rejects.toMatchObject({ name: 'AbortError' })
    expect(useAuthStore.getState().accessToken).toBeNull()
    expect(authApi.logout).toHaveBeenCalledTimes(2)
  })
})

describe('apiClient', () => {
  it('401이면 한 번만 재발급하고 새 토큰으로 다시 보냄', async () => {
    const { useAuthStore, apiClient } = await load()
    useAuthStore.getState().signIn({ ...tokensFor('user-1'), remember: false, afterLogoutId: null })
    const renewed = { ...tokensFor('user-1'), accessToken: `${tokensFor('user-1').accessToken}x` }
    authApi.refresh.mockResolvedValue(renewed)

    const sent: (string | undefined)[] = []
    apiClient.defaults.adapter = async (config) => {
      const authorization = config.headers.Authorization as string | undefined
      sent.push(authorization)
      if (authorization !== `Bearer ${renewed.accessToken}`) throw unauthorized(config)
      return { data: 'ok', status: 200, statusText: 'OK', headers: {}, config }
    }

    const results = await Promise.all([apiClient.get('/me'), apiClient.get('/me')])

    expect(results.map((r) => r.data)).toEqual(['ok', 'ok'])
    expect(authApi.refresh).toHaveBeenCalledTimes(1)
    expect(sent.filter((a) => a === `Bearer ${renewed.accessToken}`)).toHaveLength(2)
  })

  it('다른 탭에서 로그아웃했으면 예전 토큰으로 보내지 않음', async () => {
    const { useAuthStore, apiClient, loginSession } = await load()
    authApi.login.mockResolvedValue(tokensFor('user-1'))
    await loginSession({ loginId: 'u1', password: 'pw', remember: false })
    const adapter = vi.fn()
    apiClient.defaults.adapter = adapter

    // 다른 탭이 로그아웃 ID를 바꾼 상황 (알림은 못 받음)
    localStorage.setItem('jeve.logout', 'other-tab-logout')

    await expect(apiClient.get('/me')).rejects.toMatchObject({ name: 'CanceledError' })
    expect(adapter).not.toHaveBeenCalled()
    expect(useAuthStore.getState().accessToken).toBeNull()
  })

  it('배열 쿼리 파라미터는 Spring 형식(?source=review&source=dictionary)으로 직렬화', async () => {
    const { apiClient } = await load()
    expect(
      apiClient.getUri({
        url: '/admin/changes',
        params: { source: ['review', 'dictionary'], action: ['approve'] },
      }),
    ).toBe('/api/v1/admin/changes?source=review&source=dictionary&action=approve')
  })
})
