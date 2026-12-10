import {
  edgeRoles,
  type FilterFacet,
  type GraphEdge,
  type GraphFilter,
  type GraphNode,
  type PeriodFilter,
  type PeriodKey,
  type PeriodResult,
  type SearchResult,
} from '../types'

export const FILTER_FACETS: FilterFacet[] = ['role', 'skill', 'project', 'business', 'client']

/** 필터 칩 하나 — 값(역할 이름 또는 노드 id)과 보이는 이름 */
export interface FacetOption {
  value: string
  label: string
}

export type FacetOptions = Record<FilterFacet, FacetOption[]>

/** 아무것도 끄지 않은 필터 */
export const emptyGraphFilter = (): GraphFilter => ({
  off: { role: [], skill: [], project: [], business: [], client: [] },
  period: { from: null, to: null },
})

/** 처음 열 때 · 초기화할 때 거는 기간 — 최근 몇 년 */
export const DEFAULT_PERIOD_YEARS = 5

/** 최근 N년 — 연 단위로 N년 전 1월 ~ 올해 12월 (직접 고르는 연도 드롭다운과 같은 기준) */
export function recentPeriod(years: number, now = new Date()): PeriodFilter {
  const year = now.getFullYear()
  return { from: `${year - years}-01`, to: `${year}-12` }
}

/** 질문 기간은 YYYY.MM도 와서 그래프 연월(YYYY-MM)과 문자열로 비교되게 구분자를 맞춤 */
const dashMonth = (ym: string | null) => (ym === null ? null : ym.replace('.', '-'))

/**
 * 결과 화면 기본 필터 — 칩은 다 켜고 기간만 최근 5년
 * 질문에 기간이 있으면(예: '2018년에 Spring 쓴 사람') 그 기간으로 — 최근 5년으로 두면 답이 전부 가려짐
 */
export const defaultGraphFilter = (questionPeriod: PeriodFilter | null = null): GraphFilter => ({
  ...emptyGraphFilter(),
  period:
    questionPeriod && hasPeriodFilter(questionPeriod)
      ? { from: dashMonth(questionPeriod.from), to: dashMonth(questionPeriod.to) }
      : recentPeriod(DEFAULT_PERIOD_YEARS),
})

/**
 * 기간 필터 방식 (#268)
 * - server: 서버 기간별 결과(periods)대로
 * - off: 기간 필터를 못 쓰는 결과 (참여 조건 없음, 기간을 넣을 수 없는 Text2Cypher). 안내만 하고 안 거름
 * - legacy: 질문에 기간이 있거나 배포 전 서버 — 예전처럼 화면에서 거름
 */
export type PeriodMode = 'server' | 'off' | 'legacy'

export function periodModeOf(
  result: Pick<SearchResult, 'periods' | 'periodUnavailable'>,
): PeriodMode {
  if (result.periods) return 'server'
  if (result.periodUnavailable && result.periodUnavailable !== 'asked_period') return 'off'
  return 'legacy'
}

/** 기간 필터를 못 쓰는 이유별 안내 */
export const PERIOD_UNAVAILABLE_NOTICE: Record<string, string> = {
  no_history: '프로젝트 조건이 없는 질문이라 기간 필터를 쓸 수 없어요',
  not_parameterized: '이 질문은 기간별로 다시 셀 수 없어서 기간 필터를 쓸 수 없어요',
}
export const DEFAULT_PERIOD_UNAVAILABLE_NOTICE = '이 결과는 기간 필터를 쓸 수 없어요'

const PRESET_YEARS: Record<Exclude<PeriodKey, 'all'>, number> = { y1: 1, y3: 3, y5: 5 }

/** 지금 기간이 어느 프리셋인지. 직접 고른 기간이면 null */
export function presetKeyOf(period: PeriodFilter, now = new Date()): PeriodKey | null {
  if (!hasPeriodFilter(period)) return 'all'
  for (const [key, years] of Object.entries(PRESET_YEARS) as [
    Exclude<PeriodKey, 'all'>,
    number,
  ][]) {
    const preset = recentPeriod(years, now)
    if (period.from === preset.from && period.to === preset.to) return key
  }
  return null
}

