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

// ---- 2026-12-20 추가: 4대보험, 연차, 육아휴직, 연말정산 ----
import { socialInsurance } from "../site/assets/js/calc/insurance.js";
import { annualLeave, daysForYear } from "../site/assets/js/calc/leave.js";
import { parentalLeavePay } from "../site/assets/js/calc/parental.js";
import { yearEndTax, cardDeduction, estimatedPremiums } from "../site/assets/js/calc/yearend.js";

test("4대보험 월 300만 원, 150명 미만, 산재 1.47%", () => {
  const r = socialInsurance({ monthlyPay: 3000000 });
  assert.equal(r.employee.pension, 150000);
  assert.equal(r.employee.health, 107850);
  assert.equal(r.employee.care, 14990);
  assert.equal(r.employee.employment, 27000);
  assert.equal(r.employer.employment, 27000 + 7500); // 실업급여 0.9% + 고용안정 0.25%
  assert.equal(r.employer.industrialAccident, 44100);
  assert.equal(r.employer.total, 150000 + 107850 + 14990 + 34500 + 44100);
  assert.equal(r.total, r.employee.total + r.employer.total);
});

test("4대보험 규모별 고용안정 요율과 정부안", () => {
  assert.equal(socialInsurance({ monthlyPay: 3000000, companySize: "over1000" }).employer.employment, 27000 + 25500);
  assert.equal(socialInsurance({ monthlyPay: 3000000, useProposedEmployment: true }).employee.employment, 30000);
  assert.equal(socialInsurance({ monthlyPay: 3000000, industrialRate: 0.007 }).employer.industrialAccident, 21000);
  assert.throws(() => socialInsurance({ monthlyPay: 1, companySize: "x" }));
});

test("연차 n년 차 일수: 15일에서 2년마다 1일, 최대 25일", () => {
  assert.equal(daysForYear(1), 15);
  assert.equal(daysForYear(2), 15);
  assert.equal(daysForYear(3), 16);
  assert.equal(daysForYear(5), 17);
  assert.equal(daysForYear(21), 25);
  assert.equal(daysForYear(30), 25);
});

test("연차: 1년 만에 퇴사하면 11일, 하루 더 근무하면 26일", () => {
  const a = annualLeave({ startDate: "2025-01-01", asOf: "2026-01-01", leaving: true });
  assert.equal(a.total, 11);
  const b = annualLeave({ startDate: "2025-01-01", asOf: "2026-01-02", leaving: true });
  assert.equal(b.total, 26);
  const c = annualLeave({ startDate: "2025-01-01", asOf: "2026-01-01" }); // 계속 근무 중
  assert.equal(c.total, 26);
  assert.equal(annualLeave({ startDate: "2026-01-31", asOf: "2026-02-28" }).firstYearDays, 1); // 말일 보정
  assert.equal(annualLeave({ startDate: "2026-01-31", asOf: "2026-02-27" }).firstYearDays, 0);
});

test("연차수당: 최저임금 월급 1일분 85,600원, 주 15시간 미만은 연차 없음", () => {
  const r = annualLeave({ startDate: "2025-01-01", asOf: "2026-06-01", monthlyWage: 2236300, unusedDays: 3 });
  assert.equal(r.monthlyHours, 209);
  assert.equal(r.dailyWage, 85600);
  assert.equal(r.allowance, 256800);
  assert.equal(annualLeave({ startDate: "2025-01-01", asOf: "2026-06-01", weeklyHours: 14 }).total, 0);
  assert.equal(annualLeave({ startDate: "2025-01-01", asOf: "2026-06-01", weeklyHours: 20, monthlyWage: 1000000 }).monthlyHours, 104);
});

test("육아휴직 급여: 월 300만 원 12개월 = 250x3 + 200x3 + 160x6", () => {
  const r = parentalLeavePay({ monthlyWage: 3000000, months: 12 });
  assert.deepEqual(r.months.map((m) => m.pay), [2500000, 2500000, 2500000, 2000000, 2000000, 2000000, 1600000, 1600000, 1600000, 1600000, 1600000, 1600000]);
  assert.equal(r.total, 23100000);
});

