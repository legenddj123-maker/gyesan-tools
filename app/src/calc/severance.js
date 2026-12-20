// 퇴직금 (근로자퇴직급여 보장법 제8조): 1일 평균임금 x 30일 x (재직일수 / 365)
// 평균임금 = 퇴직 전 3개월 임금총액 / 그 기간의 총 일수 (근로기준법 제2조)
// 평균임금이 통상임금보다 적으면 통상임금을 평균임금으로 한다.

const DAY = 24 * 60 * 60 * 1000;

function parse(d) {
  const [y, m, dd] = d.split("-").map(Number);
  return Date.UTC(y, m - 1, dd);
}

export function daysBetween(start, end) {
  return Math.round((parse(end) - parse(start)) / DAY);
}

/**
 * @param {object} o startDate, endDate (퇴사일 = 마지막 근무일 다음 날, YYYY-MM-DD),
 *   last3MonthsWages(퇴사 전 3개월 임금 총액), annualBonus(연간 상여금), annualLeavePay(연차수당, 연간),
 *   dailyOrdinaryWage(1일 통상임금, 선택)
 */
export function severancePay({ startDate, endDate, last3MonthsWages, annualBonus = 0, annualLeavePay = 0, dailyOrdinaryWage = 0 }) {
  const serviceDays = daysBetween(startDate, endDate);
  // 퇴사일 직전 3개월의 달력 일수
  const end = new Date(parse(endDate));
  // 3개월 전 같은 날. 그 달에 같은 날이 없으면(예: 5/31 -> 2/31) 그 달 말일로 본다 (민법 제160조제3항 역산)
  const y = end.getUTCFullYear(), m = end.getUTCMonth() - 3, d = end.getUTCDate();
  const lastDay = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
  const start3 = d > lastDay ? Date.UTC(y, m, lastDay) : Date.UTC(y, m, d);
  const periodDays = Math.round((parse(endDate) - start3) / DAY);
  const wages3 = last3MonthsWages + (annualBonus * 3) / 12 + (annualLeavePay * 3) / 12;
  let dailyAvg = wages3 / periodDays;
  const usedOrdinary = dailyOrdinaryWage > dailyAvg;
  if (usedOrdinary) dailyAvg = dailyOrdinaryWage;
  // 계속근로 1년: 입사일의 1년 뒤 같은 날 이후에 퇴사해야 한다 (윤년 반영)
  const [sy, sm, sd] = startDate.split("-").map(Number);
  const eligible = parse(endDate) >= Date.UTC(sy + 1, sm - 1, sd);
  const pay = eligible ? dailyAvg * 30 * (serviceDays / 365) : 0;
  return { serviceDays, periodDays, wages3: Math.round(wages3), dailyAvg: Math.round(dailyAvg * 100) / 100, usedOrdinary, eligible, pay: Math.round(pay) };
}
