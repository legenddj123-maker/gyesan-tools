import test from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import { handle, TOOLS } from "../mcp/server.mjs";
import { netSalary } from "../site/assets/js/calc/salary.js";

const call = (name, args) => handle({ jsonrpc: "2.0", id: 1, method: "tools/call", params: { name, arguments: args } }).result;

test("MCP initialize는 요청한 프로토콜 버전을 돌려준다", () => {
  const r = handle({ jsonrpc: "2.0", id: 1, method: "initialize", params: { protocolVersion: "2025-06-18", capabilities: {}, clientInfo: { name: "t", version: "0" } } });
  assert.equal(r.result.protocolVersion, "2025-06-18");
  assert.ok(r.result.capabilities.tools);
  const r2 = handle({ jsonrpc: "2.0", id: 2, method: "initialize", params: { protocolVersion: "1999-01-01" } });
  assert.equal(r2.result.protocolVersion, "2025-11-25");
});

test("MCP 알림에는 답하지 않고, 모르는 메서드는 오류", () => {
  assert.equal(handle({ jsonrpc: "2.0", method: "notifications/initialized" }), null);
  assert.equal(handle({ jsonrpc: "2.0", id: 3, method: "nope" }).error.code, -32601);
});

test("MCP tools/list: 도구 13개, run 함수는 노출하지 않음", () => {
  const { tools } = handle({ jsonrpc: "2.0", id: 1, method: "tools/list" }).result;
  assert.equal(tools.length, TOOLS.length);
  assert.equal(tools.length, 13);
  for (const t of tools) {
    assert.equal(t.run, undefined);
    assert.equal(t.inputSchema.type, "object");
    assert.ok(t.description.length > 40);
  }
});

test("MCP 실수령액은 사이트 계산과 같고 출처를 붙인다", () => {
  const r = call("korea_net_salary", { annualSalary: 36000000 });
  assert.equal(r.isError, undefined);
  assert.deepEqual(r.structuredContent.result, netSalary({ annualSalary: 36000000 }));
  assert.ok(r.structuredContent.sources.health.source);
  assert.match(r.structuredContent.disclaimer, /not legal or tax advice/i);
  assert.deepEqual(JSON.parse(r.content[0].text), r.structuredContent);
});

test("MCP 주휴수당·퇴직금·실업급여·나이·피부양자·요율", () => {
  assert.equal(call("korea_part_time_pay", { hourly: 10700, weeklyHours: 40 }).structuredContent.result.weeklyHoliday, 85600);
  const s = call("korea_severance_pay", { startDate: "2024-01-01", endDate: "2026-01-01", last3MonthsWages: 9000000 });
  assert.equal(s.structuredContent.result.eligible, true);
  assert.equal(call("korea_unemployment_benefit", { avgDailyWage: 50000, insuredYears: 2 }).structuredContent.result.daily, 68480);
  assert.equal(call("korea_age", { birthDate: "2000-12-21", asOf: "2026-12-20" }).structuredContent.result.man, 25);
  assert.equal(call("korea_health_insurance_dependent", { relation: "parent", income: { pension: 25000000 }, propertyTaxBase: 0 }).structuredContent.result.eligible, false);
  const rates = call("korea_rates", {}).structuredContent.result;
  assert.equal(rates.minimumWage.hourly, 10700);
  assert.equal(rates.incomeTax.brackets.at(-1)[0], "Infinity");
});

test("MCP 잘못된 입력은 isError로 돌려준다", () => {
  assert.equal(call("korea_net_salary", {}).isError, true);
  assert.equal(call("korea_net_salary", { annualSalary: "3600만" }).isError, true);
  assert.equal(call("korea_net_salary", { annualSalary: -1 }).isError, true);
  assert.equal(call("korea_age", { birthDate: "2026-02-30" }).isError, true);
  assert.equal(call("korea_severance_pay", { startDate: "2026-01-01", endDate: "2025-01-01", last3MonthsWages: 1 }).isError, true);
  assert.equal(call("korea_health_insurance_dependent", { relation: "friend", propertyTaxBase: 0 }).isError, true);
  assert.equal(handle({ jsonrpc: "2.0", id: 9, method: "tools/call", params: { name: "x" } }).error.code, -32602);
});

