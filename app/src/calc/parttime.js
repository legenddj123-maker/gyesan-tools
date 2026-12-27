import { RATES } from "./rates.js";

// 주휴수당: 1주 소정근로시간 15시간 이상이고 소정근로일을 개근하면 발생 (근로기준법 제55조, 시행령 제30조)
// 주휴시간 = min(주 소정근로시간, 40) / 40 x 8
export function weeklyHolidayHours(weeklyHours) {
  if (weeklyHours < 15) return 0;
  return (Math.min(weeklyHours, 40) / 40) * 8;
}

/**
 * 알바 급여
 * @param {object} o hourly(시급), weeklyHours(주 소정근로시간), weeksPerMonth(기본 365/7/12 = 4.345)
 */
export function partTimePay({ hourly, weeklyHours, weeksPerMonth = 365 / 7 / 12 }) {
  const holidayHours = weeklyHolidayHours(weeklyHours);
  const weeklyBase = hourly * weeklyHours;
  const weeklyHoliday = hourly * holidayHours;
  const weekly = weeklyBase + weeklyHoliday;
  const monthlyHours = (weeklyHours + holidayHours) * weeksPerMonth;
  const monthly = hourly * monthlyHours;
  return {
    holidayHours,
    weeklyBase: Math.round(weeklyBase),
    weeklyHoliday: Math.round(weeklyHoliday),
    weekly: Math.round(weekly),
    monthlyHours: Math.round(monthlyHours * 10) / 10,
    monthly: Math.round(monthly),
    belowMinimum: hourly < RATES.minimumWage.hourly,
    minimumHourly: RATES.minimumWage.hourly,
  };
}

// 2027년 최저임금 월 환산액 (주 40시간, 주휴 포함 209시간)
export function minimumMonthly() {
  return RATES.minimumWage.hourly * 209;
}
