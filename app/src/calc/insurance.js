// 4대보험료 근로자·사업주 부담 (2027년 요율)
// 국민연금·건강·장기요양은 근로자와 사업주가 같은 금액, 고용보험은 사업주가 고용안정·직업능력개발분을 더 내고, 산재보험은 사업주만 낸다.
import { RATES } from "./rates.js";
import { pensionMonthly } from "./salary.js";

const floor10 = (n) => Math.floor((n + 1e-6) / 10) * 10;
export const COMPANY_SIZES = {
  under150: "150명 미만",
  priority150: "150명 이상 우선지원대상기업",
  from150to999: "150명 이상 1,000명 미만",
  over1000: "1,000명 이상·국가·지자체",
};

/**
 * @param {object} o monthlyPay(월 보수, 비과세 제외), companySize(COMPANY_SIZES 키),
 *   industrialRate(산재보험료율, 소수. 기본 전체 평균), useProposedEmployment(실업급여 정부안 1.0%)
 */
export function socialInsurance({ monthlyPay, companySize = "under150", industrialRate, useProposedEmployment = false }) {
  const e = RATES.employerInsurance;
  if (!(companySize in e.employmentStability)) throw new Error("unknown companySize");
  const ia = industrialRate === undefined ? e.industrialAccidentAverage : industrialRate;
  const pay = Math.max(Number(monthlyPay) || 0, 0);
  const pension = pensionMonthly(pay);
  const health = floor10(pay * RATES.health.employeeRate);
  const care = floor10(health * RATES.longTermCare.ratioOfHealth);
  const uRate = useProposedEmployment ? RATES.employment.proposedRate : RATES.employment.employeeRate;
  const unemployment = floor10(pay * uRate);
  const stability = floor10(pay * e.employmentStability[companySize]);
  const accident = floor10(pay * ia);
  const employee = { pension, health, care, employment: unemployment, total: pension + health + care + unemployment };
  const employer = { pension, health, care, employment: unemployment + stability, industrialAccident: accident };
  employer.total = employer.pension + employer.health + employer.care + employer.employment + employer.industrialAccident;
  return {
    monthlyPay: pay,
    employee,
    employer,
    total: employee.total + employer.total,
    employerCostTotal: pay + employer.total,
    rates: { employmentStability: e.employmentStability[companySize], industrialAccident: ia, unemployment: uRate },
  };
}
