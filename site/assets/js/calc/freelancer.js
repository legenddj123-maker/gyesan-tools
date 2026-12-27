// 프리랜서 3.3% 종합소득세 환급 예상 (인적용역 사업소득만 있는 사람, 단순경비율 추계신고)
import { RATES } from "./rates.js";
import { progressiveTax } from "./salary.js";

const F = () => RATES.freelancer;

export function expenseRate(code) {
  const row = F().codes.find((c) => c[0] === code);
  if (!row) throw new Error(`알 수 없는 업종코드: ${code}`);
  return { code: row[0], name: row[1], rate: row[2], excessRate: row[3] };
}

/**
 * @param {object} o income(1년 수입금액, 3.3% 떼기 전), code(업종코드), dependents(본인 외 기본공제 인원),
 *   paidAfterChange(수입 중 2027.1.1. 이후 지급분. 소득세를 2%만 떼므로 이미 낸 세금이 적다, 3% 유지 직종은 무시),
 *   pensionPaid(직접 낸 국민연금 보험료 1년 합계), prevYearIncome(직전 연도 수입금액, 선택), prepaidTax(이미 낸 소득세, 선택. 없으면 지급일별 세율로 추정)
 */
export function freelancerRefund(o) {
  const f = F();
  const income = Math.max(Math.floor(o.income || 0), 0);
  const r = expenseRate(o.code || "940909");
  // 수입 4천만 원까지는 일반율, 넘는 부분은 초과율
  const expense = Math.floor(Math.min(income, f.excessFrom) * r.rate + Math.max(income - f.excessFrom, 0) * r.excessRate + 1e-6); // 부동소수 오차 보정
  const businessIncome = income - expense;
  const persons = 1 + Math.max(Math.floor(o.dependents || 0), 0);
  const personal = persons * f.basicPerPerson;
  const pension = Math.max(Math.floor(o.pensionPaid || 0), 0);
  const taxBase = Math.max(businessIncome - personal - pension, 0);
  const calculated = Math.floor(progressiveTax(taxBase));
  const standardCredit = Math.min(f.standardCredit, calculated);
  const determined = calculated - standardCredit;
  const determinedLocal = Math.floor(determined * f.localRatio);

  // 2026년에 한 일이라도 2027년에 입금되면 2%만 떼고 준다(소득세법 부칙 제16조). 보험설계사 등은 계속 3%
  const w = RATES.withholding;
  const late = w.keptCodes.includes(r.code) ? 0 : Math.min(Math.max(Math.floor(o.paidAfterChange || 0), 0), income);
  const hasPrepaid = o.prepaidTax !== undefined && o.prepaidTax !== null && o.prepaidTax !== "";
  const prepaidTax = hasPrepaid ? Math.max(Math.floor(o.prepaidTax), 0) : Math.floor((income - late) * w.before + late * w.after + 1e-6);
  const prepaidLocal = Math.floor(prepaidTax * f.localRatio);
  const refundIncomeTax = prepaidTax - determined;
  const refundLocal = prepaidLocal - determinedLocal;

  const prev = o.prevYearIncome;
  const warnings = [];
  if (income >= f.simpleRateLimit.currentYear) warnings.push("currentOver"); // 복식부기의무자, 단순경비율 불가
  if (prev !== undefined && prev !== null && prev !== "" && prev >= f.simpleRateLimit.prevYear) warnings.push("prevOver"); // 기준경비율 대상

  return {
    income, code: r.code, industry: r.name, rate: r.rate, excessRate: r.excessRate, expense, businessIncome,
    personal, pension, taxBase, calculated, standardCredit, determined, determinedLocal,
    prepaidTax, prepaidLocal, prepaidEstimated: !hasPrepaid, paidAfterChange: late,
    refundIncomeTax, refundLocal, refund: refundIncomeTax + refundLocal, // 양수면 환급, 음수면 추가 납부
    simpleRateEligible: warnings.length === 0, warnings,
  };
}
