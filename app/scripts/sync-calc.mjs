// 사이트와 같은 계산 모듈을 앱으로 복사한다. 계산 로직의 원본은 ../site/assets/js/calc 하나뿐이다.
// --check 를 주면 복사본이 원본과 다를 때 실패한다(테스트·CI용).
import { readdirSync, readFileSync, writeFileSync, mkdirSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
const here = dirname(fileURLToPath(import.meta.url));
const from = join(here, "../../site/assets/js/calc");
const to = join(here, "../src/calc");
const check = process.argv.includes("--check");
mkdirSync(to, { recursive: true });
let stale = [];
for (const f of readdirSync(from).filter((f) => f.endsWith(".js"))) {
  const src = readFileSync(join(from, f), "utf8");
  const dst = join(to, f);
  if (existsSync(dst) && readFileSync(dst, "utf8") === src) continue;
  if (check) stale.push(f); else writeFileSync(dst, src);
}
if (check && stale.length) { console.error("앱 계산 모듈이 원본과 다름:", stale.join(", "), "→ npm run sync"); process.exit(1); }
console.log(check ? "계산 모듈 동일" : "계산 모듈 동기화 완료");
