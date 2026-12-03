import type { LandingEdge, LandingNode } from './types'

/** 가운데 인물 — 둘째 장면 돋보기가 이 사람 점을 따라가고, 셋째 장면도 처음엔 이 사람을 고른 채 */
export const CENTER_NODE_ID = 'hong'

/** 데스크톱 연출을 켜는 창 너비 (이보다 좁거나 움직임 줄이기 설정이면 글만 있는 화면) */
export const DESKTOP_MEDIA = '(min-width: 960px)'

/** 세 장면이 이어지는 스크롤 길이 (창 높이의 몇 배) — 클래스는 HeroJourney에 h-[560vh] */
export const JOURNEY = {
  /** 첫 장면 버튼이 옮겨 주는 진행도 */
  page2At: 0.32,
  page3At: 0.95,
  /** 첫 장면 → 둘째 장면(진행도 0~story)을 스크롤 0~scroll 구간에 늘려 펼침 (나비가 천천히 날아가게) */
  slowIntro: { scroll: 0.46, story: 0.32 },
}

/** 첫 장면 점 묶음 선 (누름: 빠르게 · 저절로: 천천히 한 줄씩) ms */
export const BURST = {
  draw: 240,
  hold: 1000,
  fade: 750,
  slowDraw: 1100,
  slowStagger: 220,
  slowHold: 1500,
  slowFade: 1300,
  /** 저절로 뻗는 간격 (±600ms) · 누른 뒤 저절로 뻗기를 쉬는 시간 */
  autoEvery: 2600,
  autoPauseAfterClick: 4500,
  /** 이웃으로 고를 점 거리 px */
  minReach: 68,
  maxReach: 240,
}

/** 점 반지름 px — 이름 붙은 노드 점은 나비 점보다 크게 */
export const NODE_R = 5.2
export const NODE_R_PRIMARY = 6.4

/** 장면마다 그리는 점 비율 (keepRank 기준) */
export const KEEP = {
  /** 이름 붙은 노드가 고를 수 있는 점 (모든 장면에 보이는 점) */
  node: 0.06,
  /** 첫 장면: 나비가 또렷하게 (~2,576개) */
  hero: 0.92,
  /** 둘째 장면: 돋보기 아래 나비가 읽힐 만큼 (~1,290개) */
  page2: 0.46,
  /** 셋째 장면: 노드 11개가 잘 보이게 조용히 (~168개) */
  page3: 0.06,
}

/** 둘째 장면 점 진하기 · 크기 */
export const PAGE2_DOT = { alpha: 0.5, radius: 3.3 }

/** 둘째 장면 01 · 02 항목 (좁은 창에서는 첫 글 아래) */
export const LANDING_POINTS = [
  {
    no: '01',
    title: '흩어진 이력을 묶고',
    body: '사람마다 다르게 적은 프로젝트 이력을 하나의 표준 실체로 정리합니다.',
  },
  {
    no: '02',
    title: '근거로 관계를 잇습니다',
    body: '정리된 이력으로 사람·기술·프로젝트(도메인)를 연결하고, 각 선 아래에 왜 이어졌는지 근거를 함께 보여줍니다.',
  },
]

/** 세 장면에 쓰는 노드 11개 (가상 인물 · 프로젝트) */
export const LANDING_NODES: LandingNode[] = [
  {
    id: 'hong',
    label: '홍길동',
    sub: '사람 · PL',
    page2Sub: '사람 · MAIN',
    kind: 'person',
    targetBx: 0.06,
    targetBy: 0.02,
    inPage2: true,
  },
  {
    id: 'proj-a',
    label: 'A은행 차세대 시스템 구축',
    sub: '프로젝트 · 금융 도메인',
    page2Sub: '프로젝트 · 금융 도메인',
    kind: 'project',
    targetBx: 0.56,
    targetBy: 0.48,
    page2Bx: 1.14,
    page2By: -0.08,
    inPage2: true,
  },
  {
    id: 'skill-sb',
    label: 'Spring Boot',
    sub: '기술 · 백엔드',
    page2Sub: '기술 · SKILL',
    kind: 'skill',
    targetBx: -0.62,
    targetBy: -0.06,
    page2Bx: -0.62,
    page2By: 0.61,
    inPage2: true,
  },
  {
    id: 'skill-k8s',
    label: 'Kubernetes',
    sub: '기술 · 인프라',
    page2Sub: '기술 · SKILL',
    kind: 'skill',
    targetBx: -0.18,
    targetBy: -0.46,
    page2Bx: 0.32,
    page2By: -0.76,
    inPage2: true,
  },
  {
    id: 'proj-b',
    label: 'B카드 결제 플랫폼',
    sub: '프로젝트 · 카드 도메인',
    kind: 'project',
    targetBx: 0.82,
    targetBy: 0.12,
  },
  {
    id: 'proj-c',
    label: 'C보험 클라우드 전환',
    sub: '프로젝트 · 보험 도메인',
    kind: 'project',
    targetBx: 0.24,
    targetBy: -0.78,
  },
  {
    id: 'kim',
    label: '김서연',
    sub: '사람 · TL',
    page2Sub: '사람 · TL',
    kind: 'person',
    targetBx: -0.92,
    targetBy: 0.34,
    page2Bx: -1.05,
    page2By: 1.0,
    inPage2: true,
  },
  {
    id: 'park',
    label: '박지훈',
    sub: '사람 · DevOps',
    kind: 'person',
    targetBx: -0.82,
    targetBy: -0.44,
  },
  { id: 'lee', label: '이수진', sub: '사람 · PM', kind: 'person', targetBx: -0.34, targetBy: 0.74 },
  {
    id: 'choi',
    label: '최민수',
    sub: '사람 · 결제 개발',
    kind: 'person',
    targetBx: 1.08,
    targetBy: -0.14,
  },
  {
    id: 'jung',
    label: '정현우',
    sub: '사람 · 클라우드',
    kind: 'person',
    targetBx: 0.74,
    targetBy: -0.56,
  },
]

export const LANDING_EDGES: LandingEdge[] = [
  { from: 'hong', to: 'proj-a', reason: '참여 · PL (표기 3건 통합)', inPage2: true },
  { from: 'hong', to: 'skill-sb', reason: '보유 · 핵심 백엔드', inPage2: true },
  { from: 'hong', to: 'skill-k8s', reason: '보유 · 3년 (인프라 전환)', inPage2: true },
  { from: 'hong', to: 'proj-b', reason: '아키텍처 자문' },
  { from: 'hong', to: 'proj-c', reason: '기술 리뷰 · 금융권' },
  { from: 'kim', to: 'proj-a', reason: '함께 참여 · TL' },
  { from: 'kim', to: 'skill-sb', reason: '공통 기술 · Spring', inPage2: true },
  { from: 'park', to: 'skill-k8s', reason: '공통 기술 · K8s 운영' },
  { from: 'park', to: 'proj-c', reason: '이전 협업 · 인프라' },
  { from: 'lee', to: 'proj-a', reason: '동일 프로젝트 · PM' },
  { from: 'choi', to: 'proj-b', reason: '함께 참여 · 결제 코어' },
  { from: 'jung', to: 'proj-b', reason: '클라우드 인프라' },
  { from: 'jung', to: 'proj-c', reason: '참여 · 클라우드 전환' },
]

/** 둘째 장면에 나오는 관계 (이 순서로 하나씩 그려짐) */
export const PAGE2_EDGES = LANDING_EDGES.filter((edge) => edge.inPage2)
