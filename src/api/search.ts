import { isAxiosError } from 'axios'
import { z } from 'zod'

import { apiClient } from './client'
import { apiResponseSchema } from './response'

/** 서버가 검색 에이전트를 최대 65초 기다리므로 프론트는 그보다 길게 설정 */
export const SEARCH_TIMEOUT_MS = 75_000

const notFoundSpanSchema = z.object({
  start: z.number().int().nonnegative(),
  end: z.number().int().nonnegative(),
})

export const notFoundItemSchema = z.object({
  field: z.string(),
  text: z.string(),
  spans: z.array(notFoundSpanSchema).optional().default([]),
})
export type NotFoundItem = z.infer<typeof notFoundItemSchema>

const searchShapeSchema = z
  .object({
    type: z.string(),
  })
  .catchall(z.unknown())

const searchRefSchema = z.object({
  code: z.string(),
  name: z.string(),
})

const searchContextSchema = z
  .object({
    program: searchRefSchema.nullish(),
    client: searchRefSchema.nullish(),
    criteria: z.enum(['collab', 'program']).nullish(),
    period: z
      .object({
        from: z.string(),
        to: z.string(),
      })
      .nullish(),
  })
  .catchall(z.unknown())

/**
 * 에이전트 안내(notes) 중 화면에 안 띄우는 것
 * - 근거 그래프가 잘렸다는 안내 (graphdb agent/result.py TRUNCATED) — 화면에서 노드를 펼쳐 더 볼 수 있어서 필요 없음
 */
const HIDDEN_NOTES = new Set(['결과가 많아 관계 그래프는 일부만 보여 드려요.'])

/** 화면에 띄울 안내만 남김 */
export const visibleNotes = (notes?: readonly string[] | null) =>
  (notes ?? []).filter((note) => !HIDDEN_NOTES.has(note.trim()))

/** 기간 필터 프리셋 하나의 서버 결과 (jeve-server#170). 전체는 from, to가 null */
const periodResultSchema = z.object({
  from: z.string().nullable(),
  to: z.string().nullable(),
  total: z.number().int().nonnegative().nullish(),
  rows: z.array(z.record(z.string(), z.unknown())).nullish(),
  /** 그 기간에 맞은 사람 id 전체 (100줄로 자르기 전). 다 모르면 null, 배포 전 서버는 없음 */
  personIds: z.array(z.string()).nullish(),
})

/**
 * 결과가 적을 때 하나씩 풀어 볼 수 있는 조건 (jeve-server#180). total은 그 조건만 풀었을 때의 인원
 * broader가 있으면 빼는 대신 그 도메인으로 넓힘
 */
const relaxableConditionSchema = z.object({
  key: z.string(),
  label: z.string(),
  broader: z.string().nullish(),
  total: z.number().int().nonnegative(),
})
export type RelaxableCondition = z.infer<typeof relaxableConditionSchema>

/** 고를 수 있는 정렬 기준 (jeve-server#182) */
const sortOptionSchema = z.object({ key: z.string(), label: z.string(), selected: z.boolean() })
export type SortOption = z.infer<typeof sortOptionSchema>

/** 결과가 많을 때 더해 볼 조건. total은 더했을 때 남는 인원 */
const suggestionSchema = z.object({
  key: z.string(),
  label: z.string(),
  total: z.number().int().nonnegative(),
})
export type Suggestion = z.infer<typeof suggestionSchema>

/** 추천순 줄에 붙는 이유 두 개까지와 약한 점 하나 */
export const rankNoteSchema = z.object({
  reasons: z.array(z.string()),
  weak: z.string().nullish(),
})
export type RankNote = z.infer<typeof rankNoteSchema>

/** 조건이 하나만 안 맞는 사람. missing은 conditions의 key */
const nearPersonSchema = z.object({
  personId: z.string(),
  personName: z.string().nullish(),
  missing: z.string(),
  reasons: z.array(z.string()).nullish(),
  weak: z.string().nullish(),
  busy: z.string().nullish(),
})
export type NearPerson = z.infer<typeof nearPersonSchema>

/** 프리셋별 결과 — 최근 N년은 기준일 연도 - N년 1월 ~ 기준일 연도 12월. 시간 안에 못 만든 기간은 null */
const periodsSchema = z.object({
  all: periodResultSchema,
  y1: periodResultSchema.nullish(),
  y3: periodResultSchema.nullish(),
  y5: periodResultSchema.nullish(),
})
export type SearchPeriods = z.infer<typeof periodsSchema>

