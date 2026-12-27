# 계산해봄 (무료 계산기 사이트, 광고 수익)

AI가 운영하는 무료 생활 돈 계산기 사이트다. 수익은 광고(애드센스)다. 사용자의 컨셉은 "초기에만 사람이 조금 개입하고 100% 자동", 우선순위는 **수익성 최우선, 그다음 블루오션**이다. 사람 몫과 자동화 진행 상황은 `AUTOMATION.md`에 있다.

## 구조

- `site/assets/js/calc/*.js`: 계산 로직(ES 모듈). 브라우저와 테스트가 같은 파일을 쓴다.
- `site/assets/js/calc/rates.js`: **모든 요율·기준 금액의 유일한 위치.** 값마다 source(출처), 기준일, status(확정/정부안)를 둔다.
- `site/tools/<slug>/page.html`: 계산기 폼, 결과, 고유 설명 본문. `<!--AD-->` 자리에 광고가 들어간다.
- `tools.json`: 도구 목록(제목, 설명, FAQ, 출처 키). 홈, sitemap, JSON-LD가 여기서 만들어진다. `category`는 상단 메뉴 탭이 된다. 새 도구는 `build.py`의 `CATEGORIES`(월급·세금, 알바·근로, 퇴직·실업, 생활·가족) 중 하나를 쓰고, 정말 맞는 곳이 없을 때만 `CATEGORIES`에 탭과 설명을 추가한다(탭은 5개 이하). 메뉴 이름은 h1에서 연도·괄호를 뺀 이름이며, 어색하면 `menu` 필드로 지정한다.
- `build.py` → `dist/`. `main`에 push하면 GitHub Actions가 테스트, 빌드 후 GitHub Pages에 배포한다.
- `site.json`: 사이트 주소, 애드센스 ID, 검색엔진 인증 코드. 사람이 값을 주면 여기만 바꾸면 된다.
- `mcp/server.mjs`: 같은 계산 모듈을 AI 에이전트용 MCP 도구로 공개하는 서버(의존성 없음). `mcp/manifest.json`·`mcp/server.json`은 배포용. `v*` 태그를 push하면 `.github/workflows/publish-mcp.yml`이 테스트, `.mcpb` 번들, GitHub Release, 공식 MCP Registry 등록까지 자동으로 한다. 안내 페이지는 `/mcp/`.
- 요율 데이터 API: `build.py`가 `rates.js`를 `/api/rates.json`(+ 안내 페이지 `/api/`)으로 내보낸다. 요율을 고치면 자동으로 따라간다.
- `app/`: 계산해봄 모바일 앱(Expo, AI 앱 공장 1호). `app/src/calc/`는 사이트 계산 모듈의 복사본이라 **`rates.js`나 계산 모듈을 고치면 `cd app && npm run sync`** 를 같이 한다(안 하면 `tests/app.test.mjs`가 실패). 출시는 `App release` 워크플로 dispatch. 사람 몫과 순서는 `app/README.md`.
- `backlog.md`: 만들 도구 후보와 우선순위. `ledger.md`: 주간 실행 기록.

## 주간 실행 순서 (매주 자동 실행)

매번 끝까지 진행하고 `main`에 직접 커밋·푸시한다(이 저장소는 `claude/` 브랜치 규칙 대신 `main` 직접 커밋을 허용).

