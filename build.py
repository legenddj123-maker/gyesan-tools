#!/usr/bin/env python3
"""정적 사이트 빌더 (표준 라이브러리만 사용).

site/ 의 정적 파일을 dist/ 로 복사하고, tools.json 과 templates/layout.html 로
각 계산기 페이지, 홈, 소개, 개인정보처리방침, sitemap.xml, robots.txt, ads.txt 를 만든다.
사용법: python3 build.py
"""
import datetime, hashlib, html, json, pathlib, re, shutil, subprocess

ROOT = pathlib.Path(__file__).resolve().parent
SITE = json.loads((ROOT / "site.json").read_text(encoding="utf-8"))
TOOLS = json.loads((ROOT / "tools.json").read_text(encoding="utf-8"))
LAYOUT = (ROOT / "templates" / "layout.html").read_text(encoding="utf-8")
DIST = ROOT / "dist"
BASE = SITE["base_url"].rstrip("/") + "/"


def rates():
    """rates.js 의 출처 정보를 node 로 읽는다 (값을 한 곳에서만 관리하기 위해)."""
    out = subprocess.run(
        ["node", "--input-type=module", "-e",
         "import('./site/assets/js/calc/rates.js').then(m=>console.log(JSON.stringify(m.RATES)))"],
        cwd=ROOT, capture_output=True, text=True, check=True).stdout
    return json.loads(out)


RATES = rates()
# CSS 내용이 바뀌면 주소도 바뀌게(같은 날 두 번 배포해도 브라우저가 옛 CSS를 쓰지 않도록)
VERSION = hashlib.sha1((ROOT / "site" / "assets" / "style.css").read_bytes()).hexdigest()[:10]


def esc(s):
    return html.escape(s, quote=True)


# 상단 메뉴 탭 순서와 설명. tools.json 의 category 가 여기 없으면 맨 뒤에 자동으로 탭이 생긴다.
CATEGORIES = [
    ("월급·세금", "salary-tax", "연봉 실수령액, 4대보험, 연말정산처럼 월급에서 빠지고 돌아오는 돈"),
    ("알바·근로", "work", "시급, 주휴수당, 연차처럼 일한 만큼 받을 돈"),
    ("퇴직·실업", "retire", "퇴직금과 실업급여, 회사를 나올 때 받을 돈"),
    ("생활·가족", "life", "육아휴직 급여, 나이 계산처럼 생활 속 기준"),
]


def categories():
    """[(이름, 앵커 id, 설명, [도구...])] 를 메뉴 순서대로 돌려준다."""
    known = {name: (cid, desc) for name, cid, desc in CATEGORIES}
    groups = {}
    for t in TOOLS:
        groups.setdefault(t["category"], []).append(t)
    order = [n for n, _, _ in CATEGORIES if n in groups] + [n for n in groups if n not in known]
    out = []
    for i, n in enumerate(order):
        cid, desc = known.get(n, (f"cat{i + 1}", f"{n} 관련 계산기"))
        out.append((n, cid, desc, groups[n]))
    return out


def short_name(t):
    """메뉴용 짧은 이름: '2027년 연봉 실수령액 계산기' -> '연봉 실수령액 계산기'."""
    if t.get("menu"):
        return t["menu"]
    n = re.sub(r"^20\d\d년( 귀속)? ", "", t["h1"])
    n = re.sub(r"\s*\([^)]*\)", "", n.split(":")[0]).strip()
    return n


def nav_html(root):
    items = []
    for name, cid, desc, ts in categories():
        links = "".join(f'<li><a href="{root}tools/{t["slug"]}/"><strong>{esc(short_name(t))}</strong>'
                        f'<span>{esc(t["card"])}</span></a></li>' for t in ts)
        items.append(f'<li class="nav-item"><a class="nav-tab" href="{root}#{cid}" aria-haspopup="true">{esc(name)}</a>'
                     f'<div class="nav-panel"><p class="nav-desc">{esc(desc)}</p><ul>{links}</ul></div></li>')
    return "".join(items)