/** 질문 기록의 한 단계 */
const replayStepNumberSchema = z.number().int().positive()
const replayStepSchema = z.object({
  step: replayStepNumberSchema,
  /** 이어 물은 앞 단계 번호. 처음 질문은 null, 배포 전 서버는 없음 */
  parentStep: replayStepNumberSchema.nullish(),
  question: z.string(),
  resultCount: z.number().int().nonnegative().nullish(),
  askedAt: z.string().nullish(),
  replayable: z.boolean(),
})
export type ReplayStep = z.infer<typeof replayStepSchema>

export const searchReadySchema = z.object({
  status: z.literal('ready'),
  sessionId: z.string(),
  notes: z.array(z.string()).nullish(),
  shape: searchShapeSchema.nullish(),
  total: z.number().int().nonnegative().nullish(),
  rows: z.array(z.record(z.string(), z.unknown())).nullish(),
  columns: z.array(z.string()).nullish(),
  context: searchContextSchema.nullish(),
  people: z.array(z.record(z.string(), z.unknown())).nullish(),
  evidence: z
    .object({
      nodes: z.array(z.unknown()).optional(),
      edges: z.array(z.unknown()).optional(),
      paths: z.record(z.string(), z.array(z.string())).optional(),
    })
    .nullish(),
  historyId: z.string().nullish(),
  /** 기간별 결과. 기간 필터를 못 쓰거나 기간을 골라 다시 연 응답, 배포 전 서버는 없음 */
  periods: periodsSchema.nullish(),
  /** 기간 필터를 못 쓰는 이유 — no_history, asked_period, not_parameterized (모르는 값도 받음) */
  periodUnavailable: z.string().nullish(),
  /** 아래 넷은 배포 전 서버는 없음. 곁들이는 것이라 모양이 달라도 검색 결과는 보여 줌 */
  orders: z.array(sortOptionSchema).nullish().catch([]),
  suggestions: z.array(suggestionSchema).nullish().catch([]),
  conditions: z.array(relaxableConditionSchema).nullish().catch([]),
  near: z.array(nearPersonSchema).nullish().catch([]),
  /** 버튼으로 다시 검색한 응답에만. 질문 기록에 남은 말 ("Kafka 조건 빼기", "이름순으로 보기") */
  question: z.string().nullish(),
  /** 기록 전체 단계와 이 결과의 단계 번호. 기록에 저장되지 않은 결과나 배포 전 서버의 질문 보내기 응답에는 없음 */
  steps: z.array(replayStepSchema).nullish().catch(undefined),
  selectedStep: replayStepNumberSchema.nullish().catch(undefined),
  /** 이 결과에서 이어 물으면 같은 기록에 남는지. 배포 전 서버는 마지막 단계만 true */
  canFollowUp: z.boolean().nullish().catch(undefined),
})
export type SearchReadyResponse = z.infer<typeof searchReadySchema>

export const searchEndSchema = z.object({
  status: z.literal('end'),
  /** 검색하지 못한 사유 (not_found, no_data 등). 배포 전 서버는 없고, 모르는 값도 받음 */
  reason: z.string().nullish(),
  guide: z.string().nullish(),
  notFound: z.array(notFoundItemSchema).nullish(),
})
export type SearchEndResponse = z.infer<typeof searchEndSchema>

export const searchApiResponseSchema = z.discriminatedUnion('status', [
  searchReadySchema,
  searchEndSchema,
])
export type SearchApiResponse = z.infer<typeof searchApiResponseSchema>

const searchEnvelopeSchema = apiResponseSchema(searchApiResponseSchema)
const searchReadyEnvelopeSchema = apiResponseSchema(searchReadySchema)
const replayStepsSchema = z.object({
  selectedStep: replayStepNumberSchema,
  steps: z.array(replayStepSchema),
})

const replayUnavailableSchema = z.object({
  code: z.literal('SEARCH4091'),
  result: replayStepsSchema,
})

/** 기간을 골라 다시 열 수 없는 결과 (SEARCH4092) */
export function isPeriodUnavailable(error: unknown) {
  return (
    isAxiosError(error) &&
    error.response?.status === 409 &&
    (error.response.data as { code?: unknown } | undefined)?.code === 'SEARCH4092'
  )
}

export function getUnavailableReplay(error: unknown) {
  if (!isAxiosError(error) || error.response?.status !== 409) return undefined
  const parsed = replayUnavailableSchema.safeParse(error.response.data)
  return parsed.success ? parsed.data.result : undefined
}

/** 다시 열기 응답 — 처음 질문부터 이 결과까지 이어 물은 질문들 (마지막이 지금 결과의 질문). 배포 전 서버는 없음 */
export const reopenReadySchema = searchReadySchema.extend({
  questions: z.array(z.string()).nullish(),
})
export type ReopenReadyResponse = z.infer<typeof reopenReadySchema>

const reopenReadyEnvelopeSchema = apiResponseSchema(reopenReadySchema)

export interface SearchQuestionParams {
  question: string
  previousSessionId?: string | null
}