test("MCP stdio로 실제 왕복", async () => {
  const p = spawn(process.execPath, [fileURLToPath(new URL("../mcp/server.mjs", import.meta.url))]);
  const lines = [];
  let buf = "";
  const done = new Promise((res) => p.stdout.on("data", (d) => {
    buf += d;
    const parts = buf.split("\n"); buf = parts.pop();
    lines.push(...parts.filter(Boolean).map((l) => JSON.parse(l)));
    if (lines.length >= 2) res();
  }));
  p.stdin.write(JSON.stringify({ jsonrpc: "2.0", id: 1, method: "initialize", params: { protocolVersion: "2025-11-25", capabilities: {}, clientInfo: { name: "t", version: "0" } } }) + "\n");
  p.stdin.write(JSON.stringify({ jsonrpc: "2.0", method: "notifications/initialized" }) + "\n");
  p.stdin.write(JSON.stringify({ jsonrpc: "2.0", id: 2, method: "tools/call", params: { name: "korea_part_time_pay", arguments: { hourly: 12000, weeklyHours: 20 } } }) + "\n");
  await done;
  p.kill();
  assert.equal(lines[0].id, 1);
  assert.equal(lines[1].id, 2);
  assert.equal(lines[1].result.structuredContent.result.weeklyHoliday, 48000);
});

test("MCP 새 도구 4개는 사이트 계산과 같다", async () => {
  const { yearEndTax } = await import("../site/assets/js/calc/yearend.js");
  const { socialInsurance } = await import("../site/assets/js/calc/insurance.js");
  const { parentalLeavePay } = await import("../site/assets/js/calc/parental.js");
  const y = call("korea_year_end_tax", { gross: 45000000, prepaidTax: 1500000, credit: 15000000 });
  assert.deepEqual(y.structuredContent.result, yearEndTax({ gross: 45000000, prepaidTax: 1500000, credit: 15000000 }));
  assert.ok(y.structuredContent.sources.yearEnd.source);
  const s = call("korea_social_insurance", { monthlyPay: 3000000, companySize: "over1000" });
  assert.deepEqual(s.structuredContent.result, socialInsurance({ monthlyPay: 3000000, companySize: "over1000" }));
  assert.equal(call("korea_social_insurance", { monthlyPay: 1, companySize: "huge" }).isError, true);
  const p = call("korea_parental_leave_pay", { monthlyWage: 3000000, months: 12 });
  assert.equal(p.structuredContent.result.total, parentalLeavePay({ monthlyWage: 3000000, months: 12 }).total);
  assert.equal(call("korea_parental_leave_pay", { monthlyWage: 3000000, months: 19 }).isError, true);
  const l = call("korea_annual_leave", { startDate: "2025-01-01", asOf: "2026-01-01", leaving: true });
  assert.equal(l.structuredContent.result.total, 11);
  assert.equal(call("korea_annual_leave", { startDate: "2026-01-01", asOf: "2025-01-01" }).isError, true);
});

test("MCP 프리랜서 3.3% 환급 도구는 사이트 계산과 같다", async () => {
  const { freelancerRefund } = await import("../site/assets/js/calc/freelancer.js");
  const f = call("korea_freelancer_tax_refund", { income: 30000000, code: "940926", dependents: 1 });
  assert.deepEqual(f.structuredContent.result, freelancerRefund({ income: 30000000, code: "940926", dependents: 1 }));
  assert.ok(f.structuredContent.sources.freelancer.source);
  assert.equal(call("korea_freelancer_tax_refund", { income: 30000000, code: "123456" }).isError, true);
  const y = call("korea_year_end_tax", { gross: 50000000, education: 3000000, donation: 500000 });
  assert.equal(y.structuredContent.result.educationCredit, 450000);
});

test("manifest 도구 목록은 서버 도구와 같다", async () => {
  const { readFileSync } = await import("node:fs");
  const m = JSON.parse(readFileSync(new URL("../mcp/manifest.json", import.meta.url)));
  assert.deepEqual(m.tools.map((t) => t.name), TOOLS.map((t) => t.name));
});

test("MCP 프리랜서 원천징수: 지급일로 2.2% 판정, 잘못된 날짜·직종은 오류", () => {
  const r = call("korea_freelancer_withholding", { amount: 3000000, payDate: "2027-01-10" });
  assert.equal(r.structuredContent.result.net, 2934000);
  assert.match(r.structuredContent.sources.withholding.source, /22151/);
  assert.equal(call("korea_freelancer_withholding", { amount: 3000000, payDate: "2027-02-30" }).isError, true);
  assert.equal(call("korea_freelancer_withholding", { amount: 3000000, payDate: "2027-01-10", job: "x" }).isError, true);
});

test("MCP manifest 도구 목록이 서버와 같다", async () => {
  const { readFileSync } = await import("node:fs");
  const m = JSON.parse(readFileSync(new URL("../mcp/manifest.json", import.meta.url), "utf8"));
  assert.deepEqual(m.tools.map((t) => t.name), TOOLS.map((t) => t.name));
});
