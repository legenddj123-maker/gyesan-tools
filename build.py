#!/usr/bin/env python3
"""정적 사이트 빌더 (표준 라이브러리만 사용).

site/ 의 정적 파일을 dist/ 로 복사하고, tools.json 과 templates/layout.html 로
각 계산기 페이지, 홈, 소개, 개인정보처리방침, sitemap.xml, robots.txt, ads.txt 를 만든다.
사용법: python3 build.py
"""
import datetime, html, json, pathlib, re, shutil, subprocess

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
VERSION = datetime.date.today().strftime("%Y%m%d")


def esc(s):
    return html.escape(s, quote=True)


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
        "jsonld": ld, "breadcrumb": crumb, "content": content.replace("<!--AD-->", ad_slot()),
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
    cats = {}
    for t in TOOLS:
        cats.setdefault(t["category"], []).append(t)
    parts = [f'<h1>{esc(SITE["tagline"])}</h1><p class="lead">2027년 바뀐 최저임금·4대보험 요율을 반영한 계산기 모음이에요. 가입 없이, 입력값은 내 브라우저에서만 계산돼요.</p>']
    for c, ts in cats.items():
        lis = "".join(f'<li><a href="tools/{t["slug"]}/"><strong>{esc(t["h1"])}</strong><span>{esc(t["card"])}</span></a></li>' for t in ts)
        parts.append(f'<h2>{esc(c)}</h2><ul class="tool-list">{lis}</ul>')
    parts.append("<!--AD-->")
    mw = RATES["minimumWage"]["hourly"]
    parts.append(f'<h2>2027년 달라지는 숫자</h2><ul><li>최저시급 {mw:,}원, 주 40시간 월 {mw*209:,}원</li>'
                 '<li>국민연금 보험료율 10% (근로자 5%)</li><li>건강보험료율 7.19% 동결, 장기요양 건강보험료의 13.90%</li>'
                 '<li>고용보험 근로자 0.9% (1.0% 인상은 정부안)</li></ul>')
    jsonld = [{"@context": "https://schema.org", "@type": "WebSite", "name": SITE["name"], "url": BASE, "inLanguage": "ko"}]
    render("", f'{SITE["name"]} - {SITE["tagline"]}', "2027년 최저임금 10,700원, 국민연금 10% 등 바뀐 요율을 반영한 연봉 실수령액, 주휴수당, 퇴직금, 실업급여 계산기 모음.", "\n".join(parts), "", jsonld)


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
        '<h2>English</h2><p>Free, zero-dependency MCP server exposing Korean payroll and labor calculators: take-home pay with social insurance and withholding tax, '
        'weekly holiday allowance (주휴수당), statutory severance (퇴직금), unemployment benefit (구직급여), Korean ages, and National Health Insurance dependent eligibility. '
        'Every statutory rate is returned with its legal source and status. Runs locally; inputs never leave the machine. Results are estimates, not legal or tax advice.</p>'
    )
    jsonld = [{"@context": "https://schema.org", "@type": "SoftwareApplication", "name": manifest["display_name"], "url": BASE + "mcp/",
               "applicationCategory": "DeveloperApplication", "operatingSystem": "All", "softwareVersion": manifest["version"],
               "offers": {"@type": "Offer", "price": "0", "priceCurrency": "KRW"}, "description": manifest["description"]}]
    render("mcp/", f'AI 에이전트용 한국 급여·노무 계산 MCP 서버 | {SITE["name"]}',
           "연봉 실수령액, 주휴수당, 퇴직금, 실업급여 계산을 AI 에이전트가 호출하는 무료 MCP 서버. 요율 출처 포함, 로컬 실행.",
           content, "../", jsonld, '<div class="crumb"><a href="../">홈</a> › AI 에이전트</div>')
    lines = [f"# {SITE['name']}", "", f"> {SITE['tagline']}. Korean payroll and labor calculators ({RATES['year']} rates, checked {RATES['checkedAt']}).", "",
             "## Calculators"] + [f"- [{t['h1']}]({BASE}tools/{t['slug']}/): {t['description']}" for t in TOOLS] + [
             "", "## For AI agents", f"- [MCP server]({BASE}mcp/): `{npx}` exposes these calculators as MCP tools with legal sources.", ""]
    (DIST / "llms.txt").write_text("\n".join(lines), encoding="utf-8")


def seo_files():
    today = datetime.date.today().isoformat()
    urls = [("", "1.0")] + [(f"tools/{t['slug']}/", "0.8") for t in TOOLS] + [("mcp/", "0.5"), ("about/", "0.3"), ("privacy/", "0.2")]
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
    seo_files()
    print(f"built {len(TOOLS)} tools -> {DIST}")


if __name__ == "__main__":
    main()
