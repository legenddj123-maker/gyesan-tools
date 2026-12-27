// 육아휴직 급여 (고용보험법 시행령 제95조·제95조의3, 2025.1.1. 이후 휴직)
import { RATES } from "./rates.js";

/**
 * @param {object} o monthlyWage(월 통상임금), months(휴직 개월 수 1~18),
 *   type: "standard"(일반) | "sixPlusSix"(6+6 부모육아휴직제, 생후 18개월 이내 자녀를 부모가 모두 휴직) | "singleParent"(한부모)
 */
export function parentalLeavePay({ monthlyWage, months, type = "standard" }) {
  const p = RATES.parentalLeave;
  const n = Math.min(Math.max(Math.floor(months), 0), p.maxMonths);
  const list = [];
  for (let m = 1; m <= n; m++) {
    const tier = p.tiers.find((t) => m >= t.from && m <= t.to);
    let ratio = tier.ratio, cap = tier.cap;
    if (type === "sixPlusSix" && m <= 6) { ratio = 1; cap = p.sixPlusSixCaps[m - 1]; }
    else if (type === "singleParent" && m <= 3) { ratio = 1; cap = p.singleParentFirst3Cap; }
    const raw = monthlyWage * ratio;
    const pay = Math.round(Math.max(Math.min(raw, cap), p.floor));
    list.push({ month: m, ratio, cap, pay, capped: raw > cap, floored: raw < p.floor });
  }
  const total = list.reduce((a, x) => a + x.pay, 0);
  return { months: list, total, average: n ? Math.round(total / n) : 0 };
}