/** YYYY-MM 기간 → 서버에 보낼 YYYY-MM-DD (끝은 그 달 마지막 날). 한쪽이 비면 처음 · 올해 끝까지 */
export function reopenRange(period: PeriodFilter, now = new Date()) {
  const from = period.from ?? '1900-01'
  const to = period.to ?? `${now.getFullYear()}-12`
  const [lo, hi] = from > to ? [to, from] : [from, to]
  const [year, month] = hi.split('-').map(Number)
  const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate()
  return { from: `${lo}-01`, to: `${hi}-${String(lastDay).padStart(2, '0')}` }
}

/** 기간 필터가 켜져 있는지 */
export const hasPeriodFilter = (period: PeriodFilter) => period.from !== null || period.to !== null

/**
 * 적용된 필터 수 (필터 버튼의 숫자)
 * - 꺼 둔 칩 중 지금 패널에 보이는 항목 수 + 기간 필터가 켜져 있으면 1
 * - 그래프에 날짜 있는 항목이 없으면(periodApplies false) 기간은 거를 게 없어서 안 셈 (인물 · 기술만 있는 결과 등)
 */
export const countOff = (filter: GraphFilter, facets: FacetOptions, periodApplies = true) =>
  FILTER_FACETS.reduce((sum, facet) => {
    const off = new Set(filter.off[facet])
    return sum + facets[facet].filter((option) => off.has(option.value)).length
  }, 0) + (periodApplies && hasPeriodFilter(filter.period) ? 1 : 0)

/** 여러 개 고르는 값이 같은지 (고른 순서는 안 봄) */
const sameSelection = (a: readonly string[], b: readonly string[]) =>
  a.length === b.length && a.every((value) => b.includes(value))

/** 두 필터가 같은지. 고칠 때마다 새 객체가 생겨서 값으로 비교함 (껐다 켠 필터도 같게) */
export const sameGraphFilter = (a: GraphFilter, b: GraphFilter) =>
  a.period.from === b.period.from &&
  a.period.to === b.period.to &&
  FILTER_FACETS.every((facet) => sameSelection(a.off[facet], b.off[facet]))

/** YYYY-MM 문자열에서 4자리 연도를 꺼냄 (형식이 다르면 null) */
function yearOf(ym: string | null): number | null {
  if (!ym || ym.length < 4) return null
  const year = Number(ym.slice(0, 4))
  return Number.isInteger(year) && year >= 1900 && year <= 2200 ? year : null
}

/**
 * 지금 그래프의 프로젝트 · 사업 · 참여 이력에 등장하는 연도 범위 (최신 연도부터 내림차순)
 * 최소 연도부터 최대 연도(또는 현재 연도)까지 빈 해 없이 채워 드롭다운에서 바로 고를 수 있게 함
 */
export function periodYears(
  nodes: GraphNode[],
  edges: GraphEdge[],
  nowYear = new Date().getFullYear(),
): number[] {
  let min = Infinity
  let max = -Infinity
  const record = (ym: string | null) => {
    const year = yearOf(ym)
    if (year === null) return
    if (year < min) min = year
    if (year > max) max = year
  }
  for (const node of nodes) {
    if (node.kind === 'project' || node.kind === 'program') {
      record(node.attrs.start)
      record(node.attrs.end)
    }
  }
  for (const edge of edges) {
    if (edge.type === 'PARTICIPATED_IN') {
      record(edge.attrs.start)
      record(edge.attrs.end)
      for (const range of edge.attrs.periods) {
        record(range.start)
        record(range.end)
      }
    } else if (edge.type === 'PRE_HIRE_SERVED') {
      for (const range of edge.attrs.periods) {
        record(range.start)
        record(range.end)
      }
    }
  }
  if (!Number.isFinite(min)) return []
  const top = Math.max(max, nowYear)
  const years: number[] = []
  for (let y = top; y >= min; y--) years.push(y)
  return years
}

