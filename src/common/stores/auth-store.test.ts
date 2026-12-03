import { beforeEach, describe, expect, it, vi } from 'vitest'

import { fakeToken, tokensFor } from '@/test/tokens'

// store가 모듈을 불러올 때 storage를 읽어서 테스트마다 새로 불러옴
async function loadStore() {
  vi.resetModules()
  return import('./auth-store')
}

beforeEach(() => {
  localStorage.clear()
  sessionStorage.clear()
})

describe('accountIdOf', () => {
  it('토큰 sub를 읽음', async () => {
    const { accountIdOf } = await loadStore()
    expect(accountIdOf(fakeToken('user-1'))).toBe('user-1')
  })

  it('형식이 다르면 null', async () => {
    const { accountIdOf } = await loadStore()
    expect(accountIdOf('not-a-jwt')).toBeNull()
    expect(accountIdOf('a.@@@.c')).toBeNull()
  })
})

describe('useAuthStore', () => {
  it('복구 표시가 없으면 ready로 시작', async () => {
    const { useAuthStore } = await loadStore()
    expect(useAuthStore.getState().status).toBe('ready')
  })

  it('복구 표시가 있으면 restoring으로 시작', async () => {
    sessionStorage.setItem('jeve.session', JSON.stringify({ accountId: 'user-1', logoutId: null }))
    const { useAuthStore } = await loadStore()
    expect(useAuthStore.getState().status).toBe('restoring')
  })

  it('상태 유지 안 하면 이 탭 표시만 남김', async () => {
    const { useAuthStore, readRestoreMark } = await loadStore()
    useAuthStore.getState().signIn({ ...tokensFor('user-1'), remember: false, afterLogoutId: 'L1' })

    expect(useAuthStore.getState().accountId).toBe('user-1')
    expect(localStorage.getItem('jeve.session')).toBeNull()
    expect(readRestoreMark()).toEqual({ accountId: 'user-1', logoutId: 'L1' })
  })

  it('상태 유지면 공용 표시(localStorage)도 남김', async () => {
    const { useAuthStore } = await loadStore()
    useAuthStore.getState().signIn({ ...tokensFor('user-1'), remember: true, afterLogoutId: null })
    expect(JSON.parse(localStorage.getItem('jeve.session') ?? 'null')).toEqual({
      accountId: 'user-1',
      logoutId: null,
    })
  })

  it('로그인, 로그아웃마다 세션 버전이 오르고 재발급은 그대로', async () => {
    const { useAuthStore } = await loadStore()
    const { signIn, applyTokens, signOut } = useAuthStore.getState()
    signIn({ ...tokensFor('user-1'), remember: false, afterLogoutId: null })
    expect(useAuthStore.getState().sessionVersion).toBe(1)
    applyTokens(tokensFor('user-1'))
    expect(useAuthStore.getState().sessionVersion).toBe(1)
    signOut()
    expect(useAuthStore.getState().sessionVersion).toBe(2)
    expect(useAuthStore.getState().accessToken).toBeNull()
  })

  it('keepRestoreMark면 메모리만 비우고 표시는 남김', async () => {
    const { useAuthStore, hasRestoreMark } = await loadStore()
    useAuthStore.getState().signIn({ ...tokensFor('user-1'), remember: true, afterLogoutId: null })
    useAuthStore.getState().signOut({ keepRestoreMark: true })
    expect(hasRestoreMark()).toBe(true)
    useAuthStore.getState().signOut()
    expect(hasRestoreMark()).toBe(false)
  })

  it('예전 버전이 저장한 토큰 키는 불러올 때 지움', async () => {
    localStorage.setItem('jeve.auth', '{"accessToken":"old"}')
    await loadStore()
    expect(localStorage.getItem('jeve.auth')).toBeNull()
  })
})
