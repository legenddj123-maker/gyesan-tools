#!/usr/bin/env bash
# MCP 번들(.mcpb) 만들기: manifest + 서버 + 계산 모듈만 담는다. 사용법: scripts/build_mcpb.sh [출력 디렉터리]
set -euo pipefail
cd "$(dirname "$0")/.."
OUT="${1:-dist-mcp}"
STAGE="$(mktemp -d)"
mkdir -p "$STAGE/mcp" "$STAGE/site/assets/js/calc" "$OUT"
cp mcp/manifest.json "$STAGE/manifest.json"
cp mcp/server.mjs "$STAGE/mcp/"
cp site/assets/js/calc/*.js "$STAGE/site/assets/js/calc/"
printf '{"name":"gyesan-tools","type":"module","private":true}\n' > "$STAGE/package.json"
npx -y @anthropic-ai/mcpb@2.1.2 validate "$STAGE/manifest.json"
npx -y @anthropic-ai/mcpb@2.1.2 pack "$STAGE" "$OUT/gyesan-tools.mcpb"
rm -rf "$STAGE"
