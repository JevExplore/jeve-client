/**
 * 그래프 위에 떠 있는 머리 글자 뒤에만 까는 흰 바탕 — 자기 크기만큼, 흐리게 퍼뜨려 가장자리가 부드럽게.
 * 폭 전체 흰 막과 달리 글자 없는 위쪽 자리는 노드가 흐려지지 않음. overflow-hidden(truncate) 요소에는 직접 붙이지 않음 (바탕이 잘림)
 */
export const HEAD_HALO =
  "relative isolate before:absolute before:-inset-x-4 before:-inset-y-2 before:-z-10 before:rounded-xl before:bg-surface before:blur-md before:content-['']"
