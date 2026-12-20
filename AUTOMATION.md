# 100% 자동화 과제

매주 실행 끝에 이 목록에서 하나를 조사하거나 진행하고 결과를 적는다.

| 사람이 하는 일 | 현재 | 자동화 방법 후보 | 상태 |
| --- | --- | --- | --- |
| 도메인 구매·연결 (연 1회 결제) | 사용자 | 결제는 본인 몫. 연결(CNAME)은 site.json의 base_url만 바꾸면 빌드가 처리 | 사용자 1회 |
| 애드센스 가입·사이트 승인 | 사용자 | 본인 인증·정산 계좌라 자동화 대상 아님. 승인 후 게시자 ID만 site.json에 넣으면 광고 자동 삽입 | 사용자 1회 |
| 구글 서치 콘솔·네이버 서치어드바이저 등록 | 2026-12-19 구글(URL 접두어)·네이버(루트 저장소 legenddj123-maker.github.io로 호스트 인증) 인증 완료, 사이트맵 제출 완료(사용자) | 코드는 AI가 site.json에 넣어 메타 태그로 삽입. 이후 sitemap 제출은 서치 콘솔 API로 자동화 가능(서비스 계정 키를 Network secret으로) | 등록 완료, 서치 콘솔 API 연결은 조사 필요 |
| 홍보 글 게시 | 사용자 (AI가 매주 초안 2개 작성, promo/) | 커뮤니티·SNS 자동 게시는 스팸 차단 위험이 커서 하지 않음. 네이버 블로그 등 공식 API가 있는 채널은 추후 조사 | 초안 자동화 완료 |
| 트래픽·수익 확인 | 사용자 | 2026-12-20 조사·구현: `scripts/gsc_report.py`가 서비스 계정 JSON 키로 토큰을 받아(openssl 서명, 의존성 없음) Search Console API에서 페이지별 노출·클릭·CTR·순위를 뽑고 '노출 많고 CTR 낮은' 페이지를 개선 1순위로 고른다. 토큰이 1시간마다 바뀌어 Network secret(고정 헤더)로는 안 되고 환경 변수가 필요. 사람 1회: ① Google Cloud에서 Search Console API 사용 설정, 서비스 계정·JSON 키 발급 ② 서치 콘솔 속성 > 사용자 및 권한에 서비스 계정 이메일을 '제한된 사용자'로 추가 ③ 클라우드 환경 변수 `GSC_SA_KEY`에 키 JSON, 네트워크 허용에 oauth2.googleapis.com·searchconsole.googleapis.com 추가. 애드센스 Management API(수익)는 OAuth 사용자 동의가 필요해 다음 과제로 | 스크립트 준비 완료, 사람 1회 설정 대기 |
| 법령 원문 확인 | AI가 언론·블로그 2차 자료로 확인 | 환경 네트워크 허용 목록에 www.law.go.kr 추가하면 법령 원문(별표 포함) 직접 대조 | 사용자 승인 필요 |
| MCP 서버 배포·디렉터리 등록 | 자동 (2026-12-20 구축) | v* 태그 push → Actions가 .mcpb 번들, GitHub Release, 공식 MCP Registry 등록(GitHub OIDC라 키 불필요). 다른 디렉터리(Smithery 등)는 공식 레지스트리를 긁어 가는 곳이 많아 추가 작업 없음, 필요시 조사 | 자동 |
| 요율 데이터 배포(에이전트·개발자용) | 자동 (2026-12-20 구축) | build.py가 rates.js를 /api/rates.json으로 내보내 main 푸시 때 GitHub Pages로 같이 배포. 서버·키 없음 | 자동 |
