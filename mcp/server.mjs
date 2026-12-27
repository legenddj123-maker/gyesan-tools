#!/usr/bin/env node
// 계산해봄 MCP 서버: 사이트와 같은 계산 모듈(site/assets/js/calc)을 AI 에이전트가 호출하는 도구로 공개한다.
// 외부 의존성 없음(stdio, 줄 단위 JSON-RPC 2.0). 입력값은 이 프로세스 안에서만 계산하고 어디에도 보내지 않는다.
import { createInterface } from "node:readline";
import { realpathSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { RATES } from "../site/assets/js/calc/rates.js";
import { netSalary } from "../site/assets/js/calc/salary.js";
import { partTimePay } from "../site/assets/js/calc/parttime.js";
import { severancePay } from "../site/assets/js/calc/severance.js";
import { unemploymentBenefit } from "../site/assets/js/calc/unemployment.js";
import { koreanAges } from "../site/assets/js/calc/age.js";
import { checkDependent } from "../site/assets/js/calc/dependent.js";
import { socialInsurance, COMPANY_SIZES } from "../site/assets/js/calc/insurance.js";
import { annualLeave } from "../site/assets/js/calc/leave.js";
import { parentalLeavePay } from "../site/assets/js/calc/parental.js";
import { yearEndTax } from "../site/assets/js/calc/yearend.js";
import { freelancerWithholding, SPECIAL_JOBS } from "../site/assets/js/calc/withholding.js";
import { freelancerRefund } from "../site/assets/js/calc/freelancer.js";

export const SERVER_INFO = { name: "gyesan-tools", title: "계산해봄 Korean payroll, labor & tax calculators", version: "1.0.0" };
const SITE = "https://legenddj123-maker.github.io/gyesan-tools/";
const SUPPORTED = ["2025-11-25", "2025-06-18", "2025-03-26", "2024-11-05"];
const DISCLAIMER = `Estimate for reference only, based on Korean law and rates for ${RATES.year} (rates last checked ${RATES.checkedAt}). Not legal or tax advice. Amounts are in KRW.`;

const num = (d, extra = {}) => ({ type: "number", description: d, ...extra });
const date = (d) => ({ type: "string", pattern: "^\\d{4}-\\d{2}-\\d{2}$", description: d });
const src = (...keys) => Object.fromEntries(keys.map((k) => [k, { source: RATES[k].source, status: RATES[k].status, ...(RATES[k].effective ? { effective: RATES[k].effective } : {}) }]));

function today() {
  // 한국 날짜 기준
  return new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10);
}

