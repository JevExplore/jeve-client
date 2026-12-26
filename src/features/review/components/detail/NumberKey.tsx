/** 후보를 고르는 숫자 키 표시. 한 자리 숫자 키가 없는 10번째부터는 안 보임 */
export default function NumberKey({ number }: { number: number }) {
  if (number > 9) return null
  return (
    <kbd
      aria-hidden
      className="flex size-4 shrink-0 items-center justify-center rounded-xs border border-subtle bg-surface font-sans text-caption text-placeholder"
    >
      {number}
    </kbd>
  )
}