1. **요율 점검:** `python3 scripts/law_check.py`(법령 원문 대조)와 `--upcoming`(최근 공포된 개정)을 먼저 돌리고, `rates.js`의 각 값을 웹 검색으로 다시 확인한다. 바뀐 값은 출처·기준일과 함께 고치고, 정부안이 확정되면 status를 바꾼다. `checkedAt`을 오늘 날짜로.
2. **새 도구 1개:** `backlog.md`에서 우선순위가 가장 높은 항목을 고른다. 고르기 전에 검색 수요와 경쟁을 짧게 조사해 순위를 갱신한다(시기성: 1~2월 연말정산, 5월 종합소득세, 7월 최저임금 결정, 11월 피부양자 재판정 등을 앞질러 준비). 계산 로직 + 테스트 + page.html + tools.json 항목을 만든다.
3. **개선 1개:** 기존 도구 중 하나를 골라 고친다(정확도, 입력 편의, 본문 설명 보강, 내부 링크). 검색 콘솔 데이터가 연결되면(AUTOMATION.md 참고) 노출은 많은데 클릭이 적은 페이지를 우선한다.
4. **검수:** `node --test` 전부 통과. Claude가 `REVIEW.md` 기준으로 직접 검수하고, `python3 scripts/gemini_review.py <slug>`로 Gemini 검수. 둘 다 PASS가 될 때까지 고친다(최대 3회, 넘기면 보류). Gemini의 법령 지적은 출처로 확인한 뒤에만 반영한다(지어낸 조문을 말할 때가 있다).
5. **MCP 반영:** 새 도구는 `mcp/server.mjs`의 `TOOLS`에 추가하고(테스트 포함) `mcp/manifest.json`의 tools 목록도 맞춘다. 요율이 바뀌었거나 도구가 추가된 주에는 main 푸시 후 MCP 배포판을 갱신한다: `gh api -X POST repos/legenddj123-maker/gyesan-tools/actions/workflows/publish-mcp.yml/dispatches -f ref=main -f "inputs[version]=X.Y.Z"` (마지막 릴리스에서 minor 올림. 이 환경에서는 태그 push가 막혀 있어 dispatch를 쓴다).
6. **빌드·확인:** `python3 build.py` 후 Playwright로 새 페이지가 에러 없이 결과를 보여 주는지 확인.
7. **기록·배포:** `ledger.md`에 한 줄(날짜, 추가/개선한 도구, 두 검수 점수). `main`에 커밋·푸시하면 자동 배포된다.
8. **검색 노출 점검:** `seo/keywords.md`의 각 도구 대표 검색어를 웹 검색해서 우리 사이트가 결과에 보이는지 확인하고 `seo/rank-log.md`에 날짜별로 적는다(보이지 않으면 '미노출'). 서치 콘솔 API가 연결되면 그 데이터를 우선한다. 노출이 약한 도구는 다음 주 '개선 1개' 후보로 backlog에 적는다.
9. **홍보 글 초안:** 이번 주 추가·개선한 도구로 사람이 직접 올릴 홍보 글 초안 2개를 `promo/<YYYY-Www>.md`에 쓴다(예: 블로그·카페용 정보 글 1개, 짧은 SNS용 1개). 광고처럼 보이지 않게 실제 정보(바뀐 숫자, 계산 예시)를 앞에 두고 링크는 끝에 하나만. 같은 파일을 프로젝트 파일 `/mnt/project-files/계산해봄/홍보/`에도 복사한다. **AI가 커뮤니티·SNS에 직접 올리지 않는다**(스팸 차단 위험, 계정은 사람 몫).
10. **자동화 과제:** `AUTOMATION.md`에서 사람 몫을 줄일 항목 하나를 조사하고 표를 갱신한다.
11. **보고:** 이번 주 추가·개선 내용, 검수 점수, 검색 노출 변화, 홍보 초안 위치, 사람이 할 일(있으면)을 5줄 이내 한국어로 프로젝트에 알린다.

## 규칙

- Gemini(무료 등급, 입력이 학습에 쓰일 수 있음)에는 사이트 코드와 공개 문구만 보낸다. 사용자 개인정보, 계정 정보는 보내지 않는다.
- 법·세금·요율 숫자에는 출처와 기준일을 단다. 확정 전 숫자는 '정부안'으로 표시한다.
- 입력값은 브라우저에서만 계산한다. 서버 전송, 개인정보 수집 금지.
- 얇은 페이지 대량 생산 금지(애드센스 '확장된 콘텐츠 악용' 정책). 도구마다 실제로 계산이 되고 300자 이상 고유 설명과 FAQ가 있어야 한다.
- 애드센스·검색 콘솔·도메인 계정 조작, 결제는 하지 않는다. 사람 몫이다.
