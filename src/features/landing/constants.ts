import type { LandingEdge, LandingNode } from './types'

/** 가운데 인물 — 둘째 장면 돋보기가 이 사람 점을 따라가고, 셋째 장면도 처음엔 이 사람을 고른 채 */
export const CENTER_NODE_ID = 'hong'

/** 데스크톱 연출을 켜는 창 너비 (이보다 좁거나 움직임 줄이기 설정이면 글만 있는 화면) */
export const DESKTOP_MEDIA = '(min-width: 960px)'

/** 세 장면이 이어지는 스크롤 길이 (창 높이의 몇 배) — 클래스는 HeroJourney에 h-[560vh] */
export const JOURNEY = {
  /** 첫 장면 → 둘째 장면(진행도 0~story)을 스크롤 0~scroll 구간에 늘려 펼침 (나비가 천천히 날아가게) */
  slowIntro: { scroll: 0.46, story: 0.32 },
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
    id: 'moon',
    label: '문준석',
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
    label: '박세현',
    sub: '사람 · 검색 에이전트',
    kind: 'person',
    targetBx: -0.82,
    targetBy: -0.44,
  },
  { id: 'kim', label: '김영환', sub: '사람 · PM', kind: 'person', targetBx: -0.34, targetBy: 0.74 },
  {
    id: 'hwang',
    label: '황윤희',
    sub: '사람 · 그래프 DB',
    kind: 'person',
    targetBx: 1.08,
    targetBy: -0.14,
  },
  {
    id: 'son',
    label: '손기훈',
    sub: '사람 · 프론트엔드',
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
  { from: 'moon', to: 'proj-a', reason: '함께 참여 · TL' },
  { from: 'moon', to: 'skill-sb', reason: '공통 기술 · Spring', inPage2: true },
  { from: 'park', to: 'skill-k8s', reason: '공통 기술 · K8s 배포' },
  { from: 'park', to: 'proj-c', reason: '이전 협업 · 질의 분해' },
  { from: 'kim', to: 'proj-a', reason: '동일 프로젝트 · PM' },
  { from: 'hwang', to: 'proj-b', reason: '함께 참여 · 그래프 모델링' },
  { from: 'son', to: 'proj-b', reason: '화면 개발 · 결제 화면' },
  { from: 'son', to: 'proj-c', reason: '참여 · 웹 프론트' },
]

/** 둘째 장면에 나오는 관계 (이 순서로 하나씩 그려짐) */
export const PAGE2_EDGES = LANDING_EDGES.filter((edge) => edge.inPage2)

/** 첫 장면 사원증에 무작위로 나오는 팀원 (영문 이름 · 역할 · 뒷면 증명사진) */
export const BADGE_PEOPLE = [
  {
    name: '박세현',
    en: 'PARK Seihyun',
    roles: ['BE', 'AI'],
    photo: '/assets/lanyard/people/park.jpg',
  },
  {
    name: '문준석',
    en: 'MOON Junseok',
    roles: ['TL', 'Infra'],
    photo: '/assets/lanyard/people/moon.jpg',
  },
  {
    name: '황윤희',
    en: 'HWANG Yunhui',
    roles: ['BE', 'AI'],
    photo: '/assets/lanyard/people/hwang.jpg',
  },
  {
    name: '김영환',
    en: 'KIM Younghwan',
    roles: ['PM', 'Data'],
    photo: '/assets/lanyard/people/kim.jpg',
  },
  {
    name: '손기훈',
    en: 'SON Gihun',
    roles: ['BE', 'FE', 'Data'],
    photo: '/assets/lanyard/people/son.jpg',
  },
] as const
