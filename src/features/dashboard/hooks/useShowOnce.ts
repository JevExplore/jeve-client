import { useCallback, useState } from 'react'

function readSeen(key: string) {
  try {
    return sessionStorage.getItem(key) === '1'
  } catch {
    return false
  }
}

function writeSeen(key: string) {
  try {
    sessionStorage.setItem(key, '1')
  } catch {
    // 저장소를 못 쓰는 환경이면 다음에 한 번 더 보여도 괜찮음
  }
}

/** 브라우저 탭을 연 동안 한 번만 보여줄 것 (예: 관리자 첫 인사). [보여줄지, 다 봤음 표시] */
export function useShowOnce(key: string) {
  const [show, setShow] = useState(() => !readSeen(key))

  const markSeen = useCallback(() => {
    writeSeen(key)
    setShow(false)
  }, [key])

  return [show, markSeen] as const
}