export const TOOLS = [
  {
    name: "korea_net_salary",
    title: "Korean take-home pay (연봉 실수령액)",
    description: "Monthly take-home pay in South Korea from an annual gross salary: National Pension, health insurance, long-term care, employment insurance, withholding income tax (simplified withholding table formula) and local income tax. Uses this year's official Korean rates with sources.",
    inputSchema: {
      type: "object",
      properties: {
        annualSalary: num("Annual gross salary in KRW, excluding severance (연봉, 세전)", { exclusiveMinimum: 0 }),
        nonTaxableMonthly: num("Monthly non-taxable allowance in KRW, e.g. meal allowance up to 200,000 (월 비과세). Default 200000", { minimum: 0 }),
        family: { type: "integer", minimum: 1, maximum: 11, description: "Number of dependents for withholding including the employee (부양가족 수, 본인 포함). Default 1" },
        children: { type: "integer", minimum: 0, maximum: 10, description: "Children aged 8 to 20 (8~20세 자녀 수). Default 0" },
        useProposedEmployment: { type: "boolean", description: "Apply the proposed (not yet enacted) 1.0% employment insurance rate instead of the current 0.9%. Default false" },
      },
      required: ["annualSalary"],
    },
    run: (a) => ({ result: netSalary(a), sources: src("pension", "health", "longTermCare", "employment", "incomeTax"), page: SITE + "tools/salary/" }),
  },
  {
    name: "korea_part_time_pay",
    title: "Korean part-time pay with weekly holiday allowance (주휴수당)",
    description: "Weekly and monthly pay for an hourly worker in South Korea including the weekly paid holiday allowance (주휴수당, owed at 15+ contracted hours per week), and whether the hourly wage is below the legal minimum wage.",
    inputSchema: {
      type: "object",
      properties: {
        hourly: num("Hourly wage in KRW (시급)", { exclusiveMinimum: 0 }),
        weeklyHours: num("Contracted working hours per week (주 소정근로시간)", { minimum: 0, maximum: 52 }),
      },
      required: ["hourly", "weeklyHours"],
    },
    run: (a) => ({ result: partTimePay({ hourly: a.hourly, weeklyHours: a.weeklyHours }), sources: src("minimumWage"), page: SITE + "tools/weekly-holiday-pay/" }),
  },
  {
    name: "korea_severance_pay",
    title: "Korean statutory severance pay (퇴직금)",
    description: "Statutory severance pay in South Korea: average daily wage of the last 3 months x 30 days x (service days / 365). Eligible from 1 year of service. Average wage is replaced by ordinary wage when lower.",
    inputSchema: {
      type: "object",
      properties: {
        startDate: date("Employment start date YYYY-MM-DD (입사일)"),
        endDate: date("Separation date YYYY-MM-DD: the day after the last working day (퇴사일 = 마지막 근무일 다음 날)"),
        last3MonthsWages: num("Total wages paid for the 3 calendar months before separation, KRW (퇴사 전 3개월 임금 총액)", { minimum: 0 }),
        annualBonus: num("Bonuses paid in the last 12 months, KRW (연간 상여금). Default 0", { minimum: 0 }),
        annualLeavePay: num("Annual leave allowance paid in the last 12 months, KRW (연차수당). Default 0", { minimum: 0 }),
        dailyOrdinaryWage: num("Daily ordinary wage, KRW, optional (1일 통상임금)", { minimum: 0 }),
      },
      required: ["startDate", "endDate", "last3MonthsWages"],
    },
    run: (a) => {
      if (a.endDate <= a.startDate) throw new Error("endDate must be after startDate");
      return { result: severancePay(a), sources: src("severance"), page: SITE + "tools/severance/" };
    },
  },
  {
    name: "korea_unemployment_benefit",
    title: "Korean unemployment benefit (실업급여 구직급여)",
    description: "Korean job-seeker's allowance: daily amount (60% of average daily wage, bounded by the legal cap and the minimum-wage-linked floor), number of benefit days by insured period and age, and total.",
    inputSchema: {
      type: "object",
      properties: {
        avgDailyWage: num("Average daily wage over the 3 months before leaving, KRW (1일 평균임금)", { minimum: 0 }),
        insuredYears: num("Employment insurance coverage period in years (고용보험 가입 기간)", { minimum: 0 }),
        dailyHours: num("Contracted hours per day, 4 to 8 counted (1일 소정근로시간). Default 8", { minimum: 0, maximum: 24 }),
        age50OrDisabled: { type: "boolean", description: "Aged 50+ or disabled on the separation date. Default false" },
      },
      required: ["avgDailyWage", "insuredYears"],
    },
    run: (a) => ({ result: unemploymentBenefit(a), sources: src("unemployment", "minimumWage"), page: SITE + "tools/unemployment/" }),
  },
  {
    name: "korea_age",
    title: "Korean ages (만 나이, 연 나이, 세는 나이)",
    description: "International age (만 나이, the legal standard in Korea since 2023-06-28), year age (연 나이, used by some laws such as military service), traditional counting age (세는 나이), and days to next birthday.",
    inputSchema: {
      type: "object",
      properties: {
        birthDate: date("Birth date YYYY-MM-DD"),
        asOf: date("Reference date YYYY-MM-DD. Default: today in Korea"),
      },
      required: ["birthDate"],
    },
    run: (a) => {
      const asOf = a.asOf || today();
      if (asOf < a.birthDate) throw new Error("asOf must not be before birthDate");
      return { result: { asOf, ...koreanAges(a.birthDate, asOf) }, sources: src("age"), page: SITE + "tools/age/" };
    },
  },
  {
    name: "korea_health_insurance_dependent",
    title: "Korean health insurance dependent eligibility (건강보험 피부양자)",
    description: "Checks the income and property requirements for being registered as a dependent (피부양자) on a family member's Korean National Health Insurance. The support requirement is not checked.",
    inputSchema: {
      type: "object",
      properties: {
        relation: { type: "string", enum: ["spouse", "parent", "child", "sibling"], description: "Relation to the insured employee" },
        siblingException: { type: "boolean", description: "For siblings: under 30, 65 or older, or disabled. Default false" },
        income: {
          type: "object",
          description: "Annual income in KRW by type",
          properties: {
            earned: num("Employment income (근로소득)", { minimum: 0 }),
            pension: num("Public pension income (공적연금)", { minimum: 0 }),
            financial: num("Interest and dividends (이자·배당)", { minimum: 0 }),
            other: num("Other income (기타소득)", { minimum: 0 }),
            business: num("Business income (사업소득)", { minimum: 0 }),
            hasBusinessRegistration: { type: "boolean", description: "Has a business registration" },
            hasHousingRental: { type: "boolean", description: "Has housing rental income" },
          },
        },
        propertyTaxBase: num("Total property tax base in KRW (재산세 과세표준 합계)", { minimum: 0 }),
      },
      required: ["relation", "propertyTaxBase"],
    },
    run: (a) => ({ result: checkDependent({ ...a, income: a.income || {} }), sources: src("dependent"), page: SITE + "tools/health-insurance-dependent/" }),
  },
  {
    name: "korea_year_end_tax",
    title: "Korean year-end tax settlement refund (연말정산 환급)",
    description: `Estimates the Korean year-end tax settlement for an employee with only employment income, for income year ${RATES.yearEnd.incomeYear}: earned income deduction, personal deduction, estimated social insurance premium deductions, credit card deduction (25% threshold, limits incl. child add-on), child tax credit, pension account (연금저축·IRP) credit, rent, insurance, medical, education (15%) and donation (15%/30%/40%) credits, or the 130,000 KRW standard credit if better. Returns the determined tax and, if prepaid tax is given, the refund (positive) or additional payment (negative) including 10% local income tax. Simplified: housing loan, extra personal deductions, political and hometown donations are not included.`,
    inputSchema: {
      type: "object",
      properties: {
        gross: num("Total taxable salary for the year, excluding non-taxable allowances, KRW (총급여)", { exclusiveMinimum: 0 }),
        prepaidTax: num("Income tax already withheld during the year, excluding local income tax, KRW (기납부 소득세). Omit to get only the determined tax", { minimum: 0 }),
        dependents: { type: "integer", minimum: 1, maximum: 20, description: "Number of basic deduction persons including the employee (기본공제 인원). Default 1" },
        childrenForCredit: { type: "integer", minimum: 0, maximum: 10, description: `Children eligible for the child tax credit (${RATES.yearEnd.childCredit.birthYears}). Default 0` },
        childrenUnder20: { type: "integer", minimum: 0, maximum: 10, description: "Children aged 20 or under, raises the card deduction limit. Default 0" },
        credit: num("Credit card spending, KRW (신용카드)", { minimum: 0 }),
        debit: num("Debit card and cash receipt spending, KRW (체크카드·현금영수증)", { minimum: 0 }),
        marketTransit: num("Traditional market and public transit spending, KRW, not included in credit/debit (전통시장·대중교통)", { minimum: 0 }),
        pensionSavings: num("Pension savings account contributions, KRW (연금저축)", { minimum: 0 }),
        irp: num("IRP contributions, KRW", { minimum: 0 }),
        rent: num("Monthly rent paid during the year, total KRW (월세, 무주택)", { minimum: 0 }),
        insurance: num("Protection-type insurance premiums, KRW (보장성 보험료)", { minimum: 0 }),
        medical: num("Medical expenses for self, 65+ or under-6 family members, KRW (의료비)", { minimum: 0 }),
        married: { type: "boolean", description: "Registered marriage in the income year (혼인 세액공제, once per lifetime). Default false" },
        education: num("Eligible education expenses within per-person limits, KRW (교육비: self unlimited, preschool-high school child 3M, college 9M)", { minimum: 0 }),
        donation: num("General and special donations, KRW, excluding political and hometown donations (기부금). Capped at 30% of earned income", { minimum: 0 }),
      },
      required: ["gross"],
    },
    run: (a) => ({ result: yearEndTax(a), sources: src("yearEnd", "incomeTax"), page: SITE + "tools/year-end-tax/" }),
  },
  {
    name: "korea_freelancer_withholding",
    title: "Korean freelancer withholding, 3.3% to 2.2% from 2027 (프리랜서 원천징수)",
    description: `Withholding on Korean freelancer (personal service business income) payments. The rate depends on the payment date, not the work date: 3.3% (3% income tax + 0.3% local) for payments through 2026-12-31 and 2.2% (2% + 0.2%) from ${RATES.withholding.changeDate} (Income Tax Act art. 129, Act No. 22151). Insurance solicitors, door-to-door sellers, beverage delivery sellers and medical/health services stay at 3.3%; foreign pro athletes 22%. Computes net from gross or the contract gross needed for a target net, and how the lower withholding shifts the following May's income tax refund (simple expense rate, no other income).`,
    inputSchema: {
      type: "object",
      properties: {
        amount: num("Amount per payment, KRW: contract gross if direction is gross, desired take-home if net", { minimum: 0, maximum: 100000000000 }),
        direction: { type: "string", enum: ["gross", "net"], description: "gross = amount is before withholding (세전); net = amount is the target take-home, solve for gross (세후 역산). Default gross" },
        payDate: date("Date the money is actually paid YYYY-MM-DD (지급일)"),
        job: { type: "string", enum: [...RATES.freelancer.codes.map((c) => c[0]), ...Object.keys(SPECIAL_JOBS)], description: "NTS industry code or special job: " + [...RATES.freelancer.codes.map((c) => `${c[0]}=${c[1]}`), ...Object.entries(SPECIAL_JOBS).map(([k, v]) => `${k}=${v}`)].join(", ") + ". Default 940909" },
        timesPerYear: { type: "integer", minimum: 1, maximum: 365, description: "How many such payments per year, for the yearly comparison. Default 12" },
      },
      required: ["amount", "payDate"],
    },
    run: (a) => ({ result: freelancerWithholding(a), sources: src("withholding", "freelancer"), page: SITE + "tools/freelancer-withholding/" }),
  },
  {
    name: "korea_freelancer_tax_refund",
    title: "Korean freelancer 3.3% income tax refund (프리랜서 3.3% 종합소득세 환급)",
    description: `Estimates the May comprehensive income tax refund for a Korean freelancer paid with 3.3% withholding (personal service business income only), income year ${RATES.freelancer.incomeYear}, filed with the simple expense rate (단순경비율): expense = revenue x industry rate (lower excess rate above 40M KRW), basic deduction 1.5M per person, national pension deduction, progressive tax, 70,000 KRW standard credit, 10% local income tax. Expense rates are the ${RATES.freelancer.expenseRateYear} income-year NTS notice until the next one is published. Flags cases where the simple rate does not apply (prior-year revenue 36M+ or current 75M+).`,
    inputSchema: {
      type: "object",
      properties: {
        income: num("Gross revenue for the year before 3.3% withholding, KRW (수입금액)", { minimum: 0 }),
        code: { type: "string", enum: RATES.freelancer.codes.map((c) => c[0]), description: "NTS industry code: " + RATES.freelancer.codes.map((c) => `${c[0]}=${c[1]}`).join(", ") + ". Default 940909" },
        dependents: { type: "integer", minimum: 0, maximum: 20, description: "Basic deduction persons besides the taxpayer. Default 0" },
        pensionPaid: num("National pension premiums paid directly during the year, KRW. Default 0", { minimum: 0 }),
        prevYearIncome: num("Prior-year revenue, KRW, to check simple expense rate eligibility", { minimum: 0 }),
        paidAfterChange: num("Part of this income-year revenue actually paid on or after 2027-01-01, KRW; withheld at 2% instead of 3%. Default 0", { minimum: 0 }),
        prepaidTax: num("Income tax withheld, excluding local tax, KRW. Default: estimated from the withholding rates", { minimum: 0 }),
      },
      required: ["income"],
    },
    run: (a) => ({ result: freelancerRefund(a), sources: src("freelancer", "incomeTax", "withholding"), page: SITE + "tools/freelancer-tax-refund/" }),
  },
  {
    name: "korea_social_insurance",
    title: "Korean social insurance, employee and employer shares (4대보험)",
    description: "Monthly Korean social insurance contributions split into employee and employer shares: National Pension (with income cap/floor), health insurance, long-term care, employment insurance (employer adds the job stability and vocational training levy by company size) and industrial accident insurance (employer only, industry-specific rate). Also returns the employer's total monthly cost.",
    inputSchema: {
      type: "object",
      properties: {
        monthlyPay: num("Monthly taxable pay excluding non-taxable allowances, KRW (월 보수)", { minimum: 0 }),
        companySize: { type: "string", enum: Object.keys(COMPANY_SIZES), description: "Company size: " + Object.entries(COMPANY_SIZES).map(([k, v]) => `${k}=${v}`).join(", ") + ". Default under150" },
        industrialRate: num(`Industrial accident insurance rate as a fraction, e.g. 0.0147. Default: ${RATES.employerInsurance.industrialAccidentYear} all-industry average`, { minimum: 0, maximum: 0.5 }),
        useProposedEmployment: { type: "boolean", description: "Apply the proposed (not yet enacted) 1.0% unemployment insurance rate instead of 0.9%. Default false" },
      },
      required: ["monthlyPay"],
    },
    run: (a) => ({ result: socialInsurance(a), sources: src("pension", "health", "longTermCare", "employment", "employerInsurance"), page: SITE + "tools/social-insurance/" }),
  },
  {
    name: "korea_annual_leave",
    title: "Korean annual paid leave days and allowance (연차)",
    description: "Annual paid leave under the Korean Labor Standards Act art. 60, by hire date: 1 day per full month in the first year (max 11), 15 days per year after, +1 day every 2 years (max 25). Handles leaving after exactly one year (no 15 days, per Supreme Court 2021다227100), workers under 15 hours/week (no leave), and computes the unused leave allowance from monthly ordinary wage. Applies to workplaces with 5+ employees.",
    inputSchema: {
      type: "object",
      properties: {
        startDate: date("Hire date YYYY-MM-DD (입사일)"),
        asOf: date("Reference date YYYY-MM-DD. Default: today in Korea"),
        leaving: { type: "boolean", description: "asOf is the separation date (day after the last working day). Default false" },
        monthlyWage: num("Monthly ordinary wage, KRW (월 통상임금). Needed for the allowance", { minimum: 0 }),
        weeklyHours: num("Contracted hours per week. Default 40", { minimum: 0, maximum: 52 }),
        unusedDays: num("Unused leave days for the allowance. Default 0", { minimum: 0 }),
      },
      required: ["startDate"],
    },
    run: (a) => {
      const asOf = a.asOf || today();
      if (asOf < a.startDate) throw new Error("asOf must not be before startDate");
      return { result: { asOf, ...annualLeave({ ...a, asOf }) }, sources: src("annualLeave"), page: SITE + "tools/annual-leave/" };
    },
  },
  {
    name: "korea_parental_leave_pay",
    title: "Korean parental leave benefit (육아휴직 급여)",
    description: "Month-by-month Korean parental leave benefit from employment insurance for leave starting 2025 or later: months 1-3 100% of ordinary wage capped at 2.5M KRW, months 4-6 100% capped at 2M, month 7+ 80% capped at 1.6M, floor 700k. Supports the 6+6 both-parents special case (caps 2.5M to 4.5M in the first 6 months) and the single-parent special case. Up to 18 months.",
    inputSchema: {
      type: "object",
      properties: {
        monthlyWage: num("Monthly ordinary wage, KRW (월 통상임금)", { minimum: 0 }),
        months: { type: "integer", minimum: 1, maximum: 18, description: "Months of leave" },
        type: { type: "string", enum: ["standard", "sixPlusSix", "singleParent"], description: "standard, sixPlusSix (both parents take leave for the same child within 18 months of birth), or singleParent. Default standard" },
      },
      required: ["monthlyWage", "months"],
    },
    run: (a) => ({ result: parentalLeavePay(a), sources: src("parentalLeave"), page: SITE + "tools/parental-leave/" }),
  },
  {
    name: "korea_rates",
    title: "Current Korean statutory rates (요율·기준 금액)",
    description: "Returns the Korean statutory rates and amounts these tools use (minimum wage, social insurance rates incl. employer-only levies, income tax brackets, year-end settlement deductions and credits, freelancer withholding and simple expense rates, unemployment benefit, parental leave benefit, annual leave, health insurance dependent thresholds), each with its legal source, status (enacted or government proposal) and effective date.",
    inputSchema: { type: "object", properties: {} },
    run: () => ({ result: JSON.parse(JSON.stringify(RATES, (k, v) => (v === Infinity ? "Infinity" : v))) }),
  },
];

