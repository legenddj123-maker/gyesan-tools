// 프리랜서(인적용역 사업소득) 원천징수: 3.3% -> 2.2% (2027.1.1. 이후 지급분). 세전 -> 세후, 세후 -> 세전 역산
import { RATES } from "./rates.js";
import { freelancerRefund } from "./freelancer.js";

const W = () => RATES.withholding;
const floor10 = (n) => Math.floor((n + 1e-6) / 10) * 10; // 10원 미만 버림

// 업종코드(rates.js freelancer.codes) 외에 고를 수 있는 특수 직종
export const SPECIAL_JOBS = {
  medical: "의료보건 용역 (의사·간호사·물리치료사 등)",
  foreignAthlete: "외국인 직업운동가 (프로스포츠구단 계약)",
};

/** 직종과 지급일로 소득세 원천징수세율을 정한다. kept: 2027년에도 3%가 유지되는 직종인지 */
export function withholdingRate(job, payDate) {
  const w = W();
  if (job === "foreignAthlete") return { rate: w.foreignAthlete, kept: false, reason: "foreignAthlete" };
  if (job === "medical" || w.keptCodes.includes(job)) return { rate: w.kept, kept: true, reason: "kept" };
  if (!RATES.freelancer.codes.some((c) => c[0] === job)) throw new Error(`알 수 없는 직종: ${job}`);
  const after = payDate >= w.changeDate; // YYYY-MM-DD 문자열 비교
  return { rate: after ? w.after : w.before, kept: false, reason: after ? "after" : "before" };
}

export function taxOf(gross, rate) {
  const incomeTax = floor10(gross * rate);
  const localTax = floor10(incomeTax * W().localRatio);
  return { incomeTax, localTax, tax: incomeTax + localTax, net: gross - incomeTax - localTax };
}

/** 실수령액이 정확히 net 이 되는 가장 작은 세전 금액 */
export function grossForNet(net, rate) {
  // 10원 미만 버림 때문에 net / (1 - 실효세율)보다 최대 20원쯤 작을 수 있어 조금 아래에서 올라간다
  let g = Math.max(Math.floor(net / (1 - rate * (1 + W().localRatio))) - 40, 0);
  while (taxOf(g, rate).net < net) g += 1;
  return g;
}

/**
 * @param {object} o amount(금액), direction("gross": 세전을 알 때, "net": 받을 금액을 알 때), payDate(지급일 YYYY-MM-DD),
 *   job(업종코드 또는 medical/foreignAthlete), timesPerYear(같은 금액을 1년에 받는 횟수, 기본 12)
 */
export function freelancerWithholding({ amount, direction = "gross", payDate, job = "940909", timesPerYear = 12 }) {
  const w = W();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(payDate || "")) throw new Error("payDate must be YYYY-MM-DD");
  if (direction !== "gross" && direction !== "net") throw new Error("direction must be gross or net");
  const amt = Math.max(Math.floor(Number(amount) || 0), 0);
  const times = Math.min(Math.max(Math.floor(timesPerYear || 1), 1), 365);
  const { rate, kept, reason } = withholdingRate(job, payDate);
  const gross = direction === "net" ? grossForNet(amt, rate) : amt;
  const now = taxOf(gross, rate);
  // 같은 세전 금액을 다른 해에 받았다면 (3%와 2% 비교). 세율이 안 바뀌는 직종은 비교가 없다
  const changes = reason === "before" || reason === "after";
  const compare = changes ? { before: taxOf(gross, w.before), after: taxOf(gross, w.after) } : null;
  const result = {
    gross, ...now, rate, effectiveRate: rate * (1 + w.localRatio), kept, reason, payDate, job, compare,
    extraPerPayment: compare ? compare.after.net - compare.before.net : 0,
  };
  if (changes) {
    // 미리 떼는 돈이 줄어도 1년 세금은 그대로라 5월 환급이 그만큼 준다
    const income = gross * times;
    const settle = (t) => freelancerRefund({ income, code: job, prepaidTax: t.incomeTax * times });
    const b = settle(compare.before), a = settle(compare.after);
    result.year = {
      times, income, yearTax: a.determined + a.determinedLocal,
      prepaidBefore: compare.before.tax * times, prepaidAfter: compare.after.tax * times,
      extraCash: result.extraPerPayment * times,
      mayBefore: b.refund, mayAfter: a.refund, // 양수면 환급, 음수면 추가 납부
      simpleRateEligible: a.simpleRateEligible,
      // 전년에도 이만큼 벌었다면 기준경비율 대상(직전 연도 3,600만 원 이상)
      prevYearCaution: income >= RATES.freelancer.simpleRateLimit.prevYear,
    };
  }
  return result;
}
