# 계산해봄 앱 (AI 앱 공장 1호)

사이트와 같은 계산 모듈(`../site/assets/js/calc`)을 쓰는 Expo(React Native) 앱. 아이폰·안드로이드를 한 코드로 만든다.

- 계산 모듈은 `npm run sync`로 `src/calc/`에 복사한다. 원본과 다르면 루트 `node --test`(tests/app.test.mjs)가 실패한다.
- 화면: `App.js`(홈·이동), `src/screens/*`. 입력값은 기기 안에서만 계산한다(권한 없음, 네트워크 호출 없음).
- 확인: `npx expo export --platform web` 후 Playwright로 결과 확인. 스크린샷은 `store/screenshots/`.
- 출시: GitHub Actions `App release` 워크플로를 dispatch하면 Expo 클라우드에서 빌드하고 스토어에 제출한다.
- 스토어 문구: `store/listing.md`.

## 사람이 처음 한 번만 할 일

| 순서 | 할 일 | 어디서 | 비용 |
| --- | --- | --- | --- |
| 1 | Expo 계정 만들고 액세스 토큰 발급 → 저장소 Secret `EXPO_TOKEN`에 넣기 | expo.dev → Account settings → Access tokens / GitHub 저장소 Settings → Secrets and variables → Actions | 무료 |
| 2 | 애플 개발자 프로그램 가입(개인) | developer.apple.com/programs/enroll | 연 99달러 |
| 3 | App Store Connect에서 새 앱 만들기(번들 ID `io.github.legenddj123maker.gyesan`, 이름은 listing.md) → 앱 정보의 'Apple ID' 숫자를 Claude에게 알려주기 | appstoreconnect.apple.com | |
| 4 | App Store Connect API 키 만들기(역할 App Manager) → .p8 파일을 Expo 대시보드의 앱 Credentials(iOS)에 업로드 | App Store Connect → 사용자 및 액세스 → 통합 | |
| 5 | 구글 플레이 개발자 계정(개인) 가입·신원 확인 | play.google.com/console/signup | 25달러(1회) |
| 6 | Play Console에서 앱 만들기, 패키지 이름 `io.github.legenddj123maker.gyesan` | Play Console | |
| 7 | 서비스 계정 키(JSON) 만들고 Play Console 사용자로 초대(출시 권한) → 저장소 Secret `GOOGLE_PLAY_SA_JSON`에 JSON 전체 붙여넣기 | Google Cloud 콘솔 / Play Console → 사용자 및 권한 | 무료 |
| 8 | 비공개 테스트에 테스터 12명 등록(지인 Gmail), 14일 유지 | Play Console → 테스트 → 비공개 테스트 | |
| 9 | Play Console의 설문(데이터 보안, 콘텐츠 등급, 타겟층, 금융 기능 선언) 입력. 답은 store/listing.md에 있음 | Play Console → 앱 콘텐츠 | |

참고
- 구글 개인 개발자 계정은 앱으로 수익이 생기면 이름과 주소가 스토어에 공개된다.
- 처음 iOS 빌드 때 배포 인증서를 만드는 과정에서 애플 로그인이 한 번 필요할 수 있다. 그때는 클라우드 환경의 네트워크 허용 목록에 `api.expo.dev`를 넣어 주면 Claude가 여기서 처리하거나, 본인 PC에서 `cd app && npx eas-cli@latest build -p ios` 한 번 실행하면 된다(확인 필요).

## 그다음은 자동
`gh api -X POST repos/legenddj123-maker/gyesan-tools/actions/workflows/app-release.yml/dispatches -f ref=main -f inputs[platform]=all`
→ 테스트 → 빌드 → 제출(안드로이드는 내부 테스트 트랙). 심사 통과 후 정식 출시 전환과 업데이트도 같은 워크플로로 한다.

## 다음 단계(계정이 생긴 뒤)
- 애드몹 광고: 애드몹 계정과 앱 ID가 생기면 광고 SDK를 넣고, 개인정보처리방침과 스토어 '광고 포함'을 먼저 고친다.
- 앱 공장 2호부터는 매주 실행 순서에 '앱 아이디어 조사 → 제작 → 제출'을 붙인다.
