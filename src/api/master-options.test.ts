import { AxiosError } from 'axios'
import { QueryClient } from '@tanstack/react-query'
import { expect, it, vi } from 'vitest'

import type * as MastersApi from './masters'
import type { MasterList } from './masters'
import { getMasters } from './masters'
import { getQuerySession, masterQueries } from './query-keys'

vi.mock('./masters', async (original) => ({
  ...(await original<typeof MastersApi>()),
  getMasters: vi.fn(),
}))

it('선택지 조회가 권한 거부를 받으면 받아 둔 다른 마스터 캐시를 지우고 자기는 null로 남긴다', async () => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  const session = getQuerySession()
  const listKey = masterQueries.list(session, {
    type: 'tech',
    query: '',
    page: 0,
    size: 50,
  }).queryKey
  const otherOptions = masterQueries.options(session, 'tech').queryKey
  const seeded: MasterList = { entries: [], total: 0, counts: {}, page: 0, size: 50 }
  client.setQueryData(listKey, seeded)
  client.setQueryData(otherOptions, [])
  vi.mocked(getMasters).mockRejectedValue(
    new AxiosError('denied', '403', undefined, undefined, { status: 403 } as never),
  )

  const result = await client.fetchQuery(masterQueries.options(session, 'client'))

  expect(result).toBeNull()
  expect(client.getQueryData(listKey)).toBeUndefined()
  expect(client.getQueryData(otherOptions)).toBeUndefined()
  expect(client.getQueryData(masterQueries.options(session, 'client').queryKey)).toBeNull()
  client.clear()
})
