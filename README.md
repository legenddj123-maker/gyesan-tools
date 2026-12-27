# 계산해봄

2027년 기준 무료 생활 돈 계산기 사이트. AI(Claude + Gemini 교차 검수)가 매주 도구를 추가하고 요율을 점검한다. 운영 지시는 `CLAUDE.md`.

```
node --test          # 계산 로직 테스트
python3 build.py     # dist/ 생성
```

## AI 에이전트용 MCP 서버

<!-- mcp-name: io.github.legenddj123-maker/gyesan-tools -->

```
claude mcp add gyesan -- npx -y github:legenddj123-maker/gyesan-tools
```

사이트와 같은 계산 모듈을 MCP 도구 13개로 공개한다(`mcp/server.mjs`, 의존성 없음, 로컬 실행). 안내: https://legenddj123-maker.github.io/gyesan-tools/mcp/
