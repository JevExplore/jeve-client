/**
 * 서버가 주는 지금 하는 일("2027-03까지 투입 예정", 끝을 모르면 "투입 중")에서 끝나는 때만 ("2027-03까지").
 * '투입 예정'은 앞으로 시작할 일에도 쓰는 말이라 화면에서는 '투입 중' 배지와 같이 적음. 하는 일이 없거나 끝을 모르면 null
 */
export const workUntil = (busy: string | null | undefined) =>
  busy && busy !== '투입 중' ? busy.replace(/ 투입 예정$/, '') : null
