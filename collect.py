import json, re, time, unicodedata, html, subprocess, datetime
from pathlib import Path
from urllib.parse import unquote_plus
from concurrent.futures import ThreadPoolExecutor

cache = Path("/tmp/rianse")
cache.mkdir(exist_ok=True)


def get(url, name):
    f = cache / name
    if not f.exists():
        time.sleep(0.22)
        data = subprocess.check_output(
            ["curl", "-fsSL", "--max-time", "22", "--retry", "1", url]
        )
        if data:
            f.write_bytes(data)
    return f.read_bytes()


def listing(n):
    raw = get(
        f"https://blog.naver.com/PostTitleListAsync.naver?blogId=rianse&currentPage={n}&categoryNo=0&countPerPage=30",
        f"p{n}",
    ).decode()
    return json.loads(raw.replace("\\'", "'"))


def posts():
    result = {}
    for n in range(1, 150):
        d = listing(n)
        rows = d["postList"]
        if not rows:
            raise ValueError(n)
        for p in rows:
            date = re.findall(r"\d+", p["addDate"])
            if len(date) >= 3 and int(date[0]) < 2020:
                return result
            if (
                "40" in (p["categoryNo"], p["parentCategoryNo"])
                and p["openType"] == "2"
                and p["isPostNotOpen"] == "0"
                and not p["isPostBlocked"]
            ):
                title = unicodedata.normalize(
                    "NFC", html.unescape(unquote_plus(p["title"]))
                )
                result[p["logNo"]] = [title, p["addDate"], p["categoryNo"]]
        if n * 30 >= int(d["totalCount"]):
            break
    return result


def page(i):
    return get("https://m.blog.naver.com/rianse/" + i, i)


from PIL import Image, ImageOps
from bs4 import BeautifulSoup
import io


def photo(i):
    dest = Path("site/thumb/" + i + ".webp")
    if not dest.exists():
        m = re.search(r'property="og:image" content="([^"]+)', page(i).decode())
        if not m or "pstatic.net/" not in m[1]:
            return ""
        img = Image.open(io.BytesIO(get(html.unescape(m[1]), "img" + i)))
        img = ImageOps.exif_transpose(img).convert("RGB")
        img.thumbnail((640, 540))
        img.save(dest, quality=77)
    return "thumb/" + i + ".webp"


areas = {
    "서울": "종로구 중구 용산구 성동구 광진구 동대문구 중랑구 성북구 강북구 도봉구 노원구 은평구 서대문구 마포구 양천구 강서구 구로구 금천구 영등포구 동작구 관악구 서초구 강남구 송파구 강동구",
    "인천": "강화군 옹진군 중구 동구 미추홀구 연수구 남동구 부평구 계양구 서구",
    "경기": "수원 성남 의정부 안양 부천 광명 평택 동두천 안산 고양 과천 구리 남양주 오산 시흥 군포 의왕 하남 용인 파주 이천 안성 김포 화성 광주 양주 포천 여주 연천 가평 양평",
    "강원": "춘천 원주 강릉 동해 태백 속초 삼척 홍천 횡성 영월 평창 정선 철원 화천 양구 인제 고성 양양",
    "충북": "청주 충주 제천 보은 옥천 영동 증평 진천 괴산 음성 단양",
    "충남/대전/세종": "천안 공주 보령 아산 서산 논산 계룡 당진 금산 부여 서천 청양 홍성 예산 태안 대전 세종",
    "전북": "전주 군산 익산 정읍 남원 김제 완주 진안 무주 장수 임실 순창 고창 부안",
    "전남/광주": "목포 여수 순천 나주 광양 담양 곡성 구례 고흥 보성 화순 장흥 강진 해남 영암 무안 함평 영광 장성 완도 진도 신안 광주",
    "경북/대구": "포항 경주 김천 안동 구미 영주 영천 상주 문경 경산 의성 청송 영양 영덕 청도 고령 성주 칠곡 예천 봉화 울진 울릉 대구 군위",
    "경남/부산/울산": "창원 진주 통영 사천 김해 밀양 거제 양산 의령 함안 창녕 고성 남해 하동 산청 함양 거창 합천 부산 울산",
    "제주": "서귀포 제주",
}
aliases = {a: r for r in areas for a in r.split("/")}
aliases.update(
    dict(zip("충청북 충청남 전라북 전라남 경상북 경상남".split(), list(areas)[4:10]))
)


def locate(t, ads, body):
    for a in ads:
        x = a.split()
        if len(x) < 2:
            continue
        for k, r in aliases.items():
            if x[0].startswith(k):
                s = x[1]
                if k == "세종":
                    return r, "세종"
                if k in ["부산", "울산", "광주", "대구", "대전"]:
                    return r, k + " " + s
                if r not in ("인천", "서울"):
                    s = re.sub("[시군]$", "", s)
                return r, s
    for a in [t, body[:600]]:
        for m in re.finditer("|".join(aliases), a):
            r = aliases[m[0]]
            tail = a[m.end() : m.end() + 32]
            s = re.search("|".join(areas[r].split()), tail)
            if s:
                return r, s[0]
    for k, s in {
        "강화": "강화군",
        "영종": "중구",
        "무의도": "중구",
        "영흥": "옹진군",
        "신시모도": "옹진군",
        "석모도": "강화군",
    }.items():
        if k in t:
            return "인천", s
    matches = [
        (t.index(s), r, s)
        for r, v in areas.items()
        for s in v.split()
        if s in t
        and s not in ["동해", "구리", "고성", "영동", "서구", "중구", "광주", "남해"]
    ]
    return min(matches)[1:] if matches else ("", "")