def ad_slot():
    if not SITE.get("adsense_client"):
        return ""
    return ('<div class="ad-slot"><ins class="adsbygoogle" style="display:block" '
            f'data-ad-client="{esc(SITE["adsense_client"])}" data-ad-format="auto" data-full-width-responsive="true"></ins>'
            '<script>(adsbygoogle=window.adsbygoogle||[]).push({});</script></div>')


def render(path, title, description, content, root, jsonld=None, crumb=""):
    verification = ""
    if SITE.get("google_site_verification"):
        verification += f'<meta name="google-site-verification" content="{esc(SITE["google_site_verification"])}">\n'
    if SITE.get("naver_site_verification"):
        verification += f'<meta name="naver-site-verification" content="{esc(SITE["naver_site_verification"])}">\n'
    adsense_head = ""
    if SITE.get("adsense_client"):
        adsense_head = (f'<meta name="google-adsense-account" content="{esc(SITE["adsense_client"])}">\n'
                        '<script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client='
                        f'{esc(SITE["adsense_client"])}" crossorigin="anonymous"></script>')
    ld = ""
    if jsonld:
        ld = "\n".join(f'<script type="application/ld+json">{json.dumps(j, ensure_ascii=False)}</script>' for j in jsonld)
    vals = {
        "title": esc(title), "description": esc(description), "canonical": BASE + path,
        "site_name": esc(SITE["name"]), "tagline": esc(SITE["tagline"]), "root": root,
        "version": VERSION, "verification": verification, "adsense_head": adsense_head,
        "jsonld": ld, "breadcrumb": crumb, "nav": nav_html(root), "content": content.replace("<!--AD-->", ad_slot()),
        "checked_at": RATES["checkedAt"], "year": str(datetime.date.today().year),
    }
    out = LAYOUT
    for k, v in vals.items():
        out = out.replace("{{" + k + "}}", v)
    assert "{{" not in out, re.findall(r"{{\w+}}", out)
    target = DIST / path / "index.html" if path else DIST / "index.html"
    target.parent.mkdir(parents=True, exist_ok=True)
    target.write_text(out, encoding="utf-8")


def sources_html(keys):
    items = []
    for k in keys:
        r = RATES[k]
        status = f" · {r['status']}" if r.get("status") else ""
        items.append(f"<li>{esc(r['source'])}{esc(status)}</li>")
        if r.get("note"):
            items.append(f"<li>{esc(r['note'])}</li>")
    items.append(f"<li>요율 점검일 {RATES['checkedAt']}. 법령이 바뀌면 이 페이지를 갱신해요.</li>")
    items.append("<li>이 계산은 공개된 법령으로 만든 참고용 추정치이며 세무·노무 자문이 아니에요. 실제 금액은 회사·공단·고용센터·국세청의 판단과 다를 수 있으니 최종 확인은 관계 기관에서 해 주세요.</li>")
    return '<h2>기준과 출처</h2><ul class="sources">' + "".join(items) + "</ul>"


def tool_page(t):
    body = (ROOT / "site" / "tools" / t["slug"] / "page.html").read_text(encoding="utf-8")
    faq = "".join(f"<dt>{esc(q)}</dt><dd>{esc(a)}</dd>" for q, a in t["faq"])
    related = [o for o in TOOLS if o["slug"] != t["slug"]]
    related.sort(key=lambda o: (o["category"] != t["category"]))
    rel = "".join(f'<li><a href="../{o["slug"]}/">{esc(o["h1"])}</a></li>' for o in related[:4])
    content = (f'<h1>{esc(t["h1"])}</h1><p class="lead">{esc(t["description"])}</p>' + body
               + f'<h2>자주 묻는 질문</h2><dl class="faq">{faq}</dl>'
               + sources_html(t["sources"]) + "<!--AD-->"
               + f'<h2>함께 쓰면 좋은 계산기</h2><ul class="related">{rel}</ul>')
    crumb = f'<div class="crumb"><a href="../../">홈</a> › {esc(t["category"])}</div>'
    jsonld = [
        {"@context": "https://schema.org", "@type": "WebApplication", "name": t["h1"], "url": BASE + f"tools/{t['slug']}/",
         "applicationCategory": "FinanceApplication", "operatingSystem": "All", "inLanguage": "ko",
         "offers": {"@type": "Offer", "price": "0", "priceCurrency": "KRW"}, "description": t["description"]},
        {"@context": "https://schema.org", "@type": "FAQPage", "mainEntity": [
            {"@type": "Question", "name": q, "acceptedAnswer": {"@type": "Answer", "text": a}} for q, a in t["faq"]]},
    ]
    render(f"tools/{t['slug']}/", f'{t["title"]} | {SITE["name"]}', t["description"], content, "../../", jsonld, crumb)


