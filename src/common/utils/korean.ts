/** 마지막 글자에 받침이 있는지 (한글이 아니면 없는 것으로 봄) */
function hasFinalConsonant(word: string) {
  const code = word.trim().charCodeAt(word.trim().length - 1)
  if (code < 0xac00 || code > 0xd7a3) return false
  return (code - 0xac00) % 28 !== 0
}

/** 은/는 — 'RFP 대응'은, '제안 작업'은, '프로젝트 계획'은, 'k8s'는 */
export const topicParticle = (word: string) => (hasFinalConsonant(word) ? '은' : '는')

/** 이/가 — 'Kubernetes'가, '제안서 작성'이 */
export const subjectParticle = (word: string) => (hasFinalConsonant(word) ? '이' : '가')

/** 을/를 — '신한은행'을, 'Kubernetes'를 */
export const objectParticle = (word: string) => (hasFinalConsonant(word) ? '을' : '를')
