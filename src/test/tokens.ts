/** 테스트용 access token. 서명은 안 보고 sub만 읽으니 payload만 맞춤 */
export function fakeToken(sub: string) {
  const payload = btoa(JSON.stringify({ sub })).replace(/=+$/, '')
  return `header.${payload}.signature`
}

export function tokensFor(sub: string) {
  return { accessToken: fakeToken(sub), role: 'USER' as const, displayName: sub, expiresIn: 3600 }
}
