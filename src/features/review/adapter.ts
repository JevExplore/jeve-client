import type { ReviewCard, ReviewDecision } from '@/api/reviews'
import type { ReviewType } from '@/common/types/review'

import type { ChangeRequestItem, PieceChoice, ReviewItem, ReviewPiece } from './types'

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

/** 2026-11-28T17:40:33+0900 (콜론 없는 시간대)도 읽음. 못 읽으면 undefined */
function parseTime(time: string | undefined) {
  if (!time) return undefined
  const parsed = Date.parse(time.replace(/([+-]\d{2})(\d{2})$/, '$1:$2'))
  return Number.isNaN(parsed) ? undefined : parsed
}

/** 대기 일수. 시각을 모르면 0일 (화면이 현재 시각을 갱신하며 다시 계산함) */
export function waitingDays(item: Pick<ReviewItem, 'waitingSince'>, now: number) {
  return item.waitingSince === undefined
    ? 0
    : Math.max(0, Math.floor((now - item.waitingSince) / DAY_MS))
}

/** 확률 높은 순. 패널은 첫 후보를 기본으로 골라서, 표에 보이는 최고 후보와 기본 승인 후보가 같게 */
const toCandidates = (issue: ReviewCard['card']['issues'][number]) =>
  issue.candidates
    // 코드가 빈 후보는 보낼 수 없어서 뺌 (남은 게 없으면 고를 게 없음 → 수정 요청)
    .filter((c) => c.id.trim() !== '')
    .sort((a, b) => (b.prob ?? 0) - (a.prob ?? 0))
    .map((c) => ({
      code: c.id,
      label: c.name,
      // 비교는 원래 정밀도로, 보여줄 때 반올림
      score: (c.prob ?? 0) * 100,
    }))

/** 정규화 서버 검토 카드 → 검토 표 · 상세 패널 한 줄 */
export function toReviewItem(review: ReviewCard): ReviewItem {
  const { card } = review
  const type = TYPE_OF[review.branch]
  const row = card.context?.row ?? {}
  const period = periodOf(row, card)

  let source: string
  let context: string
  let pieces: ReviewPiece[]
  // '목록에 없음'에서 마스터 전체를 찾아 고를 수 있는지 (프로젝트 projectId, 역할·기술 itemIds 둘 다 후보 밖 마스터 코드를 받음)
  let pickFromMaster: boolean
  let approvesClient = false
  const raw: ReviewItem['raw'] = []

  if (type === 'project') {
    // 프로젝트 이슈가 있으면 프로젝트 후보만. 고객사 이슈의 후보(C...)를 projectId로 보내지 않게 한다.
    // 고객사만 못 정한 카드는 입사 전 이력일 때만 고객사 후보로 승인함 (서버: 입사 전은 client_id, 입사 후는 project_id 필수)
    const projectIssue = card.issues.find((i) => i.field === 'project')
    const clientIssue = card.issues.find((i) => i.field === 'client')
    // 원문 행에 고객사가 없으면 고객사 이슈의 원문으로 (상세 패널에서 원문을 보고 후보를 고르게)
    // 공백뿐인 표기는 없는 것으로 (뒤 값으로 넘어가서 이슈의 원문이 가려지지 않게)
    const client =
      card.steps?.find((s) => s.field === 'client')?.text?.trim() ||
      text(row.client).trim() ||
      clientIssue?.target?.trim() ||
      ''
    // 고객사·프로젝트 카드의 context.row에는 고객사·프로젝트명 칸이 없음 (jev가 판정 대상이라 빼고 줌. 역할·기술 카드에만 있음)
    // → 원천 프로젝트명은 프로젝트 이슈의 target뿐. 고객사만 못 정한 카드는 원천 프로젝트명이 없어서 고객사 표기를 원문으로 보여줌
    // 공백뿐인 프로젝트명은 없는 것으로 (고객사 원문 대체와 프로젝트명 줄 표시 판단 전에 정리)
    const projectName = projectIssue?.target?.trim() || text(row.projectName).trim()
    const clientOnly = !projectIssue && clientIssue !== undefined
    source = projectName || (clientOnly ? client : '')
    // 원문이 고객사 표기면 설명 줄에 같은 표기를 또 쓰지 않음
    context = [source === client ? '' : client, period].filter(Boolean).join(' · ')
    // 고객사만 못 정한 카드는 수정 요청 메모가 고객사 표기를 가리키게
    const pieceText = clientOnly ? client || source : source
    // 입사 전 이력의 고객사만 못 정한 카드는 마스터 고객사(clientId)로 승인 (서버: 입사 후는 project_id 필수라 수정 요청)
    approvesClient = clientOnly && card.preHire === true
    // NEW_CLIENT(처음 보는 고객사)는 jev 후보를 쓰지 않음 (마스터에서 고르거나 새로 만들어 승인)
    const clientCandidates = approvesClient && clientIssue?.reason !== 'NEW_CLIENT'
    const issueForCandidates = projectIssue ?? (clientCandidates ? clientIssue : undefined)
    pieces = [
      { text: pieceText, candidates: issueForCandidates ? toCandidates(issueForCandidates) : [] },
    ]
    // 마스터 전체에서 고르기: 프로젝트 이슈가 있으면 프로젝트, 입사 전 고객사만 못 정했으면 고객사
    pickFromMaster = projectIssue !== undefined || approvesClient
    raw.push(
      { label: '프로젝트명', value: projectName },
      { label: '고객사', value: client },
      { label: '기간', value: period },
    )
  } else {
    source = card.raw ?? ''
    context = text(row.projectName)
    pieces = [
      // 코드가 빈 확정 조각은 보낼 수 없어서 골라야 할 조각(후보 없음 → 수정 요청)으로
      ...card.confirmed.map((entry) =>
        entry.id.trim()
          ? { text: entry.name, confirmed: `${entry.name} (${entry.id})`, itemId: entry.id }
          : { text: entry.name, candidates: [] },
      ),
      ...card.issues.map((issue) => ({
        text: issue.target ?? '',
        candidates: toCandidates(issue),
      })),
    ]
    // 조각마다 마스터 기술·역할 전체에서 고를 수 있음 (정규화 서버가 item_ids를 마스터 전체로 검사)
    pickFromMaster = true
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
    // 등급·평균은 원래 값으로 계산하고 보여줄 때만 반올림
    confidence: best?.score ?? 0,
    waitingSince: parseTime(card.trace?.time),
    raw: raw.filter((r) => r.value),
    rawNote: text(row.achievement) || undefined,
    pieces,
    pickFromMaster,
    approvesClient,
  }
}

