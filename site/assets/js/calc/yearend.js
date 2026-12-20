// 2026년 귀속 연말정산 환급 예상 (근로소득만 있는 직장인 간이 계산)
import { RATES } from "./rates.js";
import { earnedIncomeDeduction, progressiveTax, earnedIncomeTaxCredit } from "./salary.js";

const Y = () => RATES.yearEnd;
const floor10 = (n) => Math.floor((n + 1e-6) / 10) * 10;

// 2026년 근로자 부담 4대보험료(연간) 추정: 국민연금은 상·하한이 7월에 바뀐다
export function estimatedPremiums(gross) {
  const i = Y().insurance;
  const m = gross / 12;
  const pen = (cap, floor) => floor10(Math.min(Math.max(Math.floor(m / 1000) * 1000, floor), cap) * i.pension) * 6;
  const pension = m > 0 ? pen(i.pensionCapH1, i.pensionFloorH1) + pen(i.pensionCapH2, i.pensionFloorH2) : 0;
  const healthM = floor10(m * i.health);
  const health = (healthM + floor10(healthM * i.careRatio)) * 12;
  const employment = floor10(m * i.employment) * 12;
  return { pension, health, employment };
}

// 신용카드 등 소득공제 (조세특례제한법 제126조의2). 최저사용금액은 공제율이 낮은 신용카드부터 채운다.
export function cardDeduction(gross, { credit = 0, debit = 0, marketTransit = 0, children = 0 }) {
  const c = Y().card;
  let left = gross * c.thresholdRatio;
  const used = (v) => { const t = Math.min(v, left); left -= t; return v - t; };
  const exC = used(credit), exD = used(debit), exM = used(marketTransit);
  const raw = exC * c.rates.credit + exD * c.rates.debit + exM * c.rates.marketTransit;
  const low = gross <= c.incomeLine;
  const kids = Math.min(Math.max(children, 0), c.childAdd.maxChildren);
  const limit = (low ? c.limit.low : c.limit.high) + kids * (low ? c.childAdd.low : c.childAdd.high);
  const base = Math.min(raw, limit);
  const extra = Math.min(Math.max(raw - limit, 0), exM * c.rates.marketTransit, low ? c.extraLimit.low : c.extraLimit.high);
  return { threshold: gross * c.thresholdRatio, raw: Math.floor(raw), limit, deduction: Math.floor(base + extra) };
}

// 기부금 세액공제 (소득세법 제59조의4제4항): 1천만 원 이하 15%, 1천만~3천만 원 30%, 3천만 원 초과 40%
export function donationCreditOf(amount) {
  let credit = 0, prev = 0;
  for (const [limit, rate] of Y().donation.tiers) {
    if (amount <= prev) break;
    credit += (Math.min(amount, limit) - prev) * rate;
    prev = limit;
  }
  return Math.floor(credit);
}

/**
 * @param {object} o gross(총급여, 비과세 제외), prepaidTax(기납부 소득세, 지방세 제외. 없으면 추정),
 *   dependents(기본공제 인원, 본인 포함), childrenForCredit(2006~2016년생 자녀), childrenUnder20(20세 이하 자녀, 카드 한도),
 *   credit, debit(체크카드·현금영수증), marketTransit(전통시장·대중교통), pensionSavings(연금저축), irp,
 *   rent(연간 월세), insurance(보장성보험료), medical(본인·65세 이상·6세 이하 의료비), married(2026년 혼인신고),
 *   education(공제 대상 교육비, 가족분은 1명당 한도 안 금액), donation(일반·특례기부금, 정치자금·고향사랑 제외)
 */
export function yearEndTax(o) {
  const y = Y();
  const gross = Math.max(o.gross || 0, 0);
  const dependents = Math.max(Math.floor(o.dependents || 1), 1);
  const earned = gross - earnedIncomeDeduction(gross);
  const personal = dependents * y.basicPerPerson;
  const prem = estimatedPremiums(gross);
  const card = cardDeduction(gross, { credit: o.credit || 0, debit: o.debit || 0, marketTransit: o.marketTransit || 0, children: o.childrenUnder20 || 0 });

  const kids = Math.max(Math.floor(o.childrenForCredit || 0), 0);
  const cc = y.childCredit;
  const childCredit = kids === 0 ? 0 : kids === 1 ? cc.one : cc.two + (kids - 2) * cc.extra;
  const pa = y.pensionAccount;
  const savings = Math.min(o.pensionSavings || 0, pa.savingsLimit);
  const pensionBase = Math.min(savings + (o.irp || 0), pa.totalLimit);
  const pensionCredit = Math.floor(pensionBase * (gross <= pa.incomeLine ? pa.rateLow : pa.rateHigh));
  const marriage = o.married ? y.marriageCredit : 0;

  const r = y.rent;
  const rentCredit = gross <= r.incomeLimit ? Math.floor(Math.min(o.rent || 0, r.limit) * (gross <= r.incomeLine ? r.rateLow : r.rateHigh)) : 0;
  const insuranceCredit = Math.floor(Math.min(o.insurance || 0, y.insurancePremium.limit) * y.insurancePremium.rate);
  const medicalCredit = Math.floor(Math.max((o.medical || 0) - gross * y.medical.floorRatio, 0) * y.medical.rate);
  const educationCredit = Math.floor(Math.max(o.education || 0, 0) * y.education.rate);
  const donationBase = Math.min(Math.max(o.donation || 0, 0), Math.floor(earned * y.donation.generalLimitRatio));
  const donationCredit = donationCreditOf(donationBase);

  // 두 방식 중 세금이 적은 쪽: 특별공제(보험료 소득공제 + 특별세액공제 + 월세) vs 표준세액공제 13만 원
  const scenario = (itemized) => {
    const special = itemized ? prem.health + prem.employment : 0;
    const base = Math.max(earned - personal - prem.pension - special - card.deduction, 0);
    const calculated = Math.floor(progressiveTax(base));
    const earnedCredit = Math.floor(earnedIncomeTaxCredit(calculated, gross));
    const other = childCredit + pensionCredit + marriage + (itemized ? insuranceCredit + medicalCredit + rentCredit + educationCredit + donationCredit : y.standardCredit);
    const determined = Math.max(calculated - earnedCredit - other, 0);
    return { itemized, specialDeduction: special, taxBase: base, calculated, earnedCredit, otherCredits: other, determined: floor10(determined) };
  };
  const a = scenario(true), b = scenario(false);
  const best = b.determined < a.determined ? b : a;

  let prepaid = o.prepaidTax;
  const prepaidEstimated = prepaid === undefined || prepaid === null || prepaid === "";
  if (prepaidEstimated) prepaid = null;
  const determinedLocal = floor10(best.determined * 0.1);
  const res = {
    gross, earnedIncome: earned, personal, premiums: prem, card, childCredit, pensionCredit, marriageCredit: marriage,
    rentCredit, insuranceCredit, medicalCredit, educationCredit, donationBase, donationCredit, usedStandardCredit: !best.itemized, ...best, determinedLocal,
    totalDetermined: best.determined + determinedLocal,
  };
  if (prepaid !== null) {
    const prepaidLocal = floor10(prepaid * 0.1);
    res.prepaidTax = prepaid;
    res.prepaidLocal = prepaidLocal;
    res.refund = prepaid + prepaidLocal - res.totalDetermined; // 양수면 환급, 음수면 추가 납부
  }
  return res;
}
