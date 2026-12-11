"""Post today's card to X and Instagram.

Each network runs only when its secrets are set, so the workflow is safe to
run before the accounts exist. Usage: python social/post.py fuji|meteor

X secrets:          X_CLIENT_ID, X_CLIENT_SECRET, X_TOKEN_KEY, and X_REFRESH_TOKEN (from the Developer Console)
                    or social/x_token.enc from "Connect X"; the rotated token is saved to x_token.enc
Bluesky secrets:    BSKY_HANDLE, BSKY_APP_PASSWORD (an app password, not the login password)
Instagram secrets:  IG_USER_ID, IG_ACCESS_TOKEN
"""
import base64, hashlib, json, os, re, struct, subprocess, sys, time, urllib.error, urllib.parse, urllib.request
from datetime import datetime, timezone

env = os.environ.get
kind = sys.argv[1] if len(sys.argv) > 1 else "fuji"


TOKEN_FILE = "social/x_token.enc"
MARK_FILE = "social/x_token.src"  # hash of the last X_REFRESH_TOKEN secret that was used


def _key(p=None):
    p = (env("X_TOKEN_KEY") or "").strip() if p is None else p
    return hashlib.sha256(p.encode()).digest()


def decrypt(blob):
    """Decrypt with the trimmed passphrase; older blobs may have used it untrimmed or with a newline."""
    from cryptography.hazmat.primitives.ciphers.aead import AESGCM
    raw = base64.b64decode(blob.strip())
    p = env("X_TOKEN_KEY") or ""
    for cand in dict.fromkeys([p.strip(), p, p.strip() + "\n", p.strip() + "\r\n", p.strip() + " "]):
        try:
            return AESGCM(_key(cand)).decrypt(raw[:12], raw[12:], None).decode()
        except Exception:
            pass
    raise ValueError("cannot decrypt: X_TOKEN_KEY differs between GitHub and Cloudflare")


def encrypt(text):
    from cryptography.hazmat.primitives.ciphers.aead import AESGCM
    iv = os.urandom(12)
    return base64.b64encode(iv + AESGCM(_key()).encrypt(iv, text.encode(), None)).decode()


def _swap(rt):
    """Swap the refresh token through the site's /social/token function, which holds the client secret.
    Both directions are encrypted with X_TOKEN_KEY, so only this workflow can use it."""
    req = urllib.request.Request("https://mieru-yoho.pages.dev/social/token", data=encrypt(rt).encode(), method="POST",
                                 headers={"Content-Type": "text/plain", "User-Agent": "mieru-yoho-bot"})
    try:
        with urllib.request.urlopen(req, timeout=30) as r:
            return json.loads(decrypt(r.read().decode()))
    except urllib.error.HTTPError as e:
        body = e.read().decode(errors="replace")
        try:
            body = decrypt(body)
        except Exception:
            pass
        raise RuntimeError(f"token swap failed {e.code}: {body[:300]}")


def refresh_x():
    """Swap a refresh token for an access token and save the new (single-use) refresh token right away.
    A newly pasted X_REFRESH_TOKEN secret wins over the saved one; once used, its hash is remembered."""
    seed = env("X_REFRESH_TOKEN") or ""
    mark = hashlib.sha256(seed.encode()).hexdigest()[:16] if seed else ""
    last = open(MARK_FILE).read().strip() if os.path.exists(MARK_FILE) else ""
    j = None
    if seed and mark != last:
        try:
            j = _swap(seed)
        except Exception as e:
            if not os.path.exists(TOKEN_FILE):
                raise
            print("X: secret token not usable, using the saved one:", e)
        open(MARK_FILE, "w").write(mark + "\n")
    if j is None:
        j = _swap(decrypt(open(TOKEN_FILE).read()))
    open(TOKEN_FILE, "w").write(encrypt(j["refresh_token"]) + "\n")
    return j["access_token"]


