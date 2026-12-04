"""Post today's card to X and Instagram.

Each network runs only when its secrets are set, so the workflow is safe to
run before the accounts exist. Usage: python social/post.py fuji|meteor

X secrets:          X_API_KEY, X_API_SECRET, X_ACCESS_TOKEN, X_ACCESS_SECRET
Instagram secrets:  IG_USER_ID, IG_ACCESS_TOKEN
"""
import base64, hashlib, hmac, json, os, sys, time, urllib.parse, urllib.request, uuid

kind = "meteor" if len(sys.argv) > 1 and sys.argv[1] == "meteor" else "fuji"
post = json.load(open(f"social/out/{kind}.json"))
env = os.environ.get


def q(s):
    return urllib.parse.quote(str(s), safe="~")


def post_x():
    keys = [env(k) for k in ("X_API_KEY", "X_API_SECRET", "X_ACCESS_TOKEN", "X_ACCESS_SECRET")]
    if not all(keys):
        print("X: secrets not set, skipped")
        return
    ck, cs, tk, ts = keys
    url = "https://api.x.com/2/tweets"
    oauth = {"oauth_consumer_key": ck, "oauth_nonce": uuid.uuid4().hex, "oauth_signature_method": "HMAC-SHA1",
             "oauth_timestamp": str(int(time.time())), "oauth_token": tk, "oauth_version": "1.0"}
    base = "&".join(["POST", q(url), q("&".join(f"{q(k)}={q(v)}" for k, v in sorted(oauth.items())))])
    oauth["oauth_signature"] = base64.b64encode(hmac.new(f"{q(cs)}&{q(ts)}".encode(), base.encode(), hashlib.sha1).digest()).decode()
    auth = "OAuth " + ", ".join(f'{q(k)}="{q(v)}"' for k, v in sorted(oauth.items()))
    req = urllib.request.Request(url, data=json.dumps({"text": post["x"]}).encode(), method="POST",
                                 headers={"Authorization": auth, "Content-Type": "application/json"})
    with urllib.request.urlopen(req, timeout=30) as r:
        print("X:", r.status, r.read().decode()[:200])


def graph(path, params, method="POST"):
    ver = env("IG_GRAPH_VERSION") or "v21.0"
    data = urllib.parse.urlencode(params).encode()
    url = f"https://graph.facebook.com/{ver}/{path}"
    if method == "GET":
        req = urllib.request.Request(url + "?" + data.decode())
    else:
        req = urllib.request.Request(url, data=data, method="POST")
    with urllib.request.urlopen(req, timeout=60) as r:
        return json.load(r)


def post_instagram():
    uid, tok = env("IG_USER_ID"), env("IG_ACCESS_TOKEN")
    if not (uid and tok):
        print("Instagram: secrets not set, skipped")
        return
    image = post["image"] + "?v=" + str(int(time.time()))
    c = graph(f"{uid}/media", {"image_url": image, "caption": post["instagram"], "alt_text": post["alt"], "access_token": tok})
    cid = c["id"]
    for _ in range(20):
        st = graph(cid, {"fields": "status_code", "access_token": tok}, "GET").get("status_code")
        if st == "FINISHED":
            break
        if st == "ERROR":
            raise SystemExit("Instagram: media processing failed")
        time.sleep(5)
    print("Instagram:", graph(f"{uid}/media_publish", {"creation_id": cid, "access_token": tok}))


failed = False
for fn in (post_x, post_instagram):
    try:
        fn()
    except Exception as e:  # keep the other network going
        failed = True
        body = e.read().decode()[:300] if hasattr(e, "read") else ""
        print(fn.__name__, "failed:", e, body)
sys.exit(1 if failed else 0)
