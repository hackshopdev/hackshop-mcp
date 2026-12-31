"""Refresh both demos and the helper in the existing Kitchen Calendar design kit.

Run with python3 site/scripts/kitchen-calendar/package.py. The kit holds source
design files and interactive assembly geometry. Keep those parts byte-for-byte.
"""
from pathlib import Path
from zipfile import ZipFile, ZipInfo, ZIP_DEFLATED
from urllib.parse import unquote, urlsplit
import re

HERE = Path(__file__).resolve().parent
PUBLIC = HERE.parents[1] / "public" / "kitchen-calendar"
KIT = PUBLIC / "Kitchen-Calendar.zip"
PREFIX = "Kitchen Calendar/"


def samples():
    html = (PUBLIC / "Calendar.html").read_text(encoding="utf-8")
    left, right = html.split("// LIVE-BEGIN")
    html = left + right.split("// LIVE-END")[1]
    html = html.replace("demo=document.documentElement.dataset.mode!=='live'", "demo=true")
    assert "demo=true" in html and "XMLHttpRequest" not in html and "fetch(" not in html
    (PUBLIC / "sample.html").write_text(html, encoding="utf-8")
    japanese = html.replace('<html lang="en"', '<html lang="ja"', 1)
    (PUBLIC / "sample.ja.html").write_text(japanese, encoding="utf-8")


def check_links(files):
    for name, content in files.items():
        if not name.endswith(".html"):
            continue
        html = content.decode()
        for link in re.findall(r'href="([^"]+)"', html):
            url = urlsplit(link)
            if url.scheme or url.netloc:
                continue
            target = PREFIX + unquote(url.path) if url.path else name
            assert target in files, (name, link)
            if url.fragment and target.endswith(".html"):
                assert f'id="{url.fragment}"' in files[target].decode(), (name, link)


def update():
    with ZipFile(KIT) as original:
        files = {name: original.read(name) for name in original.namelist()}
    for name in ("Calendar.html", "display.py", "requirements.txt", "Build-brief.md", "Build-brief.ja.md"):
        files[PREFIX+name] = (PUBLIC / name).read_bytes()
    files[PREFIX+"Start-Here.ja.html"] = (HERE / "Start-Here.ja.html").read_bytes()
    check_links(files)
    tmp = KIT.with_suffix(".new.zip")
    try:
        with ZipFile(tmp, "w") as output:
            for name, data in sorted(files.items()):
                meta = ZipInfo(name, (2026, 12, 31, 0, 0, 0))
                meta.create_system = 3
                meta.external_attr = 0o100644 << 16
                output.writestr(meta, data, compress_type=ZIP_DEFLATED, compresslevel=9)
        with ZipFile(tmp) as archive:
            assert archive.testzip() is None
        tmp.replace(KIT)
    finally:
        tmp.unlink(missing_ok=True)


if __name__ == "__main__":
    samples()
    update()