def home():
    mw = RATES["minimumWage"]["hourly"]
    popular = next((t for t in TOOLS if t["slug"] == "salary"), TOOLS[0])
    parts = [
        '<section class="hero"><div class="hero-text">'
        f'<h1>{esc(SITE["tagline"])}</h1>'
        '<p class="lead">월급, 4대보험, 퇴직금, 실업급여까지. 2027년 바뀐 요율로 30초 만에 계산해요. '
        '가입 없이, 입력값은 내 브라우저에서만 계산돼요.</p>'
        f'<p class="hero-cta"><a class="btn" href="tools/{popular["slug"]}/">{esc(short_name(popular))} 바로 가기</a>'
        '<a class="btn ghost" href="#all">전체 계산기 보기</a></p></div>'
        '<img class="hero-img" src="assets/img/hero.svg" width="420" height="320" '
        'alt="계산기와 동전, 급여명세서가 놓인 책상 일러스트"></section>',
        '<div id="all"></div>',
    ]
    for name, cid, desc, ts in categories():
        lis = "".join(f'<li><a href="tools/{t["slug"]}/"><strong>{esc(short_name(t))}</strong>'
                      f'<span>{esc(t["card"])}</span></a></li>' for t in ts)
        parts.append(f'<section class="cat" id="{cid}"><h2>{esc(name)}</h2><p class="cat-desc">{esc(desc)}</p>'
                     f'<ul class="tool-list">{lis}</ul></section>')
    parts.append("<!--AD-->")
    parts.append(f'<section class="numbers"><h2>2027년 달라지는 숫자</h2><ul>'
                 f'<li><b>{mw:,}원</b><span>최저시급 (주 40시간 월 {mw*209:,}원)</span></li>'
                 '<li><b>10%</b><span>국민연금 보험료율 (근로자 5%)</span></li>'
                 '<li><b>2.2%</b><span>프리랜서 원천징수 (3.3%에서 인하, 1월 1일 입금분부터)</span></li>'
                 '<li><b>7.19%</b><span>건강보험료율 동결, 장기요양은 건강보험료의 13.90%</span></li></ul></section>')
    jsonld = [{"@context": "https://schema.org", "@type": "WebSite", "name": SITE["name"], "url": BASE, "inLanguage": "ko"}]
    render("", f'{SITE["name"]} - {SITE["tagline"]}', "2027년 최저임금 10,700원, 국민연금 10% 등 바뀐 요율을 반영한 연봉 실수령액, 연말정산 환급, 4대보험, 연차, 육아휴직, 퇴직금, 실업급여 계산기 모음.", "\n".join(parts), "", jsonld)