/** 항목 기간 [start, end]가 필터 [from, to]와 겹치는지. 날짜가 둘 다 없으면 유지(true) */
function intervalOverlaps(
  start: string | null,
  end: string | null,
  from: string | null,
  to: string | null,
) {
  if (start === null && end === null) return true
  const lo = start && end && start > end ? end : start
  const hi = start && end && start > end ? start : end
  if (to !== null && lo !== null && lo > to) return false
  if (from !== null && hi !== null && hi < from) return false
  return true
}

/** 참여 선의 기간이 필터 [from, to]와 겹치는지. 날짜 정보가 전혀 없으면 유지(true) */
function edgeMatchesPeriod(edge: GraphEdge, from: string | null, to: string | null) {
  if (edge.type === 'PARTICIPATED_IN') {
    const dated = edge.attrs.periods.filter((p) => p.start !== null || p.end !== null)
    if (dated.length > 0) {
      return dated.some((p) => intervalOverlaps(p.start, p.end, from, to))
    }
    return intervalOverlaps(edge.attrs.start, edge.attrs.end, from, to)
  }
  if (edge.type === 'PRE_HIRE_SERVED') {
    const dated = edge.attrs.periods.filter((p) => p.start !== null || p.end !== null)
    if (dated.length === 0) return true
    return dated.some((p) => intervalOverlaps(p.start, p.end, from, to))
  }
  return true
}

/**
 * 서버 기간 결과를 쓸 때의 참여 선 기준 (#268, jeve-graphdb#184와 같은 순서)
 * 참여 날짜가 있으면 그 날짜, 없으면 프로젝트 노드 날짜로 보고, 둘 다 없으면 뺌. 입사 전 이력은 그 이력 날짜만
 */
function edgeMatchesServerPeriod(
  edge: GraphEdge,
  nodeById: ReadonlyMap<string, GraphNode>,
  from: string | null,
  to: string | null,
) {
  if (edge.type !== 'PARTICIPATED_IN' && edge.type !== 'PRE_HIRE_SERVED') return true
  const ranges = edge.attrs.periods.filter((p) => p.start !== null || p.end !== null)
  if (ranges.length > 0) return ranges.some((p) => intervalOverlaps(p.start, p.end, from, to))
  if (edge.type === 'PRE_HIRE_SERVED') return false
  if (edge.attrs.start !== null || edge.attrs.end !== null) {
    return intervalOverlaps(edge.attrs.start, edge.attrs.end, from, to)
  }
  const project = nodeById.get(edge.target)
  if (!project || project.kind !== 'project') return false
  if (project.attrs.start === null && project.attrs.end === null) return false
  return intervalOverlaps(project.attrs.start, project.attrs.end, from, to)
}

/**
 * 서버 기간 결과를 쓸 때 (#268)
 * people: 그 기간 결과 인물. 결과 인물 중 여기 없는 사람은 숨김 (null이면 안 거름 — 직접 고른 기간은 받은 결과가 이미 그 기간)
 */
export interface PeriodRule {
  people: ReadonlySet<string> | null
}

/** 프리셋 서버 결과로 거르는 기준. 사람 id가 그 기간 전부일 때만 사람으로 거르고, 잘렸으면 참여 선 기준으로만 */
export function presetPeriodRule(preset: Pick<PeriodResult, 'personIds' | 'complete'>): PeriodRule {
  return { people: preset.complete ? new Set(preset.personIds) : null }
}

/** 많이 나온 값이 앞, 같으면 이름 순 */
function ranked(counts: Map<string, { label: string; count: number }>): FacetOption[] {
  return [...counts]
    .sort(([, a], [, b]) => b.count - a.count || a.label.localeCompare(b.label, 'ko'))
    .map(([value, { label }]) => ({ value, label }))
}

