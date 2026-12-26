import { Kbd } from '@/common/components'

/** 후보를 고르는 숫자 키 표시. 한 자리 숫자 키가 없는 10번째부터는 안 보임 */
export default function NumberKey({ number }: { number: number }) {
  return number > 9 ? null : <Kbd>{number}</Kbd>
}
