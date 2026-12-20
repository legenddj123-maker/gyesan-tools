#!/usr/bin/env python3
"""구글 서치 콘솔 검색 실적 리포트 (주간 실행 '개선 1개' 고르기용).

서비스 계정 JSON 키로 액세스 토큰을 받아 Search Console API의 searchAnalytics.query를 부른다.
페이지별 노출·클릭·CTR·평균 순위를 출력하고, 노출은 많은데 CTR이 낮은 페이지를 개선 후보로 표시한다.

준비(사람 1회, AUTOMATION.md 참고):
  1. Google Cloud 프로젝트에서 Search Console API 사용 설정, 서비스 계정 만들고 JSON 키 발급
  2. 서치 콘솔 속성 설정 > 사용자 및 권한에 서비스 계정 이메일을 '제한된 사용자'로 추가
  3. 클라우드 환경 변수 GSC_SA_KEY 에 JSON 키 내용 전체, 네트워크 허용에 oauth2.googleapis.com, searchconsole.googleapis.com
사용법: python3 scripts/gsc_report.py [일수=28]
의존성 없음(서명은 openssl CLI). 키는 화면·파일에 남기지 않는다.
"""
import base64, json, os, pathlib, subprocess, sys, tempfile, time, urllib.parse, urllib.request

ROOT = pathlib.Path(__file__).resolve().parent.parent
SCOPE = "https://www.googleapis.com/auth/webmasters.readonly"


def b64(b):
    return base64.urlsafe_b64encode(b).rstrip(b"=").decode()


def access_token(sa):
    now = int(time.time())
    head = b64(json.dumps({"alg": "RS256", "typ": "JWT"}).encode())
    claim = b64(json.dumps({"iss": sa["client_email"], "scope": SCOPE, "aud": sa["token_uri"], "iat": now, "exp": now + 3600}).encode())
    unsigned = f"{head}.{claim}".encode()
    with tempfile.NamedTemporaryFile("w", delete=True) as kf:
        os.chmod(kf.name, 0o600)
        kf.write(sa["private_key"]); kf.flush()
        sig = subprocess.run(["openssl", "dgst", "-sha256", "-sign", kf.name], input=unsigned, capture_output=True, check=True).stdout
    body = urllib.parse.urlencode({"grant_type": "urn:ietf:params:oauth:grant-type:jwt-bearer", "assertion": f"{head}.{claim}.{b64(sig)}"}).encode()
    with urllib.request.urlopen(urllib.request.Request(sa["token_uri"], data=body), timeout=30) as r:
        return json.load(r)["access_token"]


def query(token, site, days):
    end = time.strftime("%Y-%m-%d", time.gmtime(time.time() - 2 * 86400))  # 최근 2일은 아직 집계 전
    start = time.strftime("%Y-%m-%d", time.gmtime(time.time() - (days + 2) * 86400))
    url = f"https://searchconsole.googleapis.com/webmasters/v3/sites/{urllib.parse.quote(site, safe='')}/searchAnalytics/query"
    body = json.dumps({"startDate": start, "endDate": end, "dimensions": ["page"], "rowLimit": 500}).encode()
    req = urllib.request.Request(url, data=body, method="POST")
    req.add_header("Authorization", f"Bearer {token}"); req.add_header("Content-Type", "application/json")
    with urllib.request.urlopen(req, timeout=60) as r:
        return start, end, json.load(r).get("rows", [])


def main():
    raw = os.environ.get("GSC_SA_KEY")
    if not raw:
        sys.exit("GSC_SA_KEY 환경 변수가 없어요. AUTOMATION.md의 서치 콘솔 API 항목을 보세요.")
    days = int(sys.argv[1]) if len(sys.argv) > 1 else 28
    site = json.loads((ROOT / "site.json").read_text(encoding="utf-8"))["base_url"].rstrip("/") + "/"  # URL 접두어 속성은 끝에 / 가 붙는다
    start, end, rows = query(access_token(json.loads(raw)), site, days)
    print(f"# 서치 콘솔 {start} ~ {end} ({site})\n")
    print("| 페이지 | 노출 | 클릭 | CTR | 평균 순위 |\n| --- | --- | --- | --- | --- |")
    for r in sorted(rows, key=lambda r: -r["impressions"]):
        print(f"| {r['keys'][0].replace(site, '/')} | {r['impressions']} | {r['clicks']} | {r['ctr']:.1%} | {r['position']:.1f} |")
    cands = [r for r in rows if r["impressions"] >= 100 and r["ctr"] < 0.02]
    if cands:
        best = max(cands, key=lambda r: r["impressions"])
        print(f"\n개선 1순위(노출 많고 CTR 2% 미만): {best['keys'][0]}")


if __name__ == "__main__":
    main()