def static_pages():
    contact = SITE.get("contact_email") or "사이트 하단의 저장소 이슈"
    about = (f'<h1>{esc(SITE["name"])} 소개</h1><article><p>{esc(SITE["name"])}은 월급, 알바, 퇴직, 실업급여처럼 생활 속 돈 계산을 무료로 도와주는 사이트예요. '
             '모든 계산은 공개된 법령과 정부 발표를 바탕으로 하고, 각 페이지에 출처와 기준일을 적어 둬요. 확정되지 않은 숫자는 \'정부안\'으로 표시해요.</p>'
             '<p>요율과 기준 금액은 매주 점검하고, 법이 바뀌면 바로 반영해요. 계산 결과는 참고용이며 세무·노무 자문을 대신하지 않아요.</p>'
             f'<p>문의: {esc(contact)}</p></article>')
    render("about/", f'소개 | {SITE["name"]}', f'{SITE["name"]} 사이트 소개와 계산 기준 안내', about, "../")
    privacy = (f'<h1>개인정보처리방침</h1><article><p>{esc(SITE["name"])}(이하 사이트)은 회원가입이 없고, 계산기에 입력한 값은 사용자의 브라우저 안에서만 처리되며 서버로 전송·저장되지 않아요.</p>'
               '<h2>광고와 쿠키</h2><p>사이트는 Google AdSense 등 제3자 광고를 게재할 수 있어요. Google을 포함한 제3자 공급업체는 쿠키를 사용해 사용자의 이전 방문 기록을 바탕으로 광고를 게재해요. '
               'Google은 광고 쿠키를 사용해 사용자가 이 사이트나 다른 사이트를 방문한 기록을 기반으로 광고를 제공할 수 있어요. 사용자는 <a href="https://adssettings.google.com" rel="nofollow">Google 광고 설정</a>에서 맞춤 광고를 끌 수 있고, '
               '<a href="https://www.aboutads.info" rel="nofollow">www.aboutads.info</a>에서 제3자 공급업체의 쿠키 사용을 거부할 수 있어요.</p>'
               '<h2 id="app">계산해봄 앱</h2><p>계산해봄 모바일 앱(iOS·Android)도 회원가입이 없고, 입력한 금액은 기기 안에서만 계산되며 어디에도 전송·저장되지 않아요. '
               '앱은 개인정보, 위치, 연락처, 사진 등 어떤 권한도 요청하지 않아요. 앱에 광고가 추가되면 광고 SDK(Google AdMob)가 광고 식별자를 사용할 수 있고, 이 경우 이 문서를 먼저 고친 뒤 적용해요.</p>'
               '<h2>접속 기록</h2><p>호스팅 사업자(GitHub)가 보안을 위해 IP 주소 등 접속 기록을 처리할 수 있어요.</p>'
               f'<h2>문의</h2><p>{esc(contact)}</p><p>시행일: 2026-12-19</p></article>')
    render("privacy/", f'개인정보처리방침 | {SITE["name"]}', "개인정보처리방침과 광고 쿠키 안내", privacy, "../")
    notfound = f"<h1>페이지를 찾을 수 없어요</h1><p><a href=\"{BASE}\">홈으로 가기</a></p>"
    render("404/", f'404 | {SITE["name"]}', "페이지를 찾을 수 없음", notfound, BASE)
    shutil.move(DIST / "404" / "index.html", DIST / "404.html")
    (DIST / "404").rmdir()


REPO = "legenddj123-maker/gyesan-tools"


