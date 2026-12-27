#!/usr/bin/env python3
"""법령 원문 점검기: rates.js 의 핵심 숫자가 국가법령정보센터(law.go.kr) 조문과 같은지 확인한다.

사용법: python3 scripts/law_check.py            조문 문구 대조
        python3 scripts/law_check.py --upcoming   최근 60일 안에 공포된 판(시행 예정 포함)만 표시. 새 요율 발견용
        python3 scripts/law_check.py --show 소득세법 129   조문 원문 출력
조문에 기대 문구가 없으면 '확인 필요'로 표시하고 종료 코드 1을 낸다(법이 바뀌었거나 조문 번호가 옮겨진 경우).
law.go.kr 은 연결을 가끔 끊으므로 한 번에 하나씩, 끊기면 다시 시도한다.
"""
import datetime, html, re, sys, time, urllib.error, urllib.parse, urllib.request

LAW = "https://www.law.go.kr/LSW/"
BOHEOM = "고용보험 및 산업재해보상보험의 보험료징수 등에 관한 법률 시행령"
TODAY = datetime.date.today()
NEW_YEAR = TODAY >= datetime.date(2027, 1, 1)  # 조문은 시행 중인 판만 보이므로 시행일 전후로 기대 문구가 다르다
# 소득세법 제55조 세율표는 원문이 그림이라 문구 대조에서 뺐다.
# (rates.js 항목, 법령, 조문, 있어야 하는 문구)
WATCH = [
    ("employment, employerInsurance", BOHEOM, "12", ["1천분의 18", "1만분의 25", "1만분의 45", "1만분의 65", "1만분의 85"]),
    ("unemployment.dailyCap", "고용보험법 시행령", "68", ["11만3500원"]),
    ("parentalLeave", "고용보험법 시행령", "95", ["250만원", "200만원", "160만원", "70만원"]),
    ("health.employeeRate", "국민건강보험법 시행령", "44", ["1만분의 719"]),
    ("longTermCare", "노인장기요양보험법 시행령", "4", ["100만분의 9,994" if NEW_YEAR else "100만분의 9,448"]),
    ("withholding", "소득세법", "129", ["원천징수대상 사업소득에 대해서는 100분의 " + ("2" if NEW_YEAR else "3")]),
    ("withholding(소액부징수)", "소득세법", "86", ["1천원 미만"]),
    ("yearEnd.childCredit", "소득세법", "59의2", ["25만원", "55만원", "40만원"]),
    ("yearEnd.rent", "조세특례제한법", "95의2", ["100분의 15", "100분의 17"]),
    ("annualLeave", "근로기준법", "60", ["15일", "25일"]),
]


def fetch(url):
    for i in range(6):
        try:
            req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"})
            with urllib.request.urlopen(req, timeout=25) as r:
                return r.read().decode("utf-8", "replace")
        except (urllib.error.URLError, OSError) as e:
            err = e
            time.sleep(1 + i)
    raise RuntimeError(f"law.go.kr 연결 실패: {err}")


def text(page):
    page = re.sub(r"<script.*?</script>|<style.*?</style>", "", page, flags=re.S)
    return re.sub(r"\s*\n\s*", "\n", html.unescape(re.sub(r"<[^>]+>", "\n", page))).strip()


def article_page(law, jo):
    main, _, sub = jo.partition("의")
    q = urllib.parse.urlencode({"lsNm": law, "joNo": f"{int(main):04d}{int(sub or 0):02d}", "mode": 2})
    return fetch(LAW + "lsLinkProc.do?" + q)


def article(law, jo):
    """'59의2' -> 조문 본문 텍스트(현재 시행 중인 판)."""
    t = text(article_page(law, jo))
    return t[t.find("조문연혁") + 5:] if "조문연혁" in t else t


def upcoming(law, jo):
    """연혁에서 최근 60일 안에 공포된 판. 시행 전인 개정도 여기서 보인다."""
    m = re.search(r'id="lnkLsId" value="(\d+)"', article_page(law, jo))
    if not m:
        raise RuntimeError("법령 ID를 찾지 못함")
    t = text(fetch(LAW + "lsHstListR.do?" + urllib.parse.urlencode({"lsId": m.group(1), "chrClsCd": "010202"})))
    vers = re.findall(r"\[시행[^\]]*\]\s*\[[^\]]*?(\d{4})\.\s*(\d+)\.\s*(\d+)\.,[^\]]*\]", t)
    if not vers:
        raise RuntimeError("연혁을 읽지 못함")
    return [m.group(0) for m in re.finditer(r"\[시행[^\]]*\]\s*\[[^\]]*?(\d{4})\.\s*(\d+)\.\s*(\d+)\.,[^\]]*\]", t)
            if datetime.date(*map(int, m.groups())) >= TODAY - datetime.timedelta(days=60)]


def main():
    if sys.argv[1:2] == ["--upcoming"]:
        fail = 0
        for law, jo in {law: jo for _, law, jo, _ in WATCH}.items():
            try:
                v = upcoming(law, jo)
                print(f"{law}: " + (" / ".join(v) if v else "최근 60일 공포 없음"))
            except RuntimeError as e:
                print(f"[실패] {law}: {e}"); fail = 1
        return fail
    if len(sys.argv) >= 4 and sys.argv[1] == "--show":
        print(article(sys.argv[2], sys.argv[3]))
        return 0
    bad = 0
    recent = TODAY - datetime.timedelta(days=60)
    for key, law, jo, expect in WATCH:
        try:
            t = article(law, jo)
        except RuntimeError as e:
            print(f"[연결 실패] {key}: {law} 제{jo}조 ({e})"); bad += 1; continue
        flat = re.sub(r"\s+", "", t)
        miss = [x for x in expect if re.sub(r"\s+", "", x) not in flat]
        ver = re.search(r"\[시행[^\]]*\]\s*\[[^\]]*\]", t)
        ver = ver.group(0) if ver else "판 정보 없음"
        d = re.search(r"호,\s*(\d{4})\.\s*(\d+)\.\s*(\d+)", ver)
        new = " <최근 60일 안에 공포>" if d and datetime.date(*map(int, d.groups())) >= recent else ""
        print(f"[{'확인 필요' if miss else '일치'}] {key}: {law} 제{jo}조 {ver}{new}" + (f"\n    없는 문구: {miss}" if miss else ""))
        bad += bool(miss)
    return 1 if bad else 0


if __name__ == "__main__":
    sys.exit(main())
