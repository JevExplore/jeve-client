// 마스터 8개 파일 (skeleton/master) + 별칭 사전 0.3.0의 별칭 수를 합친 목데이터 (master.json)
// 고객사 이름만 실제이고 프로젝트명 · 사업명은 가상 (master README)
// TODO: 마스터 데이터 API가 나오면 교체

import type { MasterEntry } from '@/features/master/types'

import data from './master.json'

export const MOCK_MASTER = data as MasterEntry[]
