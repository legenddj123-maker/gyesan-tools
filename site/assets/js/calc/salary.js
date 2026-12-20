import { RATES } from "./rates.js";

const floor10 = (n) => Math.floor((n + 1e-6) / 10) * 10; // 부동소수 오차 보정

// 근로소득공제 (소득세법 제47조)
export function earnedIncomeDeduction(gross) {
  let d;
  if (gross <= 5000000) d = gross * 0.7;
  else if (gross <= 15000000) d = 3500000 + (gross - 5000000) * 0.4;
  else if (gross <= 45000000) d = 7500000 + (gross - 15000000) * 0.15;
  else if (gross <= 100000000) d = 12000000 + (gross - 45000000) * 0.05;
  else d = 14750000 + (gross - 100000000) * 0.02;
  return Math.min(d, 20000000);
}

// 간이세액표 산출 방법의 특별소득공제 등 (시행령 별표2 비고)
export function specialDeduction(gross, family) {
  const base = family >= 3 ? 5000000 : family === 2 ? 3600000 : 3100000;
  let d;
  if (gross <= 30000000) d = base + gross * (family >= 3 ? 0.07 : 0.04);
  else if (gross <= 45000000)
    d = base + gross * (family >= 3 ? 0.07 : 0.04) - (gross - 30000000) * 0.05;
  else if (gross <= 70000000) d = base + gross * (family >= 3 ? 0.05 : family === 2 ? 0.02 : 0.015);
  else if (gross <= 120000000) d = base + gross * (family >= 3 ? 0.03 : family === 2 ? 0.01 : 0.005);
  else d = 0;
  if (family >= 3 && gross > 40000000 && gross <= 120000000) d += (gross - 40000000) * 0.04;
  return Math.max(d, 0);
}

export function progressiveTax(base) {
  let tax = 0, prev = 0;
  for (const [limit, rate] of RATES.incomeTax.brackets) {
    if (base <= prev) break;
    tax += (Math.min(base, limit) - prev) * rate;
    prev = limit;
  }
  return tax;
}

// 근로소득세액공제 (소득세법 제59조)
export function earnedIncomeTaxCredit(calculated, gross) {
  const credit = calculated <= 1300000 ? calculated * 0.55 : 715000 + (calculated - 1300000) * 0.3;
  let cap;
  if (gross <= 33000000) cap = 740000;
  else if (gross <= 70000000) cap = Math.max(660000, 740000 - (gross - 33000000) * 0.008);
  else if (gross <= 120000000) cap = Math.max(500000, 660000 - (gross - 70000000) * 0.5);
  else cap = Math.max(200000, 500000 - (gross - 120000000) * 0.5);
  return Math.min(credit, cap);
}

export function pensionMonthly(taxableMonthly) {
  const p = RATES.pension;
  if (taxableMonthly <= 0) return 0;
  // 기준소득월액은 1,000원 미만을 버린다 (국민연금법 시행령 제5조)
  const base = Math.min(Math.max(Math.floor(taxableMonthly / 1000) * 1000, p.monthlyFloor), p.monthlyCap);
  return floor10(base * p.employeeRate);
}

// 월 급여(비과세 제외) 기준 원천징수 소득세 (간이세액표 산식 재현, 1천만원 이하)
function tableTax(monthly, family) {
  const gross = monthly * 12;
  const earned = gross - earnedIncomeDeduction(gross);
  const personal = family * 1500000;
  const pension = pensionMonthly(monthly) * 12;
  const base = Math.max(earned - personal - pension - specialDeduction(gross, family), 0);
  const calc = progressiveTax(base);
  const tax = Math.max(calc - earnedIncomeTaxCredit(calc, gross), 0);
  return tax / 12;
}

export function monthlyIncomeTax(monthly, family = 1, children = 0) {
  family = Math.max(1, Math.floor(family));
  let tax;
  if (monthly <= 10000000) tax = tableTax(monthly, family);
  else {
    const t10 = tableTax(10000000, family);
    const x = monthly;
    if (x <= 14000000) tax = t10 + (x - 10000000) * 0.98 * 0.35 + 25000;
    else if (x <= 28000000) tax = t10 + 1397000 + (x - 14000000) * 0.98 * 0.38;
    else if (x <= 30000000) tax = t10 + 6610600 + (x - 28000000) * 0.98 * 0.4;
    else if (x <= 45000000) tax = t10 + 7394600 + (x - 30000000) * 0.4;
    else if (x <= 87000000) tax = t10 + 13394600 + (x - 45000000) * 0.42;
    else tax = t10 + 31034600 + (x - 87000000) * 0.45;
  }
  const c = RATES.incomeTax.childCredit;
  const childCredit = children <= 0 ? 0 : children === 1 ? c.one : c.two + (children - 2) * c.extra;
  return floor10(Math.max(tax - childCredit, 0));
}

/**
 * 연봉 실수령액
 * @param {object} o annualSalary(연봉), nonTaxableMonthly(월 비과세, 식대 등), family(본인 포함 공제대상가족 수),
 *                   children(8~20세 자녀 수), useProposedEmployment(고용보험 정부안 1.0% 적용)
 */
export function netSalary({ annualSalary, nonTaxableMonthly = 200000, family = 1, children = 0, useProposedEmployment = false }) {
  const monthlyGross = annualSalary / 12;
  const nonTax = Math.min(nonTaxableMonthly, monthlyGross);
  const taxable = monthlyGross - nonTax;
  const pension = pensionMonthly(taxable);
  const health = floor10(taxable * RATES.health.employeeRate);
  const care = floor10(health * RATES.longTermCare.ratioOfHealth);
  const empRate = useProposedEmployment ? RATES.employment.proposedRate : RATES.employment.employeeRate;
  const employment = floor10(taxable * empRate);
  const incomeTax = monthlyIncomeTax(taxable, family, children);
  const localTax = floor10(incomeTax * 0.1);
  const deductions = pension + health + care + employment + incomeTax + localTax;
  const net = Math.round(monthlyGross - deductions);
  return { monthlyGross: Math.round(monthlyGross), taxable: Math.round(taxable), pension, health, care, employment, incomeTax, localTax, deductions, net, annualNet: net * 12 };
}
