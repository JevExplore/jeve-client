const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토']

/** 2026.11.15 (일) */
export function formatDateWithWeekday(date: Date) {
  const yyyy = date.getFullYear()
  const mm = String(date.getMonth() + 1).padStart(2, '0')
  const dd = String(date.getDate()).padStart(2, '0')
  return `${yyyy}.${mm}.${dd} (${WEEKDAYS[date.getDay()]})`
}

/** 11월 14일 */
export function formatMonthDay(date: Date) {
  return `${date.getMonth() + 1}월 ${date.getDate()}일`
}

/** 10:21 (24시간) */
export function formatTime(date: Date) {
  const hh = String(date.getHours()).padStart(2, '0')
  const mm = String(date.getMinutes()).padStart(2, '0')
  return `${hh}:${mm}`
}