/** 수정 요청을 보내 둔 카드 → 수정 요청 표 한 줄. 표기 · 설명은 검토 대기 표와 같게 */
export function toChangeRequestItem(review: ReviewCard): ChangeRequestItem {
  const { rowCode, taskId, type, person, source, context } = toReviewItem(review)
  return {
    taskId,
    rowCode,
    type,
    person,
    source,
    context,
    note: review.lastDecision?.note?.trim() ?? '',
    actor: review.lastDecision?.actor?.trim() ?? '',
  }
}

/** 마스터에서 직접 고른 항목을 조각 후보 끝에 붙인 카드 (그 코드도 후보처럼 승인되게. 화면은 '목록에 없음' 자리에 보임) */
export function withPicked(
  item: ReviewItem,
  picked: Record<number, { code: string; name: string }>,
): ReviewItem {
  return {
    ...item,
    pieces: item.pieces.map((piece, index) => {
      const master = picked[index]
      // 이미 후보에 있는 코드면 다시 붙이지 않음
      if (!master || piece.candidates?.some((c) => c.code === master.code)) return piece
      const candidate = { code: master.code, label: master.name, score: 0 }
      return { ...piece, candidates: [...(piece.candidates ?? []), candidate] }
    }),
  }
}

/** 상세 패널에서 고른 값 → 서버 결정. 목록에 없음(또는 고를 게 없음)이 있으면 승인 대신 수정 요청 */
export function toDecision(
  item: ReviewItem,
  choices: Record<number, PieceChoice>,
  addAlias: boolean,
): ReviewDecision {
  const base = { decisionRevision: item.decisionRevision }
  // 역할·기술인데 조각이 하나도 없으면 고른 것 없이 빈 승인이 됨 → 수정 요청
  if (item.type !== 'project' && item.pieces.length === 0) {
    return { ...base, action: 'changes_requested', note: '원천 표기를 확인해 주세요.' }
  }
  // 이 카드 후보에 없는 코드는 고르지 않은 것으로 봄 (앞 카드에서 남은 값이 새 카드로 가지 않게)
  const isCandidate = (piece: ReviewPiece, choice: PieceChoice | undefined) =>
    piece.candidates?.some((c) => (c.code ?? c.label) === choice) ?? false
  const unresolved = item.pieces.filter((piece, index) => {
    if (piece.confirmed) return false
    const choice = choices[index]
    if (choice === 'not-listed' || choice === undefined) return true
    if (choice === 'none') return item.type === 'project'
    return !isCandidate(piece, choice)
  })
  if (unresolved.length > 0) {
    // 조각 표기가 비었으면 카드 원문으로, 그것도 없으면 일반 문구
    const labels = unresolved.map((p) => p.text.trim() || item.source.trim()).filter(Boolean)
    return {
      ...base,
      action: 'changes_requested',
      note: labels.length
        ? `목록에 없는 표기: ${[...new Set(labels)].map((l) => `'${l}'`).join(', ')}`
        : '원천 표기를 확인해 주세요.',
    }
  }

  if (item.type === 'project') {
    const code = String(choices[0])
    return item.approvesClient
      ? { ...base, action: 'approve', clientId: code, preHire: true }
      : { ...base, action: 'approve', projectId: code }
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
  // 빈 표기는 별칭으로 안 보냄 (패널도 그때 체크박스를 숨김)
  const registerAlias = addAlias && aliasable.length === 1 && aliasable[0].piece.text.trim() !== ''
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
