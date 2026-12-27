// 만 나이 (민법 제158조, 2023.6.28. 시행 '만 나이 통일법')
function parts(d) { const [y, m, dd] = d.split("-").map(Number); return { y, m, d: dd }; }

export function koreanAges(birth, today) {
  const b = parts(birth), t = parts(today);
  let man = t.y - b.y;
  if (t.m < b.m || (t.m === b.m && t.d < b.d)) man -= 1;
  const yearAge = t.y - b.y; // 연 나이 (병역법·청소년보호법 등)
  const countingAge = t.y - b.y + 1; // 세는 나이 (옛 한국식)
  // 다음 생일까지
  let ny = t.y;
  if (t.m > b.m || (t.m === b.m && t.d >= b.d)) ny += 1;
  // 2월 29일생은 평년에 3월 1일로 본다 (민법 기간 계산 관행)
  const isLeap = (y) => (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
  let bm = b.m, bd = b.d;
  if (bm === 2 && bd === 29 && !isLeap(ny)) { bm = 3; bd = 1; }
  const next = Date.UTC(ny, bm - 1, bd);
  const now = Date.UTC(t.y, t.m - 1, t.d);
  const daysToBirthday = Math.round((next - now) / 86400000);
  const daysLived = Math.round((now - Date.UTC(b.y, b.m - 1, b.d)) / 86400000);
  return { man: Math.max(man, 0), yearAge, countingAge, daysToBirthday, daysLived };
}
