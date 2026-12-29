"""Build an optional self-contained browser copy from the published files."""

from pathlib import Path
import base64, json

site = Path("site")


def inline(path, kind="image/webp"):
    return (
        "data:"
        + kind
        + ";base64,"
        + base64.b64encode((site / path).read_bytes()).decode()
    )


s = (site / "index.html").read_text()
s = (
    s[: s.index('<link rel="icon"')]
    + "<style>"
    + (site / "style.css").read_text().replace("hero.webp", inline("hero.webp"))
    + "</style>"
    + s[s.index("</head>") :]
)
s = s.replace('src="icon.svg"', 'src="' + inline("icon.svg", "image/svg+xml") + '"')
rows = (site / "posts.json").read_text().replace("<", r"\u003c")
photos = {p["id"]: inline(p["thumb"]) for p in json.loads(rows)}
js = (site / "app.js").read_text()
s = (
    s[: s.index("<script src=")]
    + "<script>window.embeddedRows=" + rows + ";window.photos="
    + json.dumps(photos)
    + ";"
    + (site / "geo.js").read_text()
    + ";\n"
    + js
    + "</script></body></html>"
)
Path("../camp-map.html").write_text(s)