def mcp_page():
    """AI 에이전트용 MCP 서버 안내 페이지와 llms.txt (도구 목록은 mcp/manifest.json 에서 읽는다)."""
    manifest = json.loads((ROOT / "mcp" / "manifest.json").read_text(encoding="utf-8"))
    tools = "".join(f"<li><code>{esc(t['name'])}</code>: {esc(t['description'])}</li>" for t in manifest["tools"])
    npx = f"npx -y github:{REPO}"
    cfg = json.dumps({"mcpServers": {"gyesan": {"command": "npx", "args": ["-y", f"github:{REPO}"]}}}, indent=2)
    content = (
        '<h1>AI 에이전트용 계산 도구 (MCP 서버)</h1>'
        '<p class="lead">이 사이트의 계산기를 Claude 같은 AI 에이전트가 직접 호출할 수 있게 MCP(Model Context Protocol) 서버로 무료 공개했어요. '
        '사이트와 똑같은 계산 코드와 요율표를 써서, 에이전트가 한국 급여·노무 숫자를 지어내지 않고 출처가 붙은 값을 받아 가요.</p>'
        '<article><p>AI 비서에게 "연봉 4,200만 원이면 실수령액이 얼마야?"라고 물으면, 일반 모델은 오래된 요율로 계산하거나 숫자를 그럴듯하게 만들어 내기 쉬워요. '
        f'이 서버를 연결하면 에이전트가 {RATES["year"]}년 국민연금·건강보험·장기요양·고용보험 요율과 근로소득 간이세액표 산식으로 계산한 결과를 받고, 각 요율의 법령 출처와 상태(확정 또는 정부안)도 함께 받아요. '
        '계산은 사용자 컴퓨터 안에서만 실행되고 입력값을 어디에도 보내지 않아요. 외부 패키지 의존성도 없어요.</p>'
        f'<p>요율은 이 사이트와 같은 파일(rates.js) 한 곳에서 관리하고 매주 점검해요. 마지막 점검일은 {RATES["checkedAt"]}이에요.</p></article>'
        f'<h2>제공 도구</h2><ul>{tools}</ul>'
        '<h2>연결 방법</h2>'
        f'<p><strong>Claude Desktop:</strong> <a href="https://github.com/{REPO}/releases/latest/download/gyesan-tools.mcpb">gyesan-tools.mcpb</a>를 내려받아 두 번 클릭하면 설치돼요.</p>'
        f'<p><strong>Claude Code:</strong></p><pre><code>claude mcp add gyesan -- {npx}</code></pre>'
        f'<p><strong>그 밖의 MCP 클라이언트</strong> (Node.js 18 이상 필요):</p><pre><code>{esc(cfg)}</code></pre>'
        f'<p>소스: <a href="https://github.com/{REPO}">github.com/{REPO}</a></p>'
        '<p>계산 없이 요율 숫자만 필요하면 <a href="../api/">요율 데이터 JSON API</a>를 쓰세요.</p>'
        '<h2>English</h2><p>Free, zero-dependency MCP server exposing Korean payroll and labor calculators: take-home pay with social insurance and withholding tax, '
        '4대보험 employee/employer shares, year-end tax settlement refund (연말정산), freelancer withholding 3.3% to 2.2% (프리랜서 원천징수), freelancer income tax refund (프리랜서 종합소득세), annual leave (연차), parental leave benefit (육아휴직), weekly holiday allowance (주휴수당), statutory severance (퇴직금), unemployment benefit (구직급여), Korean ages, and National Health Insurance dependent eligibility. '
        'Every statutory rate is returned with its legal source and status. Runs locally; inputs never leave the machine. Results are estimates, not legal or tax advice.</p>'
    )
    jsonld = [{"@context": "https://schema.org", "@type": "SoftwareApplication", "name": manifest["display_name"], "url": BASE + "mcp/",
               "applicationCategory": "DeveloperApplication", "operatingSystem": "All", "softwareVersion": manifest["version"],
               "offers": {"@type": "Offer", "price": "0", "priceCurrency": "KRW"}, "description": manifest["description"]}]
    render("mcp/", f'AI 에이전트용 한국 급여·노무·세금 계산 MCP 서버 | {SITE["name"]}',
           "연봉 실수령액, 4대보험, 연말정산, 프리랜서 2.2% 원천징수·3.3% 환급, 연차, 육아휴직, 퇴직금, 실업급여 계산을 AI 에이전트가 호출하는 무료 MCP 서버. 요율 출처 포함, 로컬 실행.",
           content, "../", jsonld, '<div class="crumb"><a href="../">홈</a> › AI 에이전트</div>')
    lines = [f"# {SITE['name']}", "", f"> {SITE['tagline']}. Korean payroll and labor calculators ({RATES['year']} rates, checked {RATES['checkedAt']}).", "",
             "## Calculators"] + [f"- [{t['h1']}]({BASE}tools/{t['slug']}/): {t['description']}" for t in TOOLS] + [
             "", "## For AI agents", f"- [MCP server]({BASE}mcp/): `{npx}` exposes these calculators as MCP tools with legal sources.",
             f"- [Rates JSON]({BASE}api/rates.json): Korean statutory rates and thresholds with legal source, status and effective date ([docs]({BASE}api/)).", ""]
    (DIST / "llms.txt").write_text("\n".join(lines), encoding="utf-8")