test("육아휴직 급여: 하한 70만 원, 7개월부터 80%", () => {
  const low = parentalLeavePay({ monthlyWage: 600000, months: 7 });
  assert.ok(low.months.every((m) => m.pay === 700000));
  assert.equal(parentalLeavePay({ monthlyWage: 1500000, months: 7 }).months[6].pay, 1200000);
});

test("6+6 부모육아휴직제와 한부모 특례", () => {
  const r = parentalLeavePay({ monthlyWage: 5000000, months: 6, type: "sixPlusSix" });
  assert.deepEqual(r.months.map((m) => m.pay), [2500000, 2500000, 3000000, 3500000, 4000000, 4500000]);
  const s = parentalLeavePay({ monthlyWage: 5000000, months: 4, type: "singleParent" });
  assert.deepEqual(s.months.map((m) => m.pay), [3000000, 3000000, 3000000, 2000000]);
  assert.equal(parentalLeavePay({ monthlyWage: 3000000, months: 30 }).months.length, 18);
});

test("신용카드 소득공제: 25% 문턱은 신용카드부터, 한도와 추가한도", () => {
  const c = cardDeduction(45000000, { credit: 15000000, debit: 5000000, marketTransit: 1000000 });
  assert.equal(c.deduction, 562500 + 1500000 + 400000);
  const big = cardDeduction(40000000, { debit: 30000000, marketTransit: 5000000 });
  // 체크 (3,000만-1,000만)x30% = 600만 + 시장 500만x40% = 200만 → 기본 300만 + 추가 min(500만, 200만, 300만)
  assert.equal(big.deduction, 3000000 + 2000000);
  assert.equal(cardDeduction(40000000, { debit: 30000000, children: 3 }).limit, 4000000); // 자녀 2명까지 50만씩
  assert.equal(cardDeduction(80000000, { credit: 1e8 }).limit, 2500000);
});

test("연말정산 총급여 4,500만 원 손계산 대조", () => {
  const r = yearEndTax({ gross: 45000000, prepaidTax: 1500000, credit: 15000000, debit: 5000000, marketTransit: 1000000, pensionSavings: 3000000 });
  assert.equal(r.earnedIncome, 33000000);
  assert.equal(r.taxBase, 33000000 - 1500000 - r.premiums.pension - r.premiums.health - r.premiums.employment - 2462500);
  assert.equal(r.earnedCredit, 660000);
  assert.equal(r.pensionCredit, 450000);
  assert.equal(r.determined, Math.floor((r.calculated - 660000 - 450000) / 10) * 10);
  assert.equal(r.refund, 1650000 - r.totalDetermined);
});

test("연말정산: 자녀·월세·혼인 공제, 표준세액공제 선택", () => {
  const base = { gross: 50000000, prepaidTax: 2000000 };
  const a = yearEndTax(base);
  const k = yearEndTax({ ...base, childrenForCredit: 3 });
  assert.equal(k.childCredit, 950000);
  assert.ok(yearEndTax({ ...base, rent: 6000000 }).rentCredit === 1020000);
  assert.equal(yearEndTax({ gross: 90000000, rent: 6000000 }).rentCredit, 0); // 총급여 8천 초과
  assert.equal(yearEndTax({ ...base, married: true }).determined, Math.max(a.determined - 500000, 0));
  assert.equal(a.prepaidTax === 2000000 && a.refund, 2200000 - a.totalDetermined);
  assert.equal(yearEndTax({ gross: 45000000 }).refund, undefined); // 기납부세액 없으면 환급액 대신 결정세액만
  const p = estimatedPremiums(36000000);
  assert.equal(p.employment, 27000 * 12);
});

