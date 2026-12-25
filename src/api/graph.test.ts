import { beforeEach, describe, expect, it, vi } from 'vitest'

import { apiClient } from './client'
import { comparePeople, getNeighbors, getPersonDetail, getSimilarPeople, queryGraph } from './graph'

vi.mock('./client', () => ({
  apiClient: {
    get: vi.fn(),
    post: vi.fn(),
  },
}))

const mockGet = vi.mocked(apiClient.get)
const mockPost = vi.mocked(apiClient.post)

const SAMPLE_PERSON_NODE = {
  id: 'V0067',
  kind: 'person',
  name: '김민수',
  attrs: {
    startYm: '2016-01',
    hireYm: '2020-03',
    careerYears: 10,
    projectCount: 5,
    colleagueCount: 3,
    topSkills: [{ id: 'S0001', name: 'Java' }],
  },
}

const SAMPLE_PROJECT_NODE = {
  id: 'P0768',
  kind: 'project',
  name: 'KEPLA 1차',
  attrs: {
    start: '2022-01',
    end: '2022-12',
    client: null,
    domain: null,
    program: null,
    phase: null,
    headcount: 4,
  },
}

const SAMPLE_EDGE = {
  id: 'V0067-PARTICIPATED_IN-P0768',
  type: 'PARTICIPATED_IN',
  source: 'V0067',
  target: 'P0768',
  attrs: {
    roles: [{ id: 'R0015', name: 'DBA' }],
    techs: [{ id: 'S0001', name: 'Java' }],
    start: '2022-01',
    end: '2022-12',
    periods: [{ start: '2022-01', end: '2022-12' }],
    days: 365,
    durationMonths: null,
    planned: false,
    coParticipantCount: 3,
  },
}

