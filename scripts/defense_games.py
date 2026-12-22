"""Steam 타워 디펜스 게임을 모아 data/defense_games.json을 만든다 (시장 조사 탭이 읽는다).
공개 Steam 페이지만 읽는다. 열쇠 없음, AI 없음, 비용 0. 하루 한 번 (.github/workflows/defense_games.yml)"""
import html, json, os, re, statistics, time, urllib.parse, urllib.request
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timedelta, timezone

TAG = 1645            # Steam 태그 '타워 디펜스'
PAGES = 10            # 관련도순 100개씩
KEEP = 150            # 화면에 보낼 게임 수 (리뷰 많은 순)
STORE = "https://store.steampowered.com/"
SEARCH = STORE + "search/results/?query&start={}&count=100&tags=" + str(TAG) + "&category1=998&infinite=1&l={}&cc=kr"
REVIEWS = "https://api.steampowered.com/" + "IUserReviewsService/GetAppReviews/v1/?input_json="
CCU = "https://api.steampowered.com/ISteamUserStats/GetNumberOfCurrentPlayers/v1/?appid="
OUT = os.path.join(os.path.dirname(__file__), "..", "data", "defense_games.json")
REVIEW_Q = {"filter": 1, "languages": ["all"], "review_type": 0, "purchase_type": 1, "num_per_page": 0, "cursor": "*", "filter_offtopic_activity": False}
ADULT = {"선정적 콘텐츠", "헨타이", "신체 노출", "성인"}   # 팀 화면에 띄우지 않는다
KST = timezone(timedelta(hours=9))


def get(url, tries=4):
    for i in range(tries):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"}), timeout=30) as r:
                return json.load(r)
        except Exception:
            if i == tries - 1:
                raise
            time.sleep(3 * (i + 1))


def date_iso(t):
    m = re.search(r"(\d{4})년\s*(\d{1,2})월\s*(\d{1,2})일", t)
    return "%s-%02d-%02d" % (m[1], int(m[2]), int(m[3])) if m else ""


def parse(page, names):
    """검색 결과 한 쪽 → 게임 목록. 대표 태그 7개 안에 타워 디펜스가 있는 것만 남긴다"""
    out = []
    for r in page.split("<a href=")[1:]:
        app = re.search(r'data-ds-appid="(\d+)"', r)
        ids = re.search(r'data-ds-tagids="\[([^\]]*)', r)
        name = re.search(r'<span class="title">(.*?)</span>', r)
        if not (app and ids and name):
            continue
        ids = [int(x) for x in ids[1].split(",") if x]
        if TAG not in ids:
            continue
        rel = re.search(r'search_released[^>]*>(.*?)</div>', r, re.S)
        tip = re.search(r'data-tooltip-html="([^"]*)"', r)
        rv = re.search(r"([\d,]+)개 중 (\d+)%", html.unescape(tip[1])) if tip else None
        price = re.search(r'data-price-final="(\d+)"', r)
        orig = re.search(r'discount_original_price">₩\s*([\d,]+)', r)
        tags = [names[i] for i in ids if i != TAG and i in names]
        if ADULT & set(tags):
            continue
        final = int(price[1]) // 100 if price else None
        out.append({"id": app[1], "name": html.unescape(name[1]).strip(), "date": date_iso(rel[1]) if rel else "",
                    "price": int(orig[1].replace(",", "")) if orig else final, "sale": final if orig else None,
                    "reviews": int(rv[1].replace(",", "")) if rv else 0,
                    "tags": tags})
    return out


def ccu(g):
    try:
        g["ccu"] = get(CCU + g["id"], 2)["response"].get("player_count")
    except Exception:
        g["ccu"] = None


def reviews(g):
    """검색 결과의 리뷰 수는 한국어 리뷰만일 때가 있어서, 모든 언어 합계를 따로 읽는다"""
    try:
        q = get(REVIEWS + urllib.parse.quote(json.dumps(dict(REVIEW_Q, appid=int(g["id"])))))["response"]["query_summary"]
        g["reviews"], g["pos"] = q["total_reviews"], round(100 * q["total_positive"] / q["total_reviews"])
    except Exception:
        g["reviews"], g["pos"] = 0, None


def main():
    names = {t["tagid"]: t["name"] for t in get(STORE + "tagdata/populartags/koreana")}
    seen = {}
    for p in range(PAGES):
        for g in parse(get(SEARCH.format(p * 100, "koreana"))["results_html"], names):
            seen.setdefault(g["id"], g)
        time.sleep(1)
    games = [g for g in seen.values() if g["date"]]
    if len(games) < 200:      # Steam 화면이 바뀌면 빈 결과로 덮어쓰지 않고 실패로 알린다
        raise SystemExit("게임을 %d개밖에 못 읽음: Steam 검색 화면이 바뀌었는지 확인" % len(games))
    cand = [g for g in games if g["reviews"] >= 10]
    with ThreadPoolExecutor(6) as ex:
        list(ex.map(reviews, cand))
    rated = [g for g in cand if g["reviews"] >= 50]
    if len(rated) < len(cand) * 0.5:
        raise SystemExit("리뷰를 못 읽은 게임이 너무 많음: %d / %d" % (len(rated), len(cand)))
    year = (datetime.now(KST) - timedelta(days=365)).strftime("%Y-%m-%d")
    order = sorted(rated, key=lambda g: -g["reviews"])
    top = order[:KEEP] + [g for g in order[KEEP:] if g["date"] >= year]     # 리뷰 많은 게임 + 최근 1년 신작
    with ThreadPoolExecutor(8) as ex:
        list(ex.map(ccu, top))
    tags = {}
    for g in rated:
        for t in g["tags"]:
            tags.setdefault(t, []).append(g)
    combos = [{"tag": t, "n": len(L), "pos": round(statistics.median(g["pos"] for g in L)), "reviews": round(statistics.median(g["reviews"] for g in L))}
              for t, L in tags.items() if len(L) >= 15]
    paid = [g["price"] for g in rated if g["price"]]
    out = {"built": datetime.now(KST).strftime("%Y-%m-%d %H:%M"), "scanned": len(games), "rated": len(rated),
           "price_median": round(statistics.median(paid)), "pos_median": round(statistics.median(g["pos"] for g in rated)),
           "combos": sorted(combos, key=lambda c: -c["n"]), "games": top}
    with open(OUT, "w", encoding="utf-8") as f:
        json.dump(out, f, ensure_ascii=False, separators=(",", ":"))
        f.write("\n")
    print("디펜스 게임 %d개 중 리뷰 50개 이상 %d개, 화면용 %d개" % (len(games), len(rated), len(top)))


if __name__ == "__main__":
    main()