patterns = {
    "차박": "차박",
    "노지": "노지",
    "오토캠핑": "오토캠핑",
    "계곡/강": "계곡|강변|강가|천변|강뷰|한강|홍천강|섬강|금강|강물",
    "바다/해변": "해변|해수욕장|바다|바닷|서해|동해안|갯벌",
    "호수/저수지": "호수|저수지|호반|호수공원|대청호|팔당호",
    "산/숲": "숲|등산|산림|수목원|소나무|산행",
    "일출/일몰": "일출|일몰|노을|해돋이",
    "드론/사진": "드론|사진찍|사진명소|포토존|출사",
    "벚꽃/단풍/설경": "벚꽃|단풍|설경|눈꽃",
    "애견동반": "(애견|강아지|반려견)동반(가능|캠핑|여행|산책|입장가능)",
    "산책/트레킹": "산책|트레[킹깅]|둘레길|걷기",
    "물놀이": "물놀이|스노클링",
    "낚시": "낚시",
    "드라이브": "드라이브",
}


# Keep linked regions and towns together, never combine separate lists.
towns = {}
for province, names in areas.items():
    for town in names.split():
        towns.setdefault(town, []).append(province)
town_pattern = re.compile(
    r"(?<![가-힣])("
    + "|".join(sorted(towns, key=len, reverse=True))
    + r")(?:시|군)?(?=$|[^가-힣])"
)
islands = {
    "강화도": "강화군",
    "교동도": "강화군",
    "석모도": "강화군",
    "영종도": "중구",
    "무의도": "중구",
    "실미도": "중구",
    "옹진군": "옹진군",
    "신시모도": "옹진군",
    "영흥도": "옹진군",
    "장봉도": "옹진군",
}


def index_places(title, addresses, lines, primary):
    result = []

    def add(r, s):
        if r and s and [r, s] not in result:
            result.append([r, s])

    # Accept short section headings in roundups. Narrative mentions often
    # describe previous trips, plans or links to unrelated reviews.
    sections = []
    for line in lines:
        x = unicodedata.normalize("NFC", line).strip()
        if (
            len(x) <= 36
            and re.match(
                r"^(경기도|강원도|충북|충남|경북|경남|전북|전남|인천|서울) ", x
            )
            and not re.search(r"[.?!]|근교|인근|모임|추천|가볼만한", x)
        ):
            sections.append(x)
    for part in [title] + (
        sections
        if len(set(sections)) >= 3
        and sum(
            len(z) < 21 and bool(re.search("차박지|캠핑장|노지", z))
            for z in set(sections)
        )
        >= 3
        else []
    ):
        for m in town_pattern.finditer(part):
            s = m[1]
            if re.match(r"\s*(근교|인근|보다)", part[m.end() :]):
                continue
            prefix = part[: m.start()].rstrip()
            if s == "장흥" and "양주" in prefix:
                continue
            if (
                s in ("동해", "남해", "장수", "영양", "구리", "기장", "예산", "영동")
                and not any(prefix.endswith(k) for k in aliases)
                and not m[0].endswith(("시", "군"))
            ):
                continue
            if s in ("대전", "광주", "대구", "울산", "부산", "세종") and not (
                s == "광주" and prefix.endswith(("경기", "경기도"))
            ):
                continue
            options = towns[s]
            r = next(
                (
                    r
                    for k, r in aliases.items()
                    if prefix.endswith((k, k + "도", k + "광역시")) and r in options
                ),
                None,
            )
            if not r and len(options) == 1:
                r = options[0]
            if r:
                add(r, s)
        for word, s in islands.items():
            if word in part:
                add("인천", s)
        if "진해" in part and "경남" in part:
            add("경남/부산/울산", "창원")
    add(*primary)
    for address in addresses:
        add(*locate("", [address], ""))
    return result


def finalize(item, fix):
    item.update(fix)
    r, s = item["locations"][0]
    item.update(region=r, sub=s)
    tags = item["tags"]
    if item["type"] == "노지":
        if "노지" not in tags:
            tags.insert(0, "노지")
    elif "노지" in tags:
        tags.remove("노지")
    if item["type"] == "여행지":
        item["tags"] = [
            t
            for t in tags
            if t not in ("차박", "오토캠핑") or t in item["title"].replace(" ", "")
        ]
    return item


