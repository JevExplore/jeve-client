import type { ReviewCard, ReviewDecision } from '@/api/reviews'
import type { ReviewType } from '@/common/types/review'

import type { PieceChoice, ReviewItem, ReviewPiece } from './types'

const TYPE_OF: Record<ReviewCard['branch'], ReviewType> = {
  client_project: 'project',
  role: 'role',
  tech: 'tech',
}

const DAY_MS = 24 * 60 * 60 * 1000

const text = (value: unknown) => (typeof value === 'string' ? value : '')

/** 20240401 → 2024.04 */
const yearMonth = (value: string | null | undefined) =>
  value && /^\d{8}$/.test(value) ? `${value.slice(0, 4)}.${value.slice(4, 6)}` : ''

/** '20240401 - 20240630' 또는 period_start, period_end → 2024.04 – 2024.06 */
function periodOf(row: Record<string, unknown>, card: ReviewCard['card']) {
  const [start, end] = text(row.period).split(/\s*-\s*/)
  const from = yearMonth(card.periodStart) || yearMonth(start)
  const to = yearMonth(card.periodEnd) || yearMonth(end)
  return from || to ? `${from} – ${to}` : text(row.period)
}

/** 2026-11-28T17:40:33+0900 (콜론 없는 시간대)도 읽음. 못 읽으면 0일 */
function waitingDays(time: string | undefined, now: number) {
  if (!time) return 0
  const parsed = Date.parse(time.replace(/([+-]\d{2})(\d{2})$/, '$1:$2'))
  return Number.isNaN(parsed) ? 0 : Math.max(0, Math.floor((now - parsed) / DAY_MS))
}

/** 확률 높은 순. 패널은 첫 후보를 기본으로 골라서, 표에 보이는 최고 후보와 기본 승인 후보가 같게 */
const toCandidates = (issue: ReviewCard['card']['issues'][number]) =>
  [...issue.candidates]
    .sort((a, b) => (b.prob ?? 0) - (a.prob ?? 0))
    .map((c) => ({
      code: c.id,
      label: c.name,
      score: Math.round((c.prob ?? 0) * 100),
    }))

/** 정규화 서버 검토 카드 → 검토 표 · 상세 패널 한 줄 */
export function toReviewItem(review: ReviewCard, now = Date.now()): ReviewItem {
  const { card } = review
  const type = TYPE_OF[review.branch]
  const row = card.context?.row ?? {}
  const period = periodOf(row, card)

  let source: string
  let context: string
  let pieces: ReviewPiece[]
  const raw: ReviewItem['raw'] = []

  if (type === 'project') {
    // 프로젝트 후보만. 고객사 이슈의 후보(C...)를 projectId로 보내지 않게, 프로젝트 이슈가 없으면 후보 없음(수정 요청)
    const projectIssue = card.issues.find((i) => i.field === 'project')
    const clientIssue = card.issues.find((i) => i.field === 'client')
    const client = card.steps?.find((s) => s.field === 'client')?.text ?? text(row.client)
    source = projectIssue?.target ?? text(row.projectName)
    context = [client, period].filter(Boolean).join(' · ')
    // 고객사만 못 정한 카드는 수정 요청 메모가 고객사 표기를 가리키게
    const pieceText = !projectIssue && clientIssue ? client || clientIssue.target || source : source
    pieces = [{ text: pieceText, candidates: projectIssue ? toCandidates(projectIssue) : [] }]
    raw.push(
      { label: '프로젝트명', value: source },
      { label: '고객사', value: client },
      { label: '기간', value: period },
    )
  } else {
    source = card.raw ?? ''
    context = text(row.projectName)
    pieces = [
      ...card.confirmed.map((entry) => ({
        text: entry.name,
        confirmed: `${entry.name} (${entry.id})`,
        itemId: entry.id,
      })),
      ...card.issues.map((issue) => ({
        text: issue.target ?? '',
        candidates: toCandidates(issue),
      })),
    ]
    raw.push(
      { label: '프로젝트명', value: context },
      { label: '고객사', value: text(row.client) },
      { label: '기간', value: period },
      { label: type === 'role' ? '역할' : '기술', value: source },
    )
  }

  // 모든 조각의 모든 후보 중 가장 높은 확률 (서버가 순서대로 준다고 가정하지 않음)
  const tops = pieces.flatMap((p) => p.candidates ?? [])
  const best = tops.reduce<(typeof tops)[number] | undefined>(
    (acc, c) => (!acc || c.score > acc.score ? c : acc),
    undefined,
  )
  const firstIssue = card.issues[0]

  return {
    rowCode: review.rowId,
    taskId: review.taskId,
    decisionRevision: review.decisionRevision,
    type,
    person: review.personName ?? review.personId,
    source,
    context,
    summary: best
      ? { meta: best.code ?? '', label: best.label }
      : { meta: firstIssue?.reasonText ?? '', label: '후보 없음' },
    confidence: best?.score ?? 0,
    waitingDays: waitingDays(card.trace?.time, now),
    raw: raw.filter((r) => r.value),
    rawNote: text(row.achievement) || undefined,
    pieces,
  }
}

/** 상세 패널에서 고른 값 → 서버 결정. 목록에 없음(또는 고를 게 없음)이 있으면 승인 대신 수정 요청 */
export function toDecision(
  item: ReviewItem,
  choices: Record<number, PieceChoice>,
  addAlias: boolean,
): ReviewDecision {
  const base = { decisionRevision: item.decisionRevision }
  // 이 카드 후보에 없는 코드는 고르지 않은 것으로 봄 (앞 카드에서 남은 값이 새 카드로 가지 않게)
  const isCandidate = (piece: ReviewPiece, choice: PieceChoice | undefined) =>
    piece.candidates?.some((c) => c.code === choice) ?? false
  const unresolved = item.pieces.filter((piece, index) => {
    if (piece.confirmed) return false
    const choice = choices[index]
    if (choice === 'not-listed' || choice === undefined) return true
    if (choice === 'none') return item.type === 'project'
    return !isCandidate(piece, choice)
  })
  if (unresolved.length > 0) {
    return {
      ...base,
      action: 'changes_requested',
      note: `목록에 없는 표기: ${unresolved.map((p) => `'${p.text}'`).join(', ')}`,
    }
  }

  if (item.type === 'project') {
    return { ...base, action: 'approve', projectId: String(choices[0]) }
  }

  const chosen = item.pieces.flatMap((piece, index) => {
    if (piece.itemId) return [{ piece, itemId: piece.itemId, picked: false }]
    const choice = choices[index]
    return choice && choice !== 'none' && choice !== 'not-listed'
      ? [{ piece, itemId: String(choice), picked: true }]
      : []
  })
  const itemIds = [...new Set(chosen.map((c) => c.itemId))]
  // 별칭은 조각 하나에 마스터 후보를 골랐을 때만 (패널의 체크박스와 같은 조건)
  const aliasable = item.pieces.length === 1 ? chosen.filter((c) => c.picked) : []
  const registerAlias = addAlias && aliasable.length === 1
  return {
    ...base,
    action: 'approve',
    itemIds,
    ...(registerAlias && {
      registerAlias: true,
      aliases: [{ text: aliasable[0].piece.text, itemId: aliasable[0].itemId }],
    }),
  }
}
