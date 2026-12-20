import { RATES } from "./rates.js";

/**
 * 건강보험 피부양자 소득·재산 요건 자가 점검 (부양요건은 별도)
 * @param {object} o relation('spouse'|'parent'|'child'|'sibling'), siblingException(30세 미만·65세 이상·장애인 등),
 *   income: { earned, pension, financial, other, business, hasBusinessRegistration, hasHousingRental },
 *   propertyTaxBase(재산세 과세표준 합계)
 */
export function checkDependent({ relation, siblingException = false, income, propertyTaxBase }) {
  const r = RATES.dependent;
  const reasons = [];
  const notes = [];
  const fin = income.financial || 0;
  const financialCounted = fin > r.financialIncomeThreshold ? fin : 0;
  if (fin > 0 && fin <= r.financialIncomeThreshold) notes.push("이자·배당 합계가 1,000만 원 이하라 소득 합계에서 뺐어요.");
  if (fin > r.financialIncomeThreshold) notes.push("이자·배당이 1,000만 원을 넘어서 초과분이 아니라 전액을 더했어요.");
  const total = (income.earned || 0) + (income.pension || 0) + (income.other || 0) + (income.business || 0) + financialCounted;

  let incomeOk = total <= r.incomeLimit;
  if (!incomeOk) reasons.push(`연간 소득 합계 ${total.toLocaleString()}원이 2,000만 원을 넘어요.`);

  const biz = income.business || 0;
  if (biz > 0) {
    if (income.hasBusinessRegistration) {
      incomeOk = false;
      reasons.push("사업자등록이 있고 사업소득이 있으면 피부양자가 될 수 없어요.");
    } else if (income.hasHousingRental) {
      incomeOk = false;
      reasons.push("주택임대소득이 있으면 사업자등록이 없어도 500만 원 예외가 적용되지 않아요.");
    } else if (biz > r.businessIncomeAllowance) {
      incomeOk = false;
      reasons.push("사업자등록이 없어도 사업소득이 연 500만 원을 넘으면 안 돼요.");
    }
  }

  let propertyOk;
  if (relation === "sibling") {
    if (!siblingException) {
      propertyOk = false;
      reasons.push("형제자매는 30세 미만, 65세 이상, 장애인 등 예외에 해당할 때만 피부양자가 될 수 있어요.");
    } else {
      propertyOk = propertyTaxBase <= r.siblingPropertyLimit;
      if (!propertyOk) reasons.push("형제자매는 재산세 과세표준이 1억 8천만 원 이하여야 해요.");
    }
  } else if (propertyTaxBase <= r.propertyLow) propertyOk = true;
  else if (propertyTaxBase <= r.propertyHigh) {
    propertyOk = total <= r.incomeLimitMidProperty;
    if (!propertyOk) reasons.push("재산 과세표준이 5억 4천만 원~9억 원이면 연 소득이 1,000만 원 이하여야 해요.");
  } else {
    propertyOk = false;
    reasons.push("재산세 과세표준이 9억 원을 넘으면 피부양자가 될 수 없어요.");
  }
  if (relation === "spouse" || relation === "parent") notes.push("부부는 두 사람 모두 소득 요건을 충족해야 해요. 한 명이 탈락하면 배우자도 함께 탈락할 수 있어요.");
  return { eligible: incomeOk && propertyOk, totalIncome: total, reasons, notes };
}