def parse(i, p):
    title, d, c = p
    if re.search(
        "리포트|밴드 개설|초대합니다|모집|좋아하는 이유|좋은 진짜 이유|^.{0,12}준비물 리스트|^공지|장비 리뷰",
        title,
    ):
        return
    soup = BeautifulSoup(page(i), "html.parser")
    lines = [
        " ".join(x.get_text().replace("\u200b", "").split())
        for x in soup.select(".se-main-container .se-text-paragraph, #postViewArea p")
    ]
    body = " ".join(lines)
    if len(body.strip()) < 40:
        raise ValueError("본문 확인 필요 " + i)
    region, sub = locate(
        title, [a.get_text(strip=True) for a in soup.select(".se-map-address")], body
    )
    addresses = [x.get_text(strip=True) for x in soup.select(".se-map-address")]
    locations = index_places(title, addresses, lines, (region, sub))
    names = list(
        dict.fromkeys(
            x.get_text(strip=True)
            for x in soup.select(".se-map-title")
            if x.get_text(strip=True)
        )
    )
    dt = soup.select_one(".blog_date")
    nums = re.findall(r"\d+", dt.text if dt else d)
    if len(nums) < 3:
        nums = re.findall(r"\d+", d)
    if len(nums) < 3:
        from zoneinfo import ZoneInfo

        now = datetime.datetime.now(ZoneInfo("Asia/Seoul"))
        delta = re.search(r"(\d+)\s*(분|시간|일) 전", d)
        if delta:
            now -= datetime.timedelta(
                minutes=int(delta[1]) * {"분": 1, "시간": 60, "일": 1440}[delta[2]]
            )
        elif "어제" in d:
            now -= datetime.timedelta(days=1)
        elif "방금" not in d:
            raise ValueError(d)
        nums = [now.year, now.month, now.day]
    date = datetime.date(*map(int, nums[:3]))
    if date.year < 2020:
        return
    t = title.replace(" ", "")
    b = body.replace(" ", "")
    if re.search(r"(?:차박|캠핑장?|야영)(금지|불가|[xX])", t) and re.search(
        "여행|트레킹|드라이브", t
    ):
        kind = "여행지"
    elif re.search("노지|오지캠핑|스텔스차박|무료차박", t):
        kind = "노지"
    elif re.search("캠핑장(?!소)|야영장|캠프장|오토캠핑|관광농원|글램핑", t):
        kind = "캠핑장"
    elif re.search("차박|캠핑", t) or c == "43":
        kind = (
            "캠핑장"
            if re.search(
                "체크인|사이트당|오토캠핑|캠핑장예약|데크사이트|캠핑장이용료", b
            )
            else "노지"
        )
    else:
        kind = "여행지"
    tags = [k for k, v in patterns.items() if re.search(v, t + b[:1100])]
    if kind == "노지" and kind not in tags:
        tags.insert(0, kind)
    candidates = [
        l
        for l in lines
        if len(l) >= 17
        and l not in title
        and title not in l
        and not re.search("http|©|^#|로그인|이웃추가", l)
    ]

    def score(l):
        return sum(
            bool(re.search(x, l))
            for x in [
                "풍경|전망|볼거리|한적|아름|멋진|좋은|좋다|추천",
                "주차|산책|사이트|계곡|차박|나무|해변|강변",
                "다[.!]?$",
            ]
        ) - (len(l) > 96)

    snippet = max(candidates[:25], key=score, default=body.strip())
    try:
        thumb = photo(i)
    except Exception:
        thumb = ""
    return dict(
        id=i,
        title=title,
        date=str(date),
        url="https://m.blog.naver.com/rianse/" + i,
        type=kind,
        region=region,
        sub=sub,
        locations=locations,
        places=names,
        season=["겨울", "봄", "여름", "가을"][date.month % 12 // 3],
        tags=tags,
        snippet=snippet[:100] + ("…" if len(snippet) > 100 else ""),
        thumb=thumb or "hero.webp",
    )


if __name__ == "__main__":
    import os

    out = Path("site/posts.json")
    old = {p["id"]: p for p in json.loads(out.read_text())} if out.exists() else {}
    fixes = json.loads(Path("fixes.json").read_text())
    for f in cache.glob("p[0-9]*"):
        f.unlink()
    rows = posts()

    def process(i):
        if fixes.get(i) == False:
            return
        item = old.get(i)
        if (
            not item
            or not item.get("locations")
            or item["title"] != rows[i][0]
            or item["thumb"] == "hero.webp"
            or os.getenv("FULL") == "1"
        ):
            if os.getenv("FULL") == "1":
                (cache / i).unlink(missing_ok=True)
            item = parse(i, rows[i])
        if item:
            if not item["locations"]:
                if not fixes.get(i, {}).get("region"):
                    raise ValueError("지역 보정 필요 " + i)
                item["locations"] = [[fixes[i]["region"], fixes[i]["sub"]]]
            return finalize(item, fixes.get(i, {}))

    with ThreadPoolExecutor(3) as pool:
        data = [p for p in pool.map(process, rows) if p]
    if len(data) < max(1, len(old) * 0.9):
        raise ValueError("수집량 급감")
    out.write_text(json.dumps(data, ensure_ascii=False, indent=1) + "\n")
    used = {p["thumb"] for p in data}
    for f in Path("site/thumb").glob("*.webp"):
        if str(f.relative_to("site")) not in used:
            f.unlink()
    print(len(data), "posts")