test("신용카드 공제 총급여 7천만 원 경계와 초과 구간 추가한도", () => {
  assert.equal(cardDeduction(70000000, { credit: 1e9 }).limit, 3000000); // 7천 이하
  assert.equal(cardDeduction(70000001, { credit: 1e9 }).limit, 2500000);
  assert.equal(cardDeduction(70000000, { credit: 1e9, children: 1 }).limit, 3500000);
  assert.equal(cardDeduction(80000000, { credit: 1e9, children: 1 }).limit, 2750000);
  assert.equal(cardDeduction(80000000, { credit: 1e9, children: 2 }).limit, 3000000);
  // 8천만: 문턱 2,000만은 신용카드로 채우고, 체크 4,000만x30% = 1,200만 → 기본 250만, 시장 1,000만x40% = 400만 → 추가한도 200만
  assert.equal(cardDeduction(80000000, { credit: 20000000, debit: 40000000, marketTransit: 10000000 }).deduction, 2500000 + 2000000);
  // 추가한도는 전통시장·대중교통 공제액을 넘지 못한다
  assert.equal(cardDeduction(40000000, { debit: 40000000, marketTransit: 1000000 }).deduction, 3000000 + 400000);
});

import { freelancerRefund, expenseRate } from "../site/assets/js/calc/freelancer.js";
import { donationCreditOf } from "../site/assets/js/calc/yearend.js";

test("프리랜서 3.3%: 수입 3,000만 원 940909 → 환급 455,180원 (소득세 413,800 + 지방 41,380)", () => {
  const r = freelancerRefund({ income: 30000000, code: "940909" });
  assert.equal(r.expense, 19230000);
  assert.equal(r.taxBase, 9270000);
  assert.equal(r.calculated, 556200);
  assert.equal(r.determined, 486200);
  assert.equal(r.refundIncomeTax, 413800);
  assert.equal(r.refundLocal, 41380);
  assert.equal(r.refund, 455180);
  assert.equal(r.simpleRateEligible, true);
});

test("프리랜서 3.3%: 4천만 원 초과분 초과율, 부양가족·국민연금 공제, 대상 경고", () => {
  const r = freelancerRefund({ income: 50000000, code: "940909" });
  assert.equal(r.expense, 25640000 + 4970000); // 4천만x64.1% + 1천만x49.7%
  assert.equal(r.calculated, 1423500);
  assert.equal(r.refund, 161150);
  const d = freelancerRefund({ income: 30000000, code: "940909", dependents: 2, pensionPaid: 1200000 });
  assert.equal(d.taxBase, 9270000 - 3000000 - 1200000);
  // 세액이 7만 원보다 작으면 표준세액공제도 그만큼만
  const s = freelancerRefund({ income: 3000000, code: "940909" });
  assert.equal(s.calculated, 0);
  assert.equal(s.standardCredit, 0);
  assert.equal(s.refund, 90000 + 9000);
  const t = freelancerRefund({ income: 5000000, code: "940909" }); // 과세표준 295,000원 x 6% = 17,700원 < 7만 원
  assert.equal(t.standardCredit, 17700);
  assert.equal(t.determined, 0);
  assert.deepEqual(freelancerRefund({ income: 80000000, code: "940909" }).warnings, ["currentOver"]);
  assert.deepEqual(freelancerRefund({ income: 30000000, code: "940909", prevYearIncome: 36000000 }).warnings, ["prevOver"]);
  assert.equal(expenseRate("940906").rate, 0.776);
  assert.throws(() => expenseRate("999999"));
});

test("프리랜서 초과율은 1 - (1 - 일반율) x 1.4 와 맞다(국세청 고시 표 대조)", async () => {
  const { RATES } = await import("../site/assets/js/calc/rates.js");
  for (const [code, , rate, excess] of RATES.freelancer.codes) {
    assert.ok(Math.abs(1 - (1 - rate) * 1.4 - excess) < 0.0011, code);
  }
});

test("연말정산 교육비·기부금 세액공제", () => {
  assert.equal(donationCreditOf(10000000), 1500000);
  assert.equal(donationCreditOf(20000000), 1500000 + 3000000);
  assert.equal(donationCreditOf(40000000), 1500000 + 6000000 + 4000000);
  const base = yearEndTax({ gross: 60000000, prepaidTax: 3000000, credit: 20000000, insurance: 1000000 });
  const more = yearEndTax({ gross: 60000000, prepaidTax: 3000000, credit: 20000000, insurance: 1000000, education: 5000000, donation: 1000000 });
  assert.equal(more.educationCredit, 750000);
  assert.equal(more.donationCredit, 150000);
  assert.equal(base.determined - more.determined, 900000);
  // 기부금은 근로소득금액의 30%까지
  const cap = yearEndTax({ gross: 30000000, donation: 100000000 });
  assert.equal(cap.donationBase, Math.floor(cap.earnedIncome * 0.3));
});

