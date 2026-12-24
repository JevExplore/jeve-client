/** 검색하지 못했을 때 보여 줄 말. 설명 문장은 서버가 준 guide를 씀 */
interface EndGuide {
  title: string
  /** 바로 눌러 볼 수 있는 예시 질문 위에 붙는 말. 없으면 예시를 안 보여 줌 */
  examples?: string
}

/** 서버 예시를 못 받았을 때 쓰는 예시. 어느 데이터에나 있을 만한 역할 · 기술 · 입사일로만 만듦 */
export const EXAMPLE_QUESTIONS = [
  'PM 경험이 있는 사람',
  '최근 3년 안에 Java를 쓴 사람',
  '2020년 이후 입사한 사람',
]

const SPLIT = '조건을 하나씩 물어보고, 결과에서 이어서 좁혀 보세요'

const END_GUIDES: Record<string, EndGuide> = {
  empty: { title: '조건에 맞는 결과가 없어요' },
  not_found: { title: '질문에서 일치하는 항목을 찾지 못했어요' },
  no_data: { title: '찾을 수 없는 정보예요', examples: '이런 내용은 찾을 수 있어요' },
  no_condition: { title: '조건을 넣어 주세요', examples: '이렇게 물어보세요' },
  off_topic: { title: '무엇을 찾는지 알기 어려워요', examples: '이렇게 물어보세요' },
  blocked: { title: '다른 질문으로 다시 시도해 주세요' },
  too_complex: { title: '한 번에 답하기 어려운 질문이에요', examples: SPLIT },
  timeout: { title: '시간 안에 답을 찾지 못했어요', examples: SPLIT },
}

/** 사유가 없거나(예전 서버) 모르는 값이면 못 찾은 표현이 있는지로만 나눔 */
export function endGuideOf(reason: string | null | undefined, hasNotFound: boolean): EndGuide {
  if (reason && Object.hasOwn(END_GUIDES, reason)) return END_GUIDES[reason]
  return hasNotFound ? END_GUIDES.not_found : { title: '이 질문은 검색하지 못했어요' }
}