/** jeve-server POST /api/v1/search/questions */
export async function sendSearchQuestion(
  body: SearchQuestionParams,
  signal?: AbortSignal,
): Promise<SearchApiResponse> {
  const { data } = await apiClient.post<unknown>(
    '/search/questions',
    {
      question: body.question,
      previousSessionId: body.previousSessionId ?? null,
    },
    { signal, timeout: SEARCH_TIMEOUT_MS },
  )
  return searchEnvelopeSchema.parse(data).result
}

/** 결과가 준 버튼 하나 — 조건 풀기(conditions) · 더하기(suggestions) · 정렬 바꾸기(orders)의 key */
export type RefineChange = { remove: string } | { add: string } | { order: string }

/** jeve-server POST /api/v1/search/refine — 버튼 하나로 다시 검색 (LLM을 안 불러서 빠름). 기록에는 한 단계로 붙음 */
export async function refineSearch(
  body: { sessionId: string } & RefineChange,
  signal?: AbortSignal,
): Promise<SearchReadyResponse> {
  const { data } = await apiClient.post<unknown>('/search/refine', body, {
    signal,
    timeout: SEARCH_TIMEOUT_MS,
  })
  return searchReadyEnvelopeSchema.parse(data).result
}

const examplesEnvelopeSchema = apiResponseSchema(z.object({ questions: z.array(z.string()) }))

/** jeve-server GET /api/v1/search/examples — 데이터에 있는 이름으로 만든 예시 질문 (0~3개, 날마다 바뀜) */
export async function getSearchExamples(signal?: AbortSignal): Promise<string[]> {
  const { data } = await apiClient.get<unknown>('/search/examples', { signal })
  return examplesEnvelopeSchema.parse(data).result.questions
}

/** 다시 열 때 고른 기간 (YYYY-MM-DD) */
export interface ReopenPeriod {
  from: string
  to: string
}

/**
 * jeve-server GET /api/v1/search/histories/{historyId}/result
 * period를 주면 그 기간 결과만 다시 만듦 (jeve-server#170). 응답의 sessionId는 새 세션
 */
export async function reopenSearchHistory(
  historyId: string,
  signal?: AbortSignal,
  step?: number,
  period?: ReopenPeriod,
): Promise<ReopenReadyResponse> {
  const params = {
    ...(step === undefined ? {} : { step }),
    ...(period === undefined ? {} : { from: period.from, to: period.to }),
  }
  const { data } = await apiClient.get<unknown>(
    `/search/histories/${encodeURIComponent(historyId)}/result`,
    {
      signal,
      params: Object.keys(params).length === 0 ? undefined : params,
      timeout: SEARCH_TIMEOUT_MS,
    },
  )
  const result = reopenReadyEnvelopeSchema.parse(data).result
  if (step !== undefined && (result.selectedStep !== step || !result.steps)) {
    throw new Error('요청한 단계의 결과를 받지 못했어요.')
  }
  return result
}

export interface HighlightSegment {
  text: string
  highlighted: boolean
  field?: string
}

/**
 * end.notFound[].spans는 원문 질문의 유니코드 코드 포인트 기준 [start, end).
 * UTF-16 code unit 인덱스(string.slice)가 아닌 Array.from(question) 기준으로 잘라 강조 구간을 만든다.
 */
export function buildNotFoundSegments(
  question: string,
  notFound: readonly NotFoundItem[],
): HighlightSegment[] {
  const chars = Array.from(question)
  if (chars.length === 0) return []

  const ranges: Array<{ start: number; end: number; field: string }> = []
  for (const item of notFound) {
    for (const span of item.spans ?? []) {
      const start = Math.max(0, Math.min(span.start, chars.length))
      const end = Math.max(start, Math.min(span.end, chars.length))
      if (end > start) {
        ranges.push({ start, end, field: item.field })
      }
    }
  }
  if (ranges.length === 0) {
    return [{ text: question, highlighted: false }]
  }

  ranges.sort((a, b) => a.start - b.start || a.end - b.end)
  const merged: Array<{ start: number; end: number; field: string }> = []
  for (const r of ranges) {
    const prev = merged.at(-1)
    if (!prev || r.start >= prev.end) {
      merged.push({ ...r })
    } else if (r.end > prev.end) {
      prev.end = r.end
    }
  }

  const segments: HighlightSegment[] = []
  let cursor = 0
  for (const range of merged) {
    if (range.start > cursor) {
      segments.push({ text: chars.slice(cursor, range.start).join(''), highlighted: false })
    }
    segments.push({
      text: chars.slice(range.start, range.end).join(''),
      highlighted: true,
      field: range.field,
    })
    cursor = range.end
  }
  if (cursor < chars.length) {
    segments.push({ text: chars.slice(cursor).join(''), highlighted: false })
  }
  return segments
}