RATE_LABELS = {
    "minimumWage": "최저임금", "pension": "국민연금 보험료율·기준소득월액 상하한", "health": "건강보험료율",
    "longTermCare": "장기요양보험료율", "employment": "고용보험(실업급여) 요율", "incomeTax": "종합소득세 기본세율·자녀 간이세액 공제",
    "unemployment": "구직급여 상한·하한", "employerInsurance": "사업주 부담 고용안정·산재보험료율", "annualLeave": "연차 유급휴가 일수",
    "parentalLeave": "육아휴직 급여 지급률·상한·하한", "yearEnd": "연말정산 공제·세액공제 한도", "withholding": "프리랜서 원천징수세율(3.3% → 2.2%)", "freelancer": "프리랜서 단순경비율·종합소득세 환급 기준", "severance": "퇴직금 산정 기준",
    "age": "만 나이 기준", "dependent": "건강보험 피부양자 소득·재산 요건",
}


def rates_api():
    """요율 데이터 API: rates.js 를 그대로 JSON으로 공개한다(서버 없음, GitHub Pages 정적 파일)."""
    data = {
        "name": "Korean statutory rates (한국 법정 요율·기준 금액)",
        "rateYear": RATES["year"], "checkedAt": RATES["checkedAt"], "generatedAt": datetime.date.today().isoformat(),
        "homepage": BASE + "api/", "license": "CC BY 4.0 (출처: 계산해봄 " + BASE + ")",
        "notes": ["Each top-level entry has source (legal basis), status (확정 = enacted, 정부안 = government proposal) and, where relevant, effective date.",
                  "Rates are fractions (0.05 = 5%). Amounts are KRW. null in incomeTax.brackets means no upper limit.",
                  "Re-checked weekly. Reference data, not legal or tax advice."],
        "rates": {k: v for k, v in RATES.items() if isinstance(v, dict)},
    }
    out = DIST / "api"
    out.mkdir(parents=True, exist_ok=True)
    (out / "rates.json").write_text(json.dumps(data, ensure_ascii=False, indent=1), encoding="utf-8")
    rows = "".join(
        f"<tr><td><code>{esc(k)}</code></td><td>{esc(RATE_LABELS.get(k, k))}</td><td>{esc(str(v.get('status', '')))}</td><td>{esc(v.get('source', ''))}</td></tr>"
        for k, v in data["rates"].items())
    url = BASE + "api/rates.json"
    content = (
        '<h1>한국 법정 요율 무료 JSON API</h1>'
        f'<p class="lead">최저임금, 4대보험 요율, 소득세율, 연말정산 공제 한도, 실업급여·육아휴직 급여 상한처럼 계산에 필요한 한국 법정 숫자를 출처와 함께 JSON 한 파일로 무료 공개해요. 가입이나 키 없이 바로 쓸 수 있어요.</p>'
        f'<article><p>주소는 <a href="{url}"><code>{url}</code></a> 하나예요. 이 사이트의 계산기와 AI 에이전트용 MCP 서버가 쓰는 요율 파일(rates.js)을 그대로 내보낸 것이라, 사이트에 보이는 숫자와 항상 같아요. '
        '값마다 법령 근거(source), 확정 여부(status: 확정 또는 정부안), 적용일(effective)이 붙어 있어서, 개발자나 AI 에이전트가 숫자를 지어내지 않고 근거까지 함께 인용할 수 있어요.</p>'
        f'<p>요율은 매주 웹 검색으로 다시 확인하고 바뀌면 바로 갱신해요. 마지막 점검일은 {RATES["checkedAt"]}이에요. 비율은 소수(0.05 = 5%), 금액은 원 단위예요. 출처를 밝히면 자유롭게 쓸 수 있어요(CC BY 4.0). 참고용 데이터이며 법률·세무 자문이 아니에요.</p></article>'
        f'<h2>사용 예</h2><pre><code>curl -s {url} | jq .rates.minimumWage</code></pre>'
        f'<pre><code>const r = await (await fetch("{url}")).json();\nconsole.log(r.rates.pension.employeeRate); // 0.05</code></pre>'
        f'<h2>들어 있는 항목</h2><table class="breakdown"><thead><tr><th>키</th><th>내용</th><th>상태</th><th>출처</th></tr></thead><tbody>{rows}</tbody></table>'
        '<h2>English</h2><p>Free JSON of Korean statutory rates and thresholds (minimum wage, social insurance, income tax brackets, year-end settlement limits, '
        'unemployment and parental leave benefit caps), each with its legal source, status (enacted or proposal) and effective date. No key, CORS-enabled static file, re-checked weekly. '
        f'For calculations, use the <a href="../mcp/">MCP server</a>.</p>'
    )
    jsonld = [{"@context": "https://schema.org", "@type": "Dataset", "name": data["name"], "url": BASE + "api/",
               "description": "한국 최저임금, 4대보험 요율, 소득세율, 연말정산 공제 한도 등 법정 숫자와 출처", "license": "https://creativecommons.org/licenses/by/4.0/",
               "dateModified": RATES["checkedAt"], "inLanguage": "ko",
               "distribution": [{"@type": "DataDownload", "encodingFormat": "application/json", "contentUrl": url}]}]
    render("api/", f'{RATES["year"]} 한국 법정 요율 무료 JSON API (4대보험·최저임금·소득세) | {SITE["name"]}',
           f'{RATES["year"]}년 최저임금, 4대보험 요율, 소득세율, 연말정산 공제 한도를 법령 출처와 함께 JSON으로 무료 제공. 키 없이 바로 사용.',
           content, "../", jsonld, '<div class="crumb"><a href="../">홈</a> › 요율 데이터</div>')


