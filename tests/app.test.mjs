// 앱(app/)이 쓰는 계산 모듈 복사본이 사이트 원본과 같은지 확인한다. 다르면 `cd app && npm run sync`.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync, existsSync } from "node:fs";
const from = new URL("../site/assets/js/calc/", import.meta.url);
const to = new URL("../app/src/calc/", import.meta.url);
test("앱 계산 모듈이 사이트 원본과 같다", { skip: !existsSync(to) }, () => {
  for (const f of readdirSync(from).filter((f) => f.endsWith(".js"))) {
    assert.equal(readFileSync(new URL(f, to), "utf8"), readFileSync(new URL(f, from), "utf8"), `app/src/calc/${f} 가 다름 → cd app && npm run sync`);
  }
});