/**
 * 지금 그래프에 보이는 노드 · 선에서 필터 칩을 만듦 (펼치면 하나씩 늘어남)
 * 역할은 참여 선의 역할, 기술 · 프로젝트 · 사업 · 고객사는 그 노드. 이어진 선이 많은 순
 */
export function facetOptions(nodes: GraphNode[], edges: GraphEdge[]): FacetOptions {
  const degree = new Map<string, number>()
  const roles = new Map<string, { label: string; count: number }>()
  for (const edge of edges) {
    degree.set(edge.source, (degree.get(edge.source) ?? 0) + 1)
    degree.set(edge.target, (degree.get(edge.target) ?? 0) + 1)
    for (const role of edgeRoles(edge)) {
      roles.set(role, { label: role, count: (roles.get(role)?.count ?? 0) + 1 })
    }
  }
  const byKind = (kind: GraphNode['kind']) =>
    ranked(
      new Map(
        nodes
          .filter((node) => node.kind === kind)
          .map((node) => [node.id, { label: node.name, count: degree.get(node.id) ?? 0 }]),
      ),
    )

  return {
    role: ranked(roles),
    skill: byKind('skill'),
    project: byKind('project'),
    business: byKind('program'),
    client: byKind('client'),
  }
}

/** 필터를 적용한 결과 — 뺄 노드 · 선, 결과 인물과 끊겨서 흐리게 둘 노드 */
export interface AppliedFilter {
  hiddenNodes: Set<string>
  hiddenEdges: Set<string>
  dimmed: Set<string>
}

/**
 * 끈 값에 걸리는 노드 · 선을 빼고, 그래서 결과 인물과 이어지지 않게 된 노드는 흐리게 남김
 * - 기술 · 프로젝트 · 사업 · 고객사를 끄면 그 노드. 고객사(FOR_CLIENT)나 사업(IN_PROGRAM)을 끄면 연결된 프로젝트도 함께 숨김
 * - 역할을 끄면 그 역할로 참여한 선 (역할이 여럿이면 다 꺼야. 사람 · 프로젝트는 다른 선으로 이어져 있으면 그대로)
 * - 그래서 선이 하나도 안 남은 노드는 뺌. 결과 인물만 흐리게 남김
 * @param roots 결과 인물 id — 여기서 이어지는지 봄
 * @param periodRule 서버 기간 결과를 쓸 때 (#268). 있으면 기간 밖 결과 인물은 숨기고, 참여 선은 서버와 같은 기준으로 거르고,
 *   참여 선이 다 끊긴 프로젝트 · 사업은 흐리게 두지 않고 숨김. 없으면 예전처럼 화면에서 겹치는 것만 (배포 전 서버, 질문에 기간)
 */
