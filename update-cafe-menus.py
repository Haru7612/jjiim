"""Refresh the drink catalog from the three brands' public Korean menu pages."""
import html
import json
import re
import urllib.parse
import urllib.request
from datetime import datetime
from pathlib import Path
from zoneinfo import ZoneInfo

ROOT = Path(__file__).resolve().parent
HEADERS = {"User-Agent": "Mozilla/5.0"}


def get(url):
    with urllib.request.urlopen(urllib.request.Request(url, headers=HEADERS), timeout=30) as response:
        return response.read().decode("utf-8")


def clean(value):
    return html.unescape(re.sub(r"<[^>]+>", "", value)).strip()


def unique(items):
    return list(dict.fromkeys(item for item in items if item))


def starbucks():
    categories = ["W0000171", "W0000060", "W0000003", "W0000004", "W0000005",
                  "W0000422", "W0000061", "W0000075", "W0000053", "W0000062"]
    names = []
    for category in categories:
        data = urllib.parse.urlencode({"CATE_CD": category, "SOLD_OUT": "1"}).encode()
        request = urllib.request.Request(
            "https://www.starbucks.co.kr/menu/productListAjax.do", data=data,
            headers={**HEADERS, "X-Requested-With": "XMLHttpRequest",
                     "Referer": "https://www.starbucks.co.kr/menu/drink_list.do",
                     "Content-Type": "application/x-www-form-urlencoded; charset=UTF-8"})
        with urllib.request.urlopen(request, timeout=30) as response:
            products = json.load(response)["list"]
        names.extend(clean(p["product_NM"]) for p in products if p.get("sold_OUT") != "Y")
    return unique(names)


def mammoth():
    names = []
    for category in ["C", "D", "N", "T", "B", "R"]:
        page = get(f"https://mmthcoffee.com/sub/menu/list_sub.php?menuType={category}")
        names.extend(clean(n) for n in re.findall(
            r"""<div\s+class=['"]txt_wrap['"]>\s*<strong[^>]*>(.*?)</strong>""", page, re.S | re.I))
    return unique(names)


def bombom():
    names = []
    # The new-products and side-menu pages also contain food.
    for number in range(2, 9):
        page = get(f"https://cafebombom.co.kr/theme/nero/subpage/brand/menu_{number:02}.php")
        names.extend(clean(n) for n in re.findall(
            r'<div\s+class="name_box">\s*<h2[^>]*>(.*?)</h2>', page, re.S | re.I))
    return unique(names)


if __name__ == "__main__":
    catalog = {"updated": datetime.now(ZoneInfo("Asia/Seoul")).strftime("%Y-%m-%d"),
               "brands": {"starbucks": starbucks(), "mammoth": mammoth(), "compose": bombom()}}
    if any(len(names) < 20 for names in catalog["brands"].values()):
        raise RuntimeError("Unexpectedly short catalog; inspect the official pages before publishing.")
    (ROOT / "cafe-menus.js").write_text(
        "window.JJIIM_CAFE_MENUS = " + json.dumps(catalog, ensure_ascii=False, indent=2) + ";\n",
        encoding="utf-8")
    for brand, names in catalog["brands"].items():
        print(brand, len(names))