describe('graph api client', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('fetches 1-hop neighbors from /graph/nodes/{id}/neighbors with total and truncated metadata', async () => {
    mockGet.mockResolvedValueOnce({
      data: {
        isSuccess: true,
        code: 'COMMON200',
        message: '성공',
        result: {
          nodes: [SAMPLE_PERSON_NODE, SAMPLE_PROJECT_NODE],
          edges: [SAMPLE_EDGE],
          total: 120,
          truncated: true,
        },
      },
    })

    const sub = await getNeighbors('V0067')
    expect(mockGet).toHaveBeenCalledWith(
      '/graph/nodes/V0067/neighbors',
      expect.objectContaining({ params: { limit: 50 } }),
    )
    expect(sub.nodes).toHaveLength(2)
    expect(sub.edges).toHaveLength(1)
    expect(sub.total).toBe(120)
    expect(sub.truncated).toBe(true)
  })

  it('queries graph follow-up via POST /graph/query and maps items/notes/evidence', async () => {
    mockPost.mockResolvedValueOnce({
      data: {
        isSuccess: true,
        code: 'COMMON200',
        message: '성공',
        result: {
          scope: 'result',
          notes: ['결과 인원 안에서 찾았어요.'],
          items: [
            {
              personId: 'V0067',
              label: '김민수 — Java 보유',
              inResult: true,
              edgeIds: ['V0067-PARTICIPATED_IN-P0768'],
            },
          ],
          evidence: {
            nodes: [SAMPLE_PERSON_NODE],
            edges: [],
          },
        },
      },
    })

    const controller = new AbortController()
    const res = await queryGraph(
      'sess-1',
      '이 중 Java 경험자',
      ['V0067'],
      ['V0090'],
      controller.signal,
    )
    expect(mockPost).toHaveBeenCalledWith(
      '/graph/query',
      {
        sessionId: 'sess-1',
        question: '이 중 Java 경험자',
        resultPeople: ['V0067'],
        excluded: ['V0090'],
      },
      // 그래프가 내려가면 취소할 수 있게 signal을 넘김
      expect.objectContaining({ signal: controller.signal }),
    )
    expect(res.scope).toBe('result')
    expect(res.notes).toEqual(['결과 인원 안에서 찾았어요.'])
    expect(res.items).toEqual([{ id: 'V0067', label: '김민수 — Java 보유', inResult: true }])
    expect(res.graph.nodes).toHaveLength(1)
  })

  it('비슷한 인재는 결과 인물을 500명까지 실어 보내고, 겹치는 종류를 그대로 받는다', async () => {
    const people = [
      {
        personId: 'V0002',
        name: '가상이',
        inResult: true,
        busy: null,
        overlap: [{ kind: 'tech', names: ['Java'] }],
      },
    ]
    mockPost.mockResolvedValueOnce({
      data: { isSuccess: true, code: 'COMMON200', message: '', result: { people } },
    })
    const shown = Array.from({ length: 600 }, (_, i) => `V${i}`)
    await expect(getSimilarPeople('V/1', shown)).resolves.toEqual(people)
    const [url, body] = mockPost.mock.calls[0]
    expect(url).toBe('/people/V%2F1/similar')
    expect((body as { resultPeople: string[] }).resultPeople).toEqual(shown.slice(0, 500))
  })

  it('비교는 고른 순서대로 보내고, 안 해 본 칸과 모르는 값은 null로 받는다', async () => {
    const result = {
      people: [
        { personId: 'V2', name: '가상이', busy: null, projects: 3 },
        { personId: 'V1', name: '가상일', busy: '투입 중', projects: 0 },
      ],
      together: [{ people: ['V2', 'V1'], months: null, total: 1, projects: ['가상 구축'] }],
      kinds: [
        {
          kind: 'tech',
          total: 1,
          rows: [
            {
              name: 'Java',
              cells: [null, { months: null, ongoing: false, last: null, level: '상' }],
            },
          ],
        },
      ],
    }
    mockPost.mockResolvedValueOnce({
      data: { isSuccess: true, code: 'COMMON200', message: '', result },
    })
    await expect(comparePeople(['V2', 'V1'])).resolves.toEqual(result)
    expect(mockPost.mock.calls[0].slice(0, 2)).toEqual([
      '/people/compare',
      { people: ['V2', 'V1'] },
    ])
  })

  it('uses confirmed career years and distinguishes unavailable supplemental data', async () => {
    const response = (careerYears: number | null, profileAvailable: boolean) => ({
      data: {
        isSuccess: true,
        code: 'COMMON200',
        message: '성공',
        result: { personId: 'V0001', careerYears, profileAvailable },
      },
    })
    const person = { name: '테스트 인물', years: 26 }
    mockGet.mockResolvedValueOnce(response(null, false)).mockResolvedValueOnce(response(5, true))

    const unavailable = await getPersonDetail('V0001', { person })
    expect(unavailable.years).toBeNull()
    expect(unavailable.profileAvailable).toBe(false)

    const confirmed = await getPersonDetail('V0001', { person })
    expect(confirmed.years).toBe(5)
    expect(confirmed.profileAvailable).toBe(true)
  })

  it('요약을 만든 방법을 그대로 받고, 안 오거나 모르는 값이면 null로 둔다', async () => {
    for (const [sent, expected] of [
      ['rule', 'rule'],
      ['ai', 'ai'],
      ['other', null],
      [undefined, null],
    ]) {
      mockGet.mockResolvedValueOnce({
        data: {
          isSuccess: true,
          code: 'COMMON200',
          message: '',
          result: { personId: 'V0001', summary: '요약', summarySource: sent },
        },
      })
      const detail = await getPersonDetail('V0001')
      expect([detail.summary, detail.summarySource]).toEqual(['요약', expected])
    }
  })

  it('fetches person projects via GET /people/{id} without sending sessionId', async () => {
    mockGet.mockResolvedValueOnce({
      data: {
        isSuccess: true,
        code: 'COMMON200',
        message: '성공',
        result: {
          personId: 'V0067',
          clients: [{ code: 'C0002', name: 'SK하이닉스' }],
          skills: ['Java', 'Oracle'],
          reason: null,
          programProjects: [
            {
              code: 'P0900',
              inHouse: true,
              name: 'KEPLA 2차',
              phase: '2차',
              period: { from: '2025-06', to: null },
              role: 'PM',
              skills: ['Java'],
              sourceName: null,
            },
          ],
          history: [
            {
              code: 'P0900',
              inHouse: true,
              name: 'KEPLA 2차',
              phase: '2차',
              period: { from: '2025-06', to: null },
              role: 'PM',
              skills: ['Java'],
              sourceName: null,
            },
            {
              code: null,
              inHouse: false,
              name: '삼성전자 (입사 전)',
              phase: null,
              period: null,
              role: 'PL',
              skills: ['Oracle'],
              sourceName: null,
            },
          ],
        },
      },
    })

    const detail = await getPersonDetail('V0067', {
      businessCode: 'B0012',
      person: { name: '김민수', years: 10 },
    })

    expect(mockGet).toHaveBeenCalledWith(
      '/people/V0067',
      expect.objectContaining({ params: { programCode: 'B0012' } }),
    )
    expect(detail.name).toBe('김민수')
    expect(detail.years).toBe(10)
    expect(detail.clients).toEqual(['SK하이닉스'])
    expect(detail.businessProjects).toHaveLength(1)
    expect(detail.history).toHaveLength(2)
    expect(detail.history[1].code).toBeNull()
    expect(detail.history[1].inHouse).toBe(false)
  })

  it('keeps the RDS usage order separate from the full skill list', async () => {
    mockGet.mockResolvedValueOnce({
      data: {
        isSuccess: true,
        code: 'COMMON200',
        message: '성공',
        result: {
          personId: 'V0067',
          currentTeam: '플랫폼개발팀',
          topUsedSkills: ['React', 'Kafka', 'Vue.js', 'Elasticsearch', 'GitLab', 'Redis'],
          primaryDomain: { name: '유통/물류/서비스', projectCount: 10 },
          skills: ['Java', 'React'],
        },
      },
    })

    const detail = await getPersonDetail('V0067')
    expect(detail.team).toBe('플랫폼개발팀')
    expect(detail.topUsedSkills).toEqual(['React', 'Kafka', 'Vue.js', 'Elasticsearch', 'GitLab'])
    expect(detail.primaryDomain).toEqual({ name: '유통/물류/서비스', projectCount: 10 })
    expect(detail.skills).toEqual(['Java', 'React'])
  })

  it('keeps graph history when optional profile fields are unavailable', async () => {
    mockGet.mockResolvedValueOnce({
      data: {
        isSuccess: true,
        code: 'COMMON200',
        message: '성공',
        result: {
          personId: 'V0067',
          summary: 99,
          certifications: [null, 'SQLD', { name: '정보처리기사', issuer: '한국산업인력공단' }],
          expertActivities: null,
          awards: [99, '우수상'],
          history: [{ code: null, name: '기존 프로젝트', role: 'PM' }],
        },
      },
    })

    const detail = await getPersonDetail('V0067')
    expect(detail.history.map(({ name }) => name)).toEqual(['기존 프로젝트'])
    expect(detail.summary).toBeNull()
    expect(detail.team).toBeUndefined()
    expect(detail.topUsedSkills).toEqual([])
    expect(detail.primaryDomain).toBeNull()
    expect(detail.certificates).toEqual(['SQLD', '정보처리기사'])
    expect(detail.certifications).toHaveLength(2)
    expect(detail.expertActivities).toBeNull()
    expect(detail.awards).toEqual(['우수상'])
  })

  it.each([
    {
      raw: '  **전문활동 제목**\r\n\r\n- 현업 사례 공유  ',
      expected: '  **전문활동 제목**\r\n\r\n- 현업 사례 공유  ',
    },
    { raw: undefined, expected: '**전문활동 제목**\n현업 사례 공유' },
    { raw: null, expected: null },
  ])(
    'prefers the original expert activities when the API includes the field ($raw)',
    async ({ raw, expected }) => {
      mockGet.mockResolvedValueOnce({
        data: {
          isSuccess: true,
          code: 'COMMON200',
          message: '성공',
          result: {
            personId: 'V0067',
            expertActivitiesRaw: raw,
            expertActivities: ['**전문활동 제목**', '현업 사례 공유'],
          },
        },
      })

      const detail = await getPersonDetail('V0067')
      expect(detail.expertActivities).toBe(expected)
    },
  )
})