export function applyGraphFilter(
  nodes: GraphNode[],
  edges: GraphEdge[],
  filter: GraphFilter,
  roots: Set<string>,
  periodRule?: PeriodRule,
): AppliedFilter {
  const { off, period } = filter
  const hiddenNodes = new Set([...off.skill, ...off.project, ...off.business, ...off.client])
  for (const edge of edges) {
    if (
      (edge.type === 'FOR_CLIENT' || edge.type === 'IN_PROGRAM') &&
      hiddenNodes.has(edge.target)
    ) {
      hiddenNodes.add(edge.source)
    }
  }

  const offRoles = new Set(off.role)
  // 역할이 여럿인 참여 선은 그 역할을 다 껐을 때만 뺌 (PM · PL 중 PM만 꺼도 PL로 남음)
  const rolesAllOff = (edge: GraphEdge) => {
    const roles = edgeRoles(edge)
    return roles.length > 0 && roles.every((role) => offRoles.has(role))
  }
  // 기간을 빼고 다른 필터만 적용했을 때 선이 남아 있던 노드 — 기간 때문에만 끊긴 프로젝트 · 사업을 구분하는 데 씀
  const facetConnectedIds = new Set(
    edges
      .filter(
        (edge) =>
          !hiddenNodes.has(edge.source) && !hiddenNodes.has(edge.target) && !rolesAllOff(edge),
      )
      .flatMap((edge) => [edge.source, edge.target]),
  )

  const periodActive = hasPeriodFilter(period)
  const periodFrom = period.from && period.to && period.from > period.to ? period.to : period.from
  const periodTo = period.from && period.to && period.from > period.to ? period.from : period.to

  const serverPeriod = periodActive && periodRule !== undefined
  const nodeById = new Map(nodes.map((node) => [node.id, node]))
  // 참여 선이 있던 프로젝트 — 서버 기준에서는 날짜 대신 남은 참여 선으로 숨길지 정함
  const participated = new Set(
    edges.filter((edge) => edge.type === 'PARTICIPATED_IN').map((edge) => edge.target),
  )
  const matchesPeriod = (edge: GraphEdge) =>
    serverPeriod
      ? edgeMatchesServerPeriod(edge, nodeById, periodFrom, periodTo)
      : edgeMatchesPeriod(edge, periodFrom, periodTo)

  if (serverPeriod && periodRule.people) {
    // 서버가 그 기간 결과에 안 넣은 결과 인물
    for (const id of roots) if (!periodRule.people.has(id)) hiddenNodes.add(id)
  }

  if (periodActive) {
    // 1) 프로젝트 중 기간과 겹치지 않는 노드를 먼저 숨김 (날짜 없는 프로젝트는 유지).
    //    서버 기준이면 참여 선이 있던 프로젝트는 아래에서 남은 참여 선으로 정함
    for (const node of nodes) {
      if (
        node.kind === 'project' &&
        !(serverPeriod && participated.has(node.id)) &&
        !intervalOverlaps(node.attrs.start, node.attrs.end, periodFrom, periodTo)
      ) {
        hiddenNodes.add(node.id)
      }
    }
    // 2) 사업은 기간 밖이면서 살아남은 하위 단계 프로젝트도 없을 때만 숨김
    const activeProgramIds = new Set(
      edges
        .filter((edge) => edge.type === 'IN_PROGRAM' && !hiddenNodes.has(edge.source))
        .map((edge) => edge.target),
    )
    for (const node of nodes) {
      if (
        node.kind === 'program' &&
        !activeProgramIds.has(node.id) &&
        !intervalOverlaps(node.attrs.start, node.attrs.end, periodFrom, periodTo)
      ) {
        hiddenNodes.add(node.id)
      }
    }
  }

  const edgeHidden = (edge: GraphEdge) =>
    hiddenNodes.has(edge.source) ||
    hiddenNodes.has(edge.target) ||
    rolesAllOff(edge) ||
    (periodActive && !matchesPeriod(edge))

  if (serverPeriod) {
    // 2') 참여 선이 하나도 안 남은 프로젝트, 남은 프로젝트가 없는 사업은 숨김 (흐리게 두지 않음)
    const liveProjects = new Set(
      edges
        .filter((edge) => edge.type === 'PARTICIPATED_IN' && !edgeHidden(edge))
        .map((edge) => edge.target),
    )
    for (const id of participated) if (!liveProjects.has(id)) hiddenNodes.add(id)
    const livePrograms = new Set(
      edges
        .filter((edge) => edge.type === 'IN_PROGRAM' && !hiddenNodes.has(edge.source))
        .map((edge) => edge.target),
    )
    for (const node of nodes) {
      const hadProjects = edges.some(
        (edge) => edge.type === 'IN_PROGRAM' && edge.target === node.id,
      )
      if (node.kind === 'program' && hadProjects && !livePrograms.has(node.id)) {
        hiddenNodes.add(node.id)
      }
    }
  }

  const hiddenEdges = new Set(edges.filter(edgeHidden).map((edge) => edge.id))

  const shown = nodes.map((node) => node.id).filter((id) => !hiddenNodes.has(id))
  // 남은 선으로 결과 인물에서 닿는 노드. 필터 전에도 안 닿던 노드(후속 질문 답 등)는 흐리지 않음 — 필터가 끊은 것만 흐리게
  const { neighbors, reached } = reachable(shown, edges, hiddenEdges, roots)
  const reachedBefore =
    hiddenEdges.size > 0
      ? reachable(
          nodes.map((node) => node.id),
          edges,
          new Set(),
          roots,
        ).reached
      : reached

  // 필터 때문에 선이 하나도 안 남은 노드 — 결과 인물은 흐리게 남기고 (결과 인물 목록과 인원이 맞게), 나머지는 뺌
  // 기간에 맞는 프로젝트 · 사업이 참여 기간만 어긋나 선이 끊긴 경우도 흐리게 남김 (예: 2022~2025 프로젝트에 2023년까지 참여, 2025년 필터)
  const workIds = new Set(
    nodes
      .filter((node) => node.kind === 'project' || node.kind === 'program')
      .map((node) => node.id),
  )
  const hadEdge = new Set(edges.flatMap((edge) => [edge.source, edge.target]))
  const dimmed = new Set<string>()
  for (const id of shown) {
    const isolated = hadEdge.has(id) && !neighbors.has(id)
    const keepWork = periodActive && !serverPeriod && workIds.has(id) && facetConnectedIds.has(id)
    if (isolated && !roots.has(id) && !keepWork) hiddenNodes.add(id)
    else if (isolated || (reachedBefore.has(id) && !reached.has(id))) dimmed.add(id)
  }

  return { hiddenNodes, hiddenEdges, dimmed }
}