// 스키마의 required, type, minimum/maximum, enum, pattern만 가볍게 검사한다.
function validate(schema, value, path = "arguments") {
  if (schema.type === "object") {
    if (value === undefined) value = {};
    if (typeof value !== "object" || value === null || Array.isArray(value)) throw new Error(`${path} must be an object`);
    for (const k of schema.required || []) if (value[k] === undefined) throw new Error(`${path}.${k} is required`);
    const out = {};
    for (const [k, v] of Object.entries(value)) {
      if (!schema.properties?.[k]) continue; // 모르는 키는 버린다
      out[k] = validate(schema.properties[k], v, `${path}.${k}`);
    }
    return out;
  }
  if (schema.type === "number" || schema.type === "integer") {
    if (typeof value !== "number" || !Number.isFinite(value)) throw new Error(`${path} must be a number`);
    if (schema.type === "integer" && !Number.isInteger(value)) throw new Error(`${path} must be an integer`);
    if (schema.minimum !== undefined && value < schema.minimum) throw new Error(`${path} must be >= ${schema.minimum}`);
    if (schema.exclusiveMinimum !== undefined && value <= schema.exclusiveMinimum) throw new Error(`${path} must be > ${schema.exclusiveMinimum}`);
    if (schema.maximum !== undefined && value > schema.maximum) throw new Error(`${path} must be <= ${schema.maximum}`);
  }
  if (schema.type === "boolean" && typeof value !== "boolean") throw new Error(`${path} must be a boolean`);
  if (schema.type === "string") {
    if (typeof value !== "string") throw new Error(`${path} must be a string`);
    if (schema.enum && !schema.enum.includes(value)) throw new Error(`${path} must be one of ${schema.enum.join(", ")}`);
    if (schema.pattern && !new RegExp(schema.pattern).test(value)) throw new Error(`${path} must match ${schema.pattern}`);
    if (schema.pattern?.includes("\\d{4}-")) {
      const [y, m, d] = value.split("-").map(Number);
      const dt = new Date(Date.UTC(y, m - 1, d));
      if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== m - 1 || dt.getUTCDate() !== d) throw new Error(`${path} is not a valid date`);
    }
  }
  return value;
}