import { freelancerWithholding, grossForNet, taxOf } from "../site/assets/js/calc/withholding.js";

test("원천징수: 지급일 경계(12/31 3.3%, 1/1 2.2%)와 직종 예외", () => {
  const f = (payDate, job) => freelancerWithholding({ amount: 3000000, payDate, job });
  assert.equal(f("2026-12-31").tax, 99000);
  assert.equal(f("2027-01-01").tax, 66000);
  assert.equal(f("2027-01-01").net, 2934000);
  assert.equal(f("2027-01-01").extraPerPayment, 33000);
  for (const job of ["940906", "940907", "940908", "medical"]) {
    assert.equal(f("2027-01-01", job).tax, 99000, job);
    assert.equal(f("2027-01-01", job).year, undefined);
  }
  assert.equal(f("2027-01-01", "foreignAthlete").tax, 660000);
  assert.equal(f("2027-01-01", "940918").tax, 66000); // 배달 라이더
  assert.throws(() => f("2027-01-01", "999999"));
  assert.throws(() => f("", "940909"));
});

test("원천징수 역산: 실수령액이 정확히 맞고 더 작은 세전 금액은 없다", () => {
  for (const rate of [0.02, 0.03, 0.2]) {
    for (const net of [0, 1, 9999, 45454, 1000000, 2934000, 3000000, 123456789]) {
      const g = grossForNet(net, rate);
      assert.equal(taxOf(g, rate).net, net, `${net} ${rate}`);
      for (let x = Math.max(g - 100, 0); x < g; x++) assert.ok(taxOf(x, rate).net < net, `${net} ${rate} ${x}`);
    }
  }
  assert.equal(freelancerWithholding({ amount: 3000000, direction: "net", payDate: "2027-01-10" }).gross, 3067470);
});

test("원천징수 1년 비교: 더 받은 만큼 5월 환급이 준다", () => {
  const { year } = freelancerWithholding({ amount: 3000000, payDate: "2027-01-10", timesPerYear: 12 });
  // 수입 3,600만 x (1 - 64.1%) - 150만 = 과세표준 11,424,000 → 685,440 - 7만 = 615,440, 지방세 61,544
  assert.equal(year.yearTax, 676984);
  assert.equal(year.extraCash, 396000);
  assert.equal(year.mayBefore, 1188000 - 676984);
  assert.equal(year.mayBefore - year.mayAfter, 396000);
});

test("프리랜서 환급: 2027년 입금분은 2%만 미리 낸 것으로, 3% 유지 직종은 그대로", () => {
  const base = freelancerRefund({ income: 30000000, code: "940909" });
  const late = freelancerRefund({ income: 30000000, code: "940909", paidAfterChange: 3000000 });
  assert.equal(base.refund - late.refund, 33000);
  assert.equal(late.prepaidTax, 870000);
  assert.equal(freelancerRefund({ income: 30000000, code: "940906", paidAfterChange: 3000000 }).prepaidTax, 900000);
  assert.equal(freelancerRefund({ income: 1000000, paidAfterChange: 9000000 }).prepaidTax, 20000); // 수입보다 크면 수입까지만
});

test("원천징수 1년 비교: 본문 예시(월 200만)와 단순경비율 주의", () => {
  const y = freelancerWithholding({ amount: 2000000, payDate: "2027-01-10" }).year;
  assert.deepEqual([y.extraCash, y.mayBefore, y.mayAfter], [264000, 399344, 135344]);
  assert.equal(y.prevYearCaution, false);
  const big = freelancerWithholding({ amount: 3000000, payDate: "2027-01-10" }).year;
  assert.equal(big.prevYearCaution, true);
  assert.equal(big.simpleRateEligible, true);
  assert.equal(freelancerWithholding({ amount: 7000000, payDate: "2027-01-10" }).year.simpleRateEligible, false);
});