/**
 * 지금 그래프에 남아 보이는 결과 인물 — 필터로 숨겼거나(hidden) 선이 다 끊겨 흐려진(dimmed) 사람은 없는 사람으로 봄.
 * 머리 배지 · 결과 인물 버튼 · 목록 명수의 기준. 처음 열 때부터 걸려 있는 기본 필터(예: 기간)도 같은 규칙
 */
export function shownResultPeople<T extends { id: string }>(
  people: readonly T[],
  { hiddenNodes, dimmed }: { hiddenNodes: ReadonlySet<string>; dimmed: ReadonlySet<string> },
) {
  return people.filter((person) => !hiddenNodes.has(person.id) && !dimmed.has(person.id))
}

/**
 * 그래프에서 다시 묻기의 결과 인물 범위 — 필터로 숨겼거나(hidden) 필터가 선을 다 끊어 흐려진(dimmed) 사람은
 * '이 중' 범위(visible)에서 빼고 excluded로 보냄 (scope=all 답에도 다시 나오지 않게, 명세 5절)
 */
export function splitQueryPeople(
  ids: readonly string[],
  hidden: ReadonlySet<string>,
  dimmed: ReadonlySet<string>,
) {
  const filteredOut = (id: string) => hidden.has(id) || dimmed.has(id)
  return {
    visible: ids.filter((id) => !filteredOut(id)),
    excluded: ids.filter(filteredOut),
  }
}

/** 숨기지 않은 선을 따라 결과 인물(roots)에서 닿는 노드, 그리고 노드마다 이웃 */
function reachable(nodeIds: string[], edges: GraphEdge[], skip: Set<string>, roots: Set<string>) {
  const neighbors = new Map<string, string[]>()
  const link = (from: string, to: string) => {
    const list = neighbors.get(from)
    if (list) list.push(to)
    else neighbors.set(from, [to])
  }
  for (const edge of edges) {
    if (skip.has(edge.id)) continue
    link(edge.source, edge.target)
    link(edge.target, edge.source)
  }
  const reached = new Set(nodeIds.filter((id) => roots.has(id)))
  const stack = [...reached]
  while (stack.length > 0) {
    for (const next of neighbors.get(stack.pop()!) ?? []) {
      if (reached.has(next)) continue
      reached.add(next)
      stack.push(next)
    }
  }
  return { neighbors, reached }
}
