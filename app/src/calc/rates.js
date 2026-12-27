// 모든 법정 요율과 기준 금액은 여기 한 곳에서만 관리한다.
// 값을 바꿀 때는 source(출처)와 asOf(기준일)를 함께 갱신하고, 확정 전 값은 status: "정부안"으로 둔다.
export const RATES = {
  year: 2027,
  checkedAt: "2026-12-20",
  minimumWage: {
    hourly: 10700,
    effective: "2027-01-01",
    source: "최저임금위원회 의결(2026.7.), 고용노동부 고시 2027년 적용 최저임금",
    status: "확정",
  },
  pension: {
    employeeRate: 0.05, // 총 10%의 절반
    effective: "2027-01-01",
    monthlyCap: 6590000,
    monthlyFloor: 410000,
    capPeriod: "2026-07 ~ 2027-06",
    source: "국민연금법 부칙(법률 제20903호) 보험료율 단계 인상, 기준소득월액 상·하한은 보건복지부 고시(2026.7.~2027.6.)",
    status: "확정",
  },
  health: {
    employeeRate: 0.03595, // 7.19%의 절반
    effective: "2027-01-01",
    source: "보건복지부 건강보험정책심의위원회 의결(2026.9.8.), 2027년 7.19% 동결",
    status: "확정",
  },
  longTermCare: {
    ratioOfHealth: 0.139, // 건강보험료의 13.90% (소득 대비 0.9994%)
    effective: "2027-01-01",
    source: "보건복지부 장기요양위원회 의결(2026.10.30.), 소득 대비 0.9994%",
    status: "확정",
  },
  employment: {
    employeeRate: 0.009,
    proposedRate: 0.01,
    effective: "현행",
    source: "고용보험료징수법 시행령 제12조(실업급여 1.8%, 근로자 0.9%). 2027년 2.0%(근로자 1.0%) 인상은 고용노동부 '고용보험 제도개편 방안'(2026.9.1.) 정부안",
    status: "현행 0.9%, 1.0%는 정부안",
  },
  incomeTax: {
    // 종합소득세 기본세율 (소득세법 제55조, 2023년 귀속부터)
    brackets: [
      [14000000, 0.06],
      [50000000, 0.15],
      [88000000, 0.24],
      [150000000, 0.35],
      [300000000, 0.38],
      [500000000, 0.40],
      [1000000000, 0.42],
      [Infinity, 0.45],
    ],
    childCredit: { one: 20830, two: 45830, extra: 33330 },
    source: "소득세법 제55조 기본세율, 소득세법 시행령 별표2 근로소득 간이세액표(2026.2.27. 개정)의 산출 방법",
    status: "확정",
  },
  unemployment: {
    dailyCap: 68100,
    floorRatio: 0.8, // 최저임금의 80% x 1일 소정근로시간
    benefitRatio: 0.6,
    source: "고용보험법 제45조·제46조, 시행령 제68조(상한 68,100원, 2026.1.1.~). 하한은 2027년 최저임금 10,700원 x 80% x 8시간 = 68,480원",
    note: "산정한 구직급여일액이 하한액보다 낮으면 하한액을 적용한다(고용보험법 제46조제2항). 그래서 2027년 8시간 근로자는 상한액(68,100원)보다 높은 하한액 68,480원을 받는다. 상한액을 하한액의 103%로 연동하는 안과 주 6일분 지급 개편은 정부안(2026.9.1.)이라 반영하지 않았다.",
    status: "확정(하한은 최저임금 연동)",
  },
  employerInsurance: {
    // 사업주만 내는 고용보험 고용안정·직업능력개발사업 보험료율 (근로자 부담 없음)
    employmentStability: { under150: 0.0025, priority150: 0.0045, from150to999: 0.0065, over1000: 0.0085 },
    industrialAccidentAverage: 0.0147,
    industrialAccidentYear: 2026,
    source: "고용보험료징수법 시행령 제12조제1항(고용안정·직업능력개발 0.25%·0.45%·0.65%·0.85%), 고용노동부 고시 2026년도 사업종류별 산재보험료율(2025.12.31., 전체 평균 1.47%, 출퇴근재해 0.06%)",
    note: "산재보험료율은 사업 종류마다 달라요. 기본값 1.47%는 2026년 전체 평균이고, 2027년 요율은 12월 말 고시 예정이라 고시되면 바꿔요. 근로복지공단 고지서의 우리 회사 요율을 넣으면 정확해요.",
    status: "고용안정 확정, 산재는 2026년 평균(2027년 고시 전)",
  },
  annualLeave: {
    firstYearMax: 11,
    base: 15,
    max: 25,
    weeklyHours: 40,
    monthlyHours: 209,
    source: "근로기준법 제60조(연차 유급휴가), 제18조제3항(주 15시간 미만 제외), 제61조(사용 촉진), 제11조(상시 5명 이상 사업장 적용), 대법원 2021.10.14. 선고 2021다227100 판결(1년 계약 만료 시 최대 11일), 고용노동부 행정해석(2021.12.16., 1년 근로 후 다음 날 근로관계가 있어야 15일 발생)",
    status: "확정",
  },
  parentalLeave: {
    tiers: [
      { from: 1, to: 3, ratio: 1, cap: 2500000 },
      { from: 4, to: 6, ratio: 1, cap: 2000000 },
      { from: 7, to: 18, ratio: 0.8, cap: 1600000 },
    ],
    floor: 700000,
    sixPlusSixCaps: [2500000, 2500000, 3000000, 3500000, 4000000, 4500000],
    singleParentFirst3Cap: 3000000,
    maxMonths: 18,
    effective: "2025-01-01",
    source: "고용보험법 시행령 제95조(육아휴직 급여, 2025.1.1. 시행, 사후지급금 폐지), 제95조의3(6+6 부모육아휴직제 특례), 남녀고용평등법 제19조(최대 1년 6개월, 2025.2.23. 시행)",
    note: "2027년 상한액 인상은 아직 발표되지 않아 2025년부터 적용 중인 값을 써요.",
    status: "확정",
  },
  yearEnd: {
    // 2026년 귀속 연말정산(2027년 1~2월 신고)
    incomeYear: 2026,
    basicPerPerson: 1500000,
    childCredit: { one: 250000, two: 550000, extra: 400000, birthYears: "2006~2016년생" },
    card: {
      thresholdRatio: 0.25,
      rates: { credit: 0.15, debit: 0.3, marketTransit: 0.4 },
      incomeLine: 70000000,
      limit: { low: 3000000, high: 2500000 },
      childAdd: { low: 500000, high: 250000, maxChildren: 2 },
      extraLimit: { low: 3000000, high: 2000000 },
    },
    pensionAccount: { savingsLimit: 6000000, totalLimit: 9000000, rateLow: 0.15, rateHigh: 0.12, incomeLine: 55000000 },
    rent: { incomeLimit: 80000000, rateLow: 0.17, rateHigh: 0.15, incomeLine: 55000000, limit: 10000000 },
    insurancePremium: { rate: 0.12, limit: 1000000 },
    medical: { rate: 0.15, floorRatio: 0.03 },
    marriageCredit: 500000,
    standardCredit: 130000,
    // 2026년 근로자 부담 4대보험 (보험료 소득공제 추정용)
    insurance: { pension: 0.0475, pensionCapH1: 6370000, pensionCapH2: 6590000, pensionFloorH1: 400000, pensionFloorH2: 410000, health: 0.03595, careRatio: 0.1314, employment: 0.009 },
    source: "소득세법 제47조·제50조·제51조의3·제52조·제55조·제59조·제59조의2(자녀세액공제, 부칙에 따라 2026년 귀속은 9세 이상이고 2017년생은 경과규정으로 제외되어 2006~2016년생)·제59조의3(연금계좌)·제59조의4(특별세액공제, 표준세액공제 13만 원), 조세특례제한법 제95조의2(월세)·제126조의2제10항(신용카드 등, 자녀 1명 350만·2명 이상 400만 원, 7천만 원 초과 275만·300만 원, 법률 제21223호 2025.12.23. 공포, 2026.1.1. 시행)·제92조(혼인 세액공제, 2024~2026년 혼인신고)",
    note: "교육비·기부금·주택자금·추가공제(경로우대·장애인 등)는 넣지 않은 간이 계산이에요. 국민연금·건강·고용보험료는 총급여로 추정해요.",
    status: "확정(2026년 귀속)",
  },
  severance: {
    source: "근로자퇴직급여 보장법 제4조·제8조(1년 이상, 30일분 평균임금), 근로기준법 제2조제1항제6호(평균임금), 민법 제160조(기간 역산)",
    status: "확정",
  },
  age: {
    source: "민법 제158조, 행정기본법 제7조의2 (만 나이 통일, 2023.6.28. 시행)",
    status: "확정",
  },
  dependent: {
    incomeLimit: 20000000,
    propertyLow: 540000000,
    propertyHigh: 900000000,
    incomeLimitMidProperty: 10000000,
    siblingPropertyLimit: 180000000,
    businessIncomeAllowance: 5000000,
    financialIncomeThreshold: 10000000,
    source: "국민건강보험법 시행규칙 제2조, 별표1의2 (2022.9.1. 2단계 개편, 2025.4.23. 개정)",
    status: "확정",
  },
};