export function callTool(name, args) {
  const tool = TOOLS.find((t) => t.name === name);
  if (!tool) return null;
  try {
    const out = tool.run(validate(tool.inputSchema, args));
    const body = { ...out, rateYear: RATES.year, ratesCheckedAt: RATES.checkedAt, disclaimer: DISCLAIMER };
    return { content: [{ type: "text", text: JSON.stringify(body, null, 1) }], structuredContent: body };
  } catch (e) {
    return { content: [{ type: "text", text: `Invalid input: ${e.message}` }], isError: true };
  }
}

export function handle(msg) {
  const { id, method, params } = msg;
  const reply = (result) => ({ jsonrpc: "2.0", id, result });
  const fail = (code, message) => ({ jsonrpc: "2.0", id, error: { code, message } });
  if (id === undefined || id === null) return null; // 알림(notifications/*)에는 답하지 않는다
  switch (method) {
    case "initialize": {
      const asked = params?.protocolVersion;
      return reply({
        protocolVersion: SUPPORTED.includes(asked) ? asked : SUPPORTED[0],
        capabilities: { tools: { listChanged: false } },
        serverInfo: SERVER_INFO,
        instructions: `Korean payroll, labor and tax calculators from ${SITE} . All calculations run locally; inputs are never sent anywhere. ${DISCLAIMER}`,
      });
    }
    case "ping":
      return reply({});
    case "tools/list":
      return reply({ tools: TOOLS.map(({ run, ...t }) => t) });
    case "tools/call": {
      const r = callTool(params?.name, params?.arguments);
      return r ? reply(r) : fail(-32602, `Unknown tool: ${params?.name}`);
    }
    default:
      return fail(-32601, `Method not found: ${method}`);
  }
}

function main() {
  const rl = createInterface({ input: process.stdin });
  rl.on("line", (line) => {
    if (!line.trim()) return;
    let msg;
    try { msg = JSON.parse(line); } catch { process.stdout.write(JSON.stringify({ jsonrpc: "2.0", id: null, error: { code: -32700, message: "Parse error" } }) + "\n"); return; }
    const msgs = Array.isArray(msg) ? msg : [msg];
    const out = msgs.map(handle).filter(Boolean);
    if (out.length) process.stdout.write(JSON.stringify(Array.isArray(msg) ? out : out[0]) + "\n");
  });
}

function isMain() {
  try { return realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url)); } catch { return false; }
}
if (isMain()) main();
