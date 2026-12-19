"""Fetch hourly forecasts from MET Norway for every point in points.json
and write data/<site>.json for the pages (96 hours from today 00:00 JST).

Data: MET Norway Locationforecast 2.0, CC BY 4.0 (https://api.met.no/).
"""
import json, os, time, urllib.request, urllib.error
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timedelta, timezone

UA = "mieru-yoho/1.0 https://github.com/mieru-yoho"
API = "https://api.met.no/weatherapi/locationforecast/2.0/complete?lat={:.4f}&lon={:.4f}"
JST = timezone(timedelta(hours=9))
HOURS = 96


def get(lat, lon):
    req = urllib.request.Request(API.format(lat, lon), headers={"User-Agent": UA})
    for attempt in range(3):
        try:
            with urllib.request.urlopen(req, timeout=30) as r:
                return json.load(r)
        except urllib.error.HTTPError as e:
            if e.code in (429, 500, 502, 503) and attempt < 2:
                time.sleep(5 * (attempt + 1))
                continue
            raise
        except urllib.error.URLError:
            if attempt < 2:
                time.sleep(5)
                continue
            raise


def series(body, t0):
    """Hourly arrays from t0 (JST midnight) for HOURS hours."""
    rows = {}
    for ts in body["properties"]["timeseries"]:
        t = datetime.fromisoformat(ts["time"].replace("Z", "+00:00"))
        d = ts["data"]["instant"]["details"]
        if "next_1_hours" in ts["data"]:
            pr, span = ts["data"]["next_1_hours"]["details"].get("precipitation_amount", 0), 1
        elif "next_6_hours" in ts["data"]:
            pr, span = ts["data"]["next_6_hours"]["details"].get("precipitation_amount", 0) / 6, 6
        else:
            pr, span = 0, 1
        rows[t] = (d, pr, span)
    times = sorted(rows)
    out = {k: [] for k in ("cc", "low", "mid", "rh", "pr", "t")}
    for h in range(HOURS):
        t = t0 + timedelta(hours=h)
        # latest step at or before t; before the first step use the first one
        past = [x for x in times if x <= t]
        src = past[-1] if past else times[0]
        d, pr, span = rows[src]
        if past and (t - src) >= timedelta(hours=span) and src == times[-1]:
            pr = 0  # beyond the forecast range
        out["cc"].append(round(d.get("cloud_area_fraction", 50)))
        out["low"].append(round(d.get("cloud_area_fraction_low", d.get("cloud_area_fraction", 50))))
        out["mid"].append(round(d.get("cloud_area_fraction_medium", 0)))
        out["rh"].append(round(d.get("relative_humidity", 60)))
        out["pr"].append(round(pr, 2))
        out["t"].append(round(d.get("air_temperature", 10), 1))
    return out


def main():
    pts = json.load(open("points.json"))
    os.makedirs("data", exist_ok=True)
    now = datetime.now(JST)
    t0 = now.replace(hour=0, minute=0, second=0, microsecond=0)
    # 4件ずつ並列に取得する（MET Norway の上限は毎秒20件。1件ずつだと約2分かかり、Actions の時間を使いすぎるため）
    with ThreadPoolExecutor(max_workers=4) as ex:
        results = {site: list(ex.map(lambda p: series(get(p[0], p[1]), t0), plist)) for site, plist in pts.items()}
    for site, points in results.items():
        json.dump({"updated": now.isoformat(timespec="minutes"), "t0": t0.isoformat(),
                   "source": "MET Norway (CC BY 4.0)", "points": points},
                  open(f"data/{site}.json", "w"), separators=(",", ":"))
        print(site, len(points), "points")


if __name__ == "__main__":
    main()
