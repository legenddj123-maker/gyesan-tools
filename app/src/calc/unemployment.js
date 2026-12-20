import { RATES } from "./rates.js";

// 소정급여일수 (고용보험법 별표1, 2020.3.31. 이후 이직자)
// 행: 피보험기간 [1년 미만, 1~3년, 3~5년, 5~10년, 10년 이상]
const DAYS_UNDER50 = [120, 150, 180, 210, 240];
const DAYS_50PLUS = [120, 180, 210, 240, 270]; // 50세 이상 및 장애인

export function benefitDays(insuredYears, age50OrDisabled) {
  const idx = insuredYears < 1 ? 0 : insuredYears < 3 ? 1 : insuredYears < 5 ? 2 : insuredYears < 10 ? 3 : 4;
  return (age50OrDisabled ? DAYS_50PLUS : DAYS_UNDER50)[idx];
}

/**
 * @param {object} o avgDailyWage(이직 전 3개월 1일 평균임금), dailyHours(1일 소정근로시간, 기본 8),
 *   insuredYears(고용보험 가입 기간, 년), age50OrDisabled(이직일 기준 50세 이상 또는 장애인)
 */
export function unemploymentBenefit({ avgDailyWage, dailyHours = 8, insuredYears, age50OrDisabled = false }) {
  const u = RATES.unemployment;
  // 1일 소정근로시간은 4시간 미만이면 4시간, 8시간 초과면 8시간으로 본다 (고용보험법 시행령 제63조)
  const floor = RATES.minimumWage.hourly * u.floorRatio * Math.min(Math.max(dailyHours, 4), 8);
  const cap = u.dailyCap;
  let daily = avgDailyWage * u.benefitRatio;
  let applied = "60%";
  if (daily > cap) { daily = cap; applied = "상한액"; }
  // 고용보험법 제46조제2항: 산정액이 최저구직급여일액보다 낮으면 최저구직급여일액을 적용 (상한 적용 후에도 동일)
  if (daily < floor) { daily = floor; applied = "하한액"; }
  daily = Math.floor(daily);
  const days = benefitDays(insuredYears, age50OrDisabled);
  return { daily, applied, floor: Math.floor(floor), cap: Math.floor(cap), days, total: daily * days, monthly30: daily * 30 };
}
