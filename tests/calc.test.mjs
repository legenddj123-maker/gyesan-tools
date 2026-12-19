import test from "node:test";
import assert from "node:assert/strict";
import { netSalary, earnedIncomeDeduction, progressiveTax, monthlyIncomeTax } from "../site/assets/js/calc/salary.js";
import { partTimePay, weeklyHolidayHours, minimumMonthly } from "../site/assets/js/calc/parttime.js";
import { severancePay, daysBetween } from "../site/assets/js/calc/severance.js";
import { unemploymentBenefit, benefitDays } from "../site/assets/js/calc/unemployment.js";
import { koreanAges } from "../site/assets/js/calc/age.js";
import { checkDependent } from "../site/assets/js/calc/dependent.js";

test("근로소득공제 구간", () => {
  assert.equal(earnedIncomeDeduction(5000000), 3500000);
  assert.equal(earnedIncomeDeduction(15000000), 7500000);
  assert.equal(earnedIncomeDeduction(45000000), 12000000);
  assert.equal(earnedIncomeDeduction(1e9), 20000000);
});

test("기본세율 누진", () => {
  assert.equal(progressiveTax(14000000), 840000);
  assert.equal(progressiveTax(50000000), 840000 + 5400000);
});

test("연봉 3,600만 원 4대보험 (2027 요율)", () => {
  const r = netSalary({ annualSalary: 36000000, nonTaxableMonthly: 200000 });
  assert.equal(r.taxable, 2800000);
  assert.equal(r.pension, 140000); // 280만 x 5%
  assert.equal(r.health, 100660); // 280만 x 3.595%
  assert.equal(r.care, 13990); // 100,660 x 13.9%
  assert.equal(r.employment, 25200);
  assert.equal(r.net, r.monthlyGross - r.deductions);
});

test("고용보험 정부안 1.0%", () => {
  const r = netSalary({ annualSalary: 36000000, useProposedEmployment: true });
  assert.equal(r.employment, 28000);
});

test("국민연금 상한 적용", () => {
  const r = netSalary({ annualSalary: 120000000, nonTaxableMonthly: 0 });
  assert.equal(r.pension, 329500); // 659만 x 5%
});

test("자녀 공제와 부양가족이 많으면 세금이 줄어든다", () => {
  assert.ok(monthlyIncomeTax(4000000, 3, 1) < monthlyIncomeTax(4000000, 1, 0));
  assert.ok(monthlyIncomeTax(12000000, 1) > monthlyIncomeTax(10000000, 1));
});

test("주휴수당", () => {
  assert.equal(weeklyHolidayHours(14), 0);
  assert.equal(weeklyHolidayHours(20), 4);
  assert.equal(weeklyHolidayHours(40), 8);
  assert.equal(weeklyHolidayHours(52), 8);
  const r = partTimePay({ hourly: 10700, weeklyHours: 40 });
  assert.equal(r.weeklyHoliday, 85600);
  assert.equal(minimumMonthly(), 2236300); // 10,700 x 209
});

test("퇴직금: 1년 미만은 없음, 1년 이상 계산", () => {
  assert.equal(daysBetween("2024-01-01", "2025-01-01"), 366);
  const none = severancePay({ startDate: "2026-01-01", endDate: "2026-12-01", last3MonthsWages: 9000000 });
  assert.equal(none.eligible, false);
  const r = severancePay({ startDate: "2024-01-01", endDate: "2027-01-01", last3MonthsWages: 9200000 });
  // 3개월 = 2026-10-01 ~ 2026-12-31, 92일 -> 1일 평균 100,000원
  assert.equal(r.periodDays, 92);
  assert.equal(r.dailyAvg, 100000);
  assert.equal(r.pay, Math.round(100000 * 30 * (1096 / 365)));
});

test("실업급여 2027", () => {
  assert.equal(benefitDays(0.5, false), 120);
  assert.equal(benefitDays(4, false), 180);
  assert.equal(benefitDays(12, true), 270);
  const low = unemploymentBenefit({ avgDailyWage: 80000, insuredYears: 2 });
  assert.equal(low.daily, 68480); // 하한 10,700 x 0.8 x 8
  assert.equal(low.applied, "하한액");
  const high = unemploymentBenefit({ avgDailyWage: 300000, insuredYears: 2 });
  assert.equal(high.daily, 68480); // 하한이 상한(68,100)보다 높아 하한이 적용
});

test("만 나이", () => {
  const a = koreanAges("2000-12-20", "2026-12-19");
  assert.equal(a.man, 25);
  assert.equal(a.yearAge, 26);
  assert.equal(a.countingAge, 27);
  assert.equal(a.daysToBirthday, 1);
  assert.equal(koreanAges("2000-12-19", "2026-12-19").man, 26);
});

test("피부양자 판정", () => {
  const ok = checkDependent({ relation: "parent", income: { pension: 15000000, financial: 5000000 }, propertyTaxBase: 300000000 });
  assert.equal(ok.eligible, true);
  assert.equal(ok.totalIncome, 15000000);
  const fin = checkDependent({ relation: "parent", income: { pension: 15000000, financial: 11000000 }, propertyTaxBase: 0 });
  assert.equal(fin.eligible, false);
  const mid = checkDependent({ relation: "parent", income: { pension: 12000000 }, propertyTaxBase: 600000000 });
  assert.equal(mid.eligible, false);
  const sib = checkDependent({ relation: "sibling", income: {}, propertyTaxBase: 0 });
  assert.equal(sib.eligible, false);
  const biz = checkDependent({ relation: "child", income: { business: 3000000 }, propertyTaxBase: 0 });
  assert.equal(biz.eligible, true);
});

test("퇴직금: 월말 퇴사일의 3개월 기간", () => {
  // 퇴사일 5/31 -> 2/31이 없으므로 2/28부터: 2/28~5/30 = 92일
  const r = severancePay({ startDate: "2025-01-01", endDate: "2027-05-31", last3MonthsWages: 9200000 });
  assert.equal(r.periodDays, 92);
});

test("실업급여: 4시간 근로자 하한은 비례, 상한은 68,100원", () => {
  const low = unemploymentBenefit({ avgDailyWage: 40000, dailyHours: 4, insuredYears: 2 });
  assert.equal(low.daily, 34240);
  const high = unemploymentBenefit({ avgDailyWage: 300000, dailyHours: 4, insuredYears: 2 });
  assert.equal(high.daily, 68100);
});

test("연봉 0원이면 공제도 0", () => {
  assert.equal(netSalary({ annualSalary: 0 }).deductions, 0);
});

test("실업급여: 4시간 미만은 4시간으로 하한 계산", () => {
  assert.equal(unemploymentBenefit({ avgDailyWage: 10000, dailyHours: 2, insuredYears: 2 }).daily, 34240);
});

test("퇴직금: 윤년 1년 판정", () => {
  assert.equal(severancePay({ startDate: "2024-01-01", endDate: "2024-12-31", last3MonthsWages: 9000000 }).eligible, false);
  assert.equal(severancePay({ startDate: "2024-01-01", endDate: "2025-01-01", last3MonthsWages: 9000000 }).eligible, true);
});
