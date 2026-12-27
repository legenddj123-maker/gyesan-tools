// 연차 유급휴가 발생일수와 연차수당 (근로기준법 제60조, 입사일 기준)
import { RATES } from "./rates.js";

function parse(d) {
  const [y, m, dd] = d.split("-").map(Number);
  return { y, m, d: dd };
}
// 입사일로부터 n개월 뒤 같은 날(없으면 그달 말일 다음 날이 아니라 말일)을 Date.UTC 값으로
function addMonths(start, n) {
  const s = parse(start);
  const y = s.y, m = s.m - 1 + n;
  const last = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
  return Date.UTC(y, m, Math.min(s.d, last));
}
const utc = (d) => { const p = parse(d); return Date.UTC(p.y, p.m - 1, p.d); };

/** n년 차를 다 채웠을 때 생기는 연차 (n >= 1) */
export function daysForYear(n) {
  const r = RATES.annualLeave;
  return Math.min(r.base + Math.floor((n - 1) / 2), r.max);
}

/**
 * @param {object} o startDate(입사일), asOf(기준일. 그날까지 근무 중이면 그날까지 생긴 연차),
 *   leaving(asOf가 퇴사일이면 true: asOf 전날이 마지막 근무일), monthlyWage(월 통상임금), weeklyHours(주 소정근로시간, 기본 40),
 *   unusedDays(남은 연차 일수, 연차수당 계산용. 생략하면 0)
 */
export function annualLeave({ startDate, asOf, leaving = false, monthlyWage = 0, weeklyHours = 40, unusedDays = 0 }) {
  const r = RATES.annualLeave;
  const end = utc(asOf);
  // 근무가 이어지는 마지막 날 (퇴사면 퇴사일 전날까지 근무, 연차는 '다음 날 근로관계'가 있어야 생긴다)
  const firstYear = [];
  for (let n = 1; n <= r.firstYearMax; n++) {
    const accrue = addMonths(startDate, n); // 1개월 개근 후 다음 날 1일
    if (leaving ? accrue < end : accrue <= end) firstYear.push(n);
    else break;
  }
  const years = [];
  for (let n = 1; n < 100; n++) {
    const accrue = addMonths(startDate, 12 * n); // n년 근무를 마친 다음 날
    if (leaving ? accrue < end : accrue <= end) years.push({ year: n, days: daysForYear(n) });
    else break;
  }
  const serviceDays = Math.round((end - utc(startDate)) / 86400000);
  const firstYearDays = firstYear.length;
  const total = firstYearDays + years.reduce((a, y) => a + y.days, 0);
  const current = years.length ? years[years.length - 1].days : firstYearDays;
  const nextYear = daysForYear(years.length + 1);
  // 통상시급 = 월 통상임금 / 월 소정근로시간(주휴 포함, 주 40시간이면 209시간). 1일분 = 통상시급 x 1일 소정근로시간
  const wh = Math.min(Math.max(weeklyHours, 0), 40);
  const monthlyHours = wh >= 40 ? r.monthlyHours : Math.round((wh + wh / 5) * 365 / 7 / 12);
  const hourly = monthlyWage > 0 && monthlyHours > 0 ? monthlyWage / monthlyHours : 0;
  const daily = Math.round(hourly * (wh / 5));
  const allowance = daily * Math.max(unusedDays, 0);
  // 주 15시간 미만 초단시간 근로자는 연차가 없다 (근로기준법 제18조제3항)
  const eligible = weeklyHours >= 15;
  if (!eligible) return { eligible, serviceDays, firstYearDays: 0, years: [], total: 0, current: 0, nextYear: 0, monthlyHours, hourlyWage: Math.round(hourly), dailyWage: daily, allowance: 0 };
  return { eligible, serviceDays, firstYearDays, years, total, current, nextYear, monthlyHours, hourlyWage: Math.round(hourly), dailyWage: daily, allowance };
}