def seo_files():
    today = datetime.date.today().isoformat()
    urls = [("", "1.0")] + [(f"tools/{t['slug']}/", "0.8") for t in TOOLS] + [("mcp/", "0.5"), ("api/", "0.5"), ("about/", "0.3"), ("privacy/", "0.2")]
    sm = ['<?xml version="1.0" encoding="UTF-8"?>', '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">']
    sm += [f"<url><loc>{BASE}{u}</loc><lastmod>{today}</lastmod><priority>{p}</priority></url>" for u, p in urls]
    sm.append("</urlset>")
    (DIST / "sitemap.xml").write_text("\n".join(sm), encoding="utf-8")
    (DIST / "robots.txt").write_text(f"User-agent: *\nAllow: /\nSitemap: {BASE}sitemap.xml\n", encoding="utf-8")
    if SITE.get("adsense_client"):
        pub = SITE["adsense_client"].replace("ca-", "")
        (DIST / "ads.txt").write_text(f"google.com, {pub}, DIRECT, f08c47fec0942fa0\n", encoding="utf-8")
    (DIST / ".nojekyll").write_text("")
    domain = re.match(r"https?://([^/]+)/?$", BASE)
    if domain and not domain.group(1).endswith("github.io"):
        (DIST / "CNAME").write_text(domain.group(1) + "\n")


def main():
    if DIST.exists():
        shutil.rmtree(DIST)
    shutil.copytree(ROOT / "site", DIST, ignore=shutil.ignore_patterns("tools"))
    for t in TOOLS:
        tool_page(t)
    home()
    static_pages()
    mcp_page()
    rates_api()
    seo_files()
    print(f"built {len(TOOLS)} tools -> {DIST}")


if __name__ == "__main__":
    main()
