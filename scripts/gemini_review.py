#!/usr/bin/env python3
"""Gemini 교차 검수기 (계산기 사이트용).

계산기 하나(또는 전체)의 계산 코드, 요율, 페이지 문구를 Gemini에 보내 PASS/FAIL을 JSON으로 받는다.
사용법: python3 scripts/gemini_review.py [slug ...]   (생략하면 전체)
키: 클라우드 환경의 Network secret이 x-goog-api-key 헤더를 채운다. 로컬에서는 GEMINI_API_KEY.
주의: 무료 등급은 입력이 Google 학습에 쓰일 수 있다. 사이트 코드와 공개 문구만 보낸다. 사용자 개인정보·계정 정보 금지.
"""
import json, os, pathlib, sys, time, urllib.error, urllib.request

ROOT = pathlib.Path(__file__).resolve().parent.parent
RUBRIC = (ROOT / "REVIEW.md").read_text(encoding="utf-8")
CALC_OF = {
    "salary": ["salary.js"], "weekly-holiday-pay": ["parttime.js"], "severance": ["severance.js"],
    "unemployment": ["unemployment.js"], "age": ["age.js"], "health-insurance-dependent": ["dependent.js"],
}


def collect(slugs):
    tools = {t["slug"]: t for t in json.loads((ROOT / "tools.json").read_text(encoding="utf-8"))}
    parts = ["# rates.js\n" + (ROOT / "site/assets/js/calc/rates.js").read_text(encoding="utf-8")]
    for s in slugs:
        t = tools[s]
        parts.append(f"# 도구 메타 {s}\n" + json.dumps(t, ensure_ascii=False, indent=1))
        parts.append(f"# 페이지 {s}\n" + (ROOT / "site/tools" / s / "page.html").read_text(encoding="utf-8"))
        for f in t.get("calc", CALC_OF.get(s, [])):
            parts.append(f"# 계산 코드 {f}\n" + (ROOT / "site/assets/js/calc" / f).read_text(encoding="utf-8"))
    return "\n\n".join(parts)[:400_000]


def call(model, prompt):
    url = f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent"
    body = {"contents": [{"parts": [{"text": prompt}]}],
            "generationConfig": {"responseMimeType": "application/json", "temperature": 0.2}}
    req = urllib.request.Request(url, data=json.dumps(body).encode(), method="POST")
    req.add_header("Content-Type", "application/json")
    req.add_header("x-goog-api-key", os.environ.get("GEMINI_API_KEY", "placeholder-replaced-by-proxy"))
    with urllib.request.urlopen(req, timeout=480) as r:
        data = json.load(r)
    return data["candidates"][0]["content"]["parts"][0]["text"]


def main():
    args = sys.argv[1:]
    model = "gemini-flash-latest"
    if "--model" in args:
        i = args.index("--model"); model = args[i + 1]; del args[i:i + 2]
    slugs = args or [t["slug"] for t in json.loads((ROOT / "tools.json").read_text(encoding="utf-8"))]
    prompt = (
        "너는 한국 생활 금융 계산기 사이트의 독립 검수자다. 다른 AI(Claude)가 만든 계산기를 냉정하게 평가해라.\n"
        "목표는 사용자가 틀린 숫자를 믿게 되는 지점을 찾는 것이다. 계산 공식, 법·요율 숫자, 경계값 처리, 문구의 단정 표현을 "
        "구체적인 파일·함수·문장과 함께 지적해라. 네가 확실히 아는 사실만 지적하고, 2026~2027년 최신 수치가 불확실하면 '확인 필요'로 표시해라.\n\n"
        f"[검수 기준]\n{RUBRIC}\n\n"
        '[출력] JSON 하나만: {"results": [{"slug": "...", "score": 1~10 정수, "verdict": "PASS" 또는 "FAIL", '
        '"critical_issues": ["반드시 고칠 것"], "minor_issues": ["고치면 좋은 것"]}], "overall": "한 줄 평"}. '
        "8점 이상이고 critical_issues가 비어야 PASS.\n\n"
        f"[검수 대상]\n{collect(slugs)}"
    )
    models = [model, "gemini-3.5-flash"]
    out = None
    for attempt in range(6):
        m = models[0] if attempt < 3 else models[1]
        try:
            out = call(m, prompt); model = m; break
        except urllib.error.HTTPError as e:
            if e.code not in (429, 500, 503) or attempt == 5:
                raise
            print(f"[재시도] {m} {e.code}, {20 * (attempt + 1)}초 후", file=sys.stderr)
            time.sleep(20 * (attempt + 1))
    try:
        result = json.loads(out)
    except json.JSONDecodeError:
        result = {"raw": out}
    result["model"] = model
    print(json.dumps(result, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    sys.exit(main())
