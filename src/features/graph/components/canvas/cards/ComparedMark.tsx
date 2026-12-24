import { Icon } from '@/common/components'

/** 비교에 담은 사람 카드의 오른쪽 위 체크 표시 (목록 체크박스와 같은 색). 흐린 카드에서도 또렷함 */
export default function ComparedMark() {
  return (
    <span
      aria-hidden
      data-compared
      // 멀리서 볼 때 이름처럼 키움 (--name-scale은 GraphController가 넣음)
      style={{ scale: 'min(var(--name-scale, 1), 2)' }}
      className="absolute -top-1.5 -right-1.5 flex size-5 items-center justify-center rounded-full border border-on-brand bg-selected text-icon-on-brand shadow-float"
    >
      <Icon name="check" size={12} />
    </span>
  )
}
