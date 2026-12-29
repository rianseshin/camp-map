from collect import *
from collections import Counter

data = json.loads(Path("site/posts.json").read_text())
assert data and len({p["id"] for p in data}) == len(data)
for p in data:
    i = p["id"]
    assert i.isdigit() and p["url"] == "https://m.blog.naver.com/rianse/" + i
    assert (
        p["type"] in ["노지", "캠핑장", "여행지"] and p["region"] in areas and p["sub"]
    ), i
    dt = datetime.date.fromisoformat(p["date"])
    assert (
        dt.year >= 2020
        and p["season"] == ["겨울", "봄", "여름", "가을"][dt.month % 12 // 3]
    )
    assert p["title"] and p["snippet"] and isinstance(p["tags"], list)
    assert p["thumb"] in ("thumb/" + i + ".webp", "hero.webp")
    with Image.open(Path("site") / p["thumb"]) as img:
        assert img.format == "WEBP"
        img.verify()
print(len(data), Counter(p["type"] for p in data), Counter(p["date"][:4] for p in data))
print("fallback", sum(p["thumb"] == "hero.webp" for p in data))
