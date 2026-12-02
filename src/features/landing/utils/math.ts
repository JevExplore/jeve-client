export const clamp01 = (v: number) => Math.min(1, Math.max(0, v))

/** a~b 구간에서 0 → 1로 부드럽게 */
export const smoothstep = (a: number, b: number, x: number) => {
  const t = clamp01((x - a) / (b - a))
  return t * t * (3 - 2 * t)
}

export const lerp = (a: number, b: number, t: number) => a + (b - a) * t

/** 점마다 고정된 난수 (새로고침해도 같은 값) */
export const hash = (n: number) => {
  const v = Math.sin(n * 12.9898 + 78.233) * 43758.5453
  return v - Math.floor(v)
}