def post_x():
    if not env("X_TOKEN_KEY") or not (os.path.exists(TOKEN_FILE) or env("X_REFRESH_TOKEN")):
        print("X: not connected yet, skipped")
        return
    token = refresh_x()
    body = {"text": post["x"]}
    try:  # attach the card image (needs the media.write scope); fall back to text only
        img = base64.b64encode(open(f"social/out/{kind}.png", "rb").read()).decode()
        up = urllib.request.Request("https://api.x.com/2/media/upload", data=json.dumps({"media": img, "media_category": "tweet_image"}).encode(),
                                    method="POST", headers={"Authorization": "Bearer " + token, "Content-Type": "application/json"})
        with urllib.request.urlopen(up, timeout=60) as r:
            body["media"] = {"media_ids": [json.load(r)["data"]["id"]]}
    except Exception as e:
        print("X image upload failed, posting text only:", e, e.read().decode()[:200] if hasattr(e, "read") else "")
    req = urllib.request.Request("https://api.x.com/2/tweets", data=json.dumps(body).encode(), method="POST",
                                 headers={"Authorization": "Bearer " + token, "Content-Type": "application/json"})
    with urllib.request.urlopen(req, timeout=30) as r:
        print("X:", r.status, r.read().decode()[:200])


BSKY = "https://bsky.social/xrpc/"
SITE = "https://mieru-yoho.pages.dev"


def bsky_call(method, body, token=None, ctype="application/json"):
    headers = {"Content-Type": ctype}
    if token:
        headers["Authorization"] = "Bearer " + token
    data = body if isinstance(body, bytes) else json.dumps(body).encode()
    req = urllib.request.Request(BSKY + method, data=data, method="POST", headers=headers)
    with urllib.request.urlopen(req, timeout=60) as r:
        return json.load(r)


def facets(text, link):
    """Byte-offset facets so hashtags and the page link are clickable."""
    out, b = [], text.encode()
    for m in re.finditer(r"#[^\s#]+", text):
        s = len(text[:m.start()].encode())
        out.append({"index": {"byteStart": s, "byteEnd": s + len(m.group().encode())},
                    "features": [{"$type": "app.bsky.richtext.facet#tag", "tag": m.group()[1:]}]})
    if link:
        s = b.rfind(link[0].encode())
        if s >= 0:
            out.append({"index": {"byteStart": s, "byteEnd": s + len(link[0].encode())},
                        "features": [{"$type": "app.bsky.richtext.facet#link", "uri": link[1]}]})
    return out


def post_bluesky():
    handle, pw = env("BSKY_HANDLE"), env("BSKY_APP_PASSWORD")
    if not (handle and pw):
        print("Bluesky: secrets not set, skipped")
        return
    s = bsky_call("com.atproto.server.createSession", {"identifier": handle, "password": pw})
    tok, did = s["accessJwt"], s["did"]
    png = f"social/out/{kind}.png"
    if os.path.getsize(png) > 950_000:  # Bluesky caps images near 1 MB
        subprocess.run(["rsvg-convert", "-w", "800", f"social/out/{kind}.svg", "-o", "/tmp/bsky.png"], check=True)
        png = "/tmp/bsky.png"
    img = open(png, "rb").read()
    w, h = struct.unpack(">II", img[16:24])
    blob = bsky_call("com.atproto.repo.uploadBlob", img, tok, "image/png")["blob"]
    page = {"fuji": "fuji", "gem": "geminids"}.get(kind, "meteor")
    label = f"mieru-yoho.pages.dev/{page}"
    text = post["x"].strip()
    link = None
    if len(text) + len(label) + 4 <= 300:
        text += "\n\n👉 " + label
        link = (label, f"{SITE}/{page}")
    record = {"$type": "app.bsky.feed.post", "text": text, "langs": ["ja"],
              "createdAt": datetime.now(timezone.utc).isoformat().replace("+00:00", "Z"),
              "facets": facets(text, link),
              "embed": {"$type": "app.bsky.embed.images",
                        "images": [{"alt": post.get("alt", ""), "image": blob, "aspectRatio": {"width": w, "height": h}}]}}
    r = bsky_call("com.atproto.repo.createRecord", {"repo": did, "collection": "app.bsky.feed.post", "record": record}, tok)
    print("Bluesky:", r.get("uri"))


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
only = [x.strip() for x in (env("ONLY") or "").split(",") if x.strip()]  # e.g. ONLY=x for a test run
for fn in (post_x, post_bluesky, post_instagram):
    if only and fn.__name__.split("_", 1)[1] not in only:
        continue
    try:
        fn()
    except Exception as e:  # keep the other network going
        failed = True
        body = e.read().decode()[:300] if hasattr(e, "read") else ""
        print(fn.__name__, "failed:", e, body)
sys.exit(1 if failed else 0)
