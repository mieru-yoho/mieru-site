"""Post today's card to X and Instagram.

Each network runs only when its secrets are set, so the workflow is safe to
run before the accounts exist. Usage: python social/post.py fuji|meteor

X secrets:          X_CLIENT_ID, X_CLIENT_SECRET, X_TOKEN_KEY (+ social/x_token.enc from "Connect X")
Instagram secrets:  IG_USER_ID, IG_ACCESS_TOKEN
"""
import base64, hashlib, json, os, sys, time, urllib.parse, urllib.request

env = os.environ.get
kind = sys.argv[1] if len(sys.argv) > 1 else "fuji"


TOKEN_FILE = "social/x_token.enc"


def _key():
    return hashlib.sha256(env("X_TOKEN_KEY").encode()).digest()


def decrypt(blob):
    from cryptography.hazmat.primitives.ciphers.aead import AESGCM
    raw = base64.b64decode(blob.strip())
    return AESGCM(_key()).decrypt(raw[:12], raw[12:], None).decode()


def encrypt(text):
    from cryptography.hazmat.primitives.ciphers.aead import AESGCM
    iv = os.urandom(12)
    return base64.b64encode(iv + AESGCM(_key()).encrypt(iv, text.encode(), None)).decode()


def refresh_x():
    """Swap the stored refresh token for a new access token and save the new refresh token first."""
    cid, sec = env("X_CLIENT_ID"), env("X_CLIENT_SECRET")
    rt = decrypt(open(TOKEN_FILE).read())
    body = urllib.parse.urlencode({"grant_type": "refresh_token", "refresh_token": rt, "client_id": cid}).encode()
    auth = base64.b64encode(f"{cid}:{sec}".encode()).decode()
    req = urllib.request.Request("https://api.x.com/2/oauth2/token", data=body, method="POST",
                                 headers={"Content-Type": "application/x-www-form-urlencoded", "Authorization": "Basic " + auth})
    with urllib.request.urlopen(req, timeout=30) as r:
        j = json.load(r)
    open(TOKEN_FILE, "w").write(encrypt(j["refresh_token"]) + "\n")  # single-use: keep the new one right away
    return j["access_token"]


def post_x():
    if not all(env(k) for k in ("X_CLIENT_ID", "X_CLIENT_SECRET", "X_TOKEN_KEY")) or not os.path.exists(TOKEN_FILE):
        print("X: not connected yet, skipped")
        return
    token = refresh_x()
    req = urllib.request.Request("https://api.x.com/2/tweets", data=json.dumps({"text": post["x"]}).encode(), method="POST",
                                 headers={"Authorization": "Bearer " + token, "Content-Type": "application/json"})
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


if kind == "connect":  # verify a freshly pasted token and rotate it once
    refresh_x()
    print("X: connected")
    sys.exit(0)
post = json.load(open(f"social/out/{kind}.json"))
failed = False
for fn in (post_x, post_instagram):
    try:
        fn()
    except Exception as e:  # keep the other network going
        failed = True
        body = e.read().decode()[:300] if hasattr(e, "read") else ""
        print(fn.__name__, "failed:", e, body)
sys.exit(1 if failed else 0)
