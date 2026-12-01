#!/usr/bin/env python3
"""
r1 — write mode. open the real site and write your own words over the old ones.

    python3 desk/write.py         # opens http://127.0.0.1:8485

Click any text on the page. The old words stay behind, faded, while you type
yours over them. Drafts live in the browser until you hit "save to files"
(or ⌘S), which writes them into the HTML. Check `git diff`, then deploy.

Pages built from markdown (blog, album) are written in desk.py instead.
Local only; never deploy this.
"""
import hashlib, json, mimetypes, os, re, sys, urllib.parse, webbrowser
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
PORT = int(os.environ.get("WRITE_PORT", "8485"))

# Pages desk/build.py rewrites on every build; edits here would be lost.
GENERATED = re.compile(r"^(blog\.html|album\.html|blog/[^/]+\.html)$")

# Tags that can hold copy. The browser decides which ones are real text blocks.
TAGS = ("h1|h2|h3|h4|h5|h6|p|li|blockquote|figcaption|dt|dd|td|th|caption|summary|"
        "label|button|a|span|div|small|strong|em|b|i|s|u|code|time|cite|q")
OPEN = re.compile(r"<(" + TAGS + r")(?=[\s>/])", re.I)
SKIP = re.compile(r"<!--.*?-->|<(script|style|svg|textarea|template|head|noscript)\b.*?</\1\s*>", re.S | re.I)


def sha(b):
    return hashlib.sha1(b).hexdigest()


def annotate(src):
    """Mark each candidate tag with data-w=<offset of its '<' in the source file>."""
    skips = [(m.start(), m.end()) for m in SKIP.finditer(src)]
    out, last, k = [], 0, 0
    for m in OPEN.finditer(src):
        while k < len(skips) and skips[k][1] <= m.start():
            k += 1
        if k < len(skips) and skips[k][0] <= m.start() < skips[k][1]:
            continue
        out += [src[last:m.end()], f' data-w="{m.start()}"']
        last = m.end()
    out.append(src[last:])
    return "".join(out)


def tag_end(src, i):
    q = None
    while i < len(src):
        c = src[i]
        if q:
            if c == q:
                q = None
        elif c in "\"'":
            q = c
        elif c == ">":
            return i + 1
        i += 1
    raise ValueError("unclosed tag")


def inner_span(src, at, tag):
    """(start, end) of the inner HTML of the element whose '<' is at `at`."""
    m = OPEN.match(src, at)
    if not m or m.group(1).lower() != tag.lower():
        raise ValueError(f"no <{tag}> at {at}; the file changed, reload the page")
    start = tag_end(src, at)
    pat = re.compile(r"<(/?)" + re.escape(tag) + r"(?=[\s>/])", re.I)
    depth, pos = 1, start
    while True:
        m = pat.search(src, pos)
        if not m:
            raise ValueError(f"no closing </{tag}> for the one at {at}")
        depth += -1 if m.group(1) else 1
        if depth == 0:
            return start, m.start()
        pos = tag_end(src, m.start())


def fit(old, new):
    """Keep the source's indentation when the old content spanned lines."""
    if "\n" not in old:
        return new.replace("\n", "")
    lead = re.match(r"\s*", old).group(0)
    trail = re.search(r"\s*$", old).group(0)
    indent = lead.split("\n")[-1]
    return lead + ("\n" + indent).join(new.split("\n")) + trail


def apply_edits(src, edits):
    spans = []
    for e in edits:
        s, t = inner_span(src, int(e["at"]), e["tag"])
        spans.append((s, t, e["html"]))
    spans.sort(reverse=True)
    for (s, t, _), (s2, t2, _) in zip(spans, spans[1:]):
        if t2 > s:
            raise ValueError("two edits overlap; reload the page")
    for s, t, html in spans:
        src = src[:s] + fit(src[s:t], html) + src[t:]
    return src


def resolve(path):
    rel = urllib.parse.unquote(path).lstrip("/")
    full = os.path.realpath(os.path.join(ROOT, rel))
    if full != ROOT and not full.startswith(ROOT + os.sep):
        return None, None
    if os.path.isdir(full):
        full = os.path.join(full, "index.html")
    return full, os.path.relpath(full, ROOT).replace(os.sep, "/")


class H(BaseHTTPRequestHandler):
    def log_message(self, *a):
        pass

    def send(self, code, body, ctype="text/html; charset=utf-8", extra=()):
        if isinstance(body, str):
            body = body.encode("utf-8")
        self.send_response(code)
        self.send_header("Content-Type", ctype)
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        for k, v in extra:
            self.send_header(k, v)
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        url = urllib.parse.urlparse(self.path)
        if url.path == "/__write/write.js":
            return self.send(200, open(os.path.join(HERE, "write.js"), "rb").read(), "text/javascript; charset=utf-8")
        full, rel = resolve(url.path)
        if not full:
            return self.send(404, "not found", "text/plain")
        if (os.path.isdir(os.path.join(ROOT, url.path.lstrip("/"))) and not url.path.endswith("/")):
            return self.send(308, "", extra=[("Location", url.path + "/")])
        if not os.path.isfile(full):
            return self.send(404, "not found", "text/plain")
        raw = open(full, "rb").read()
        if not rel.endswith(".html"):
            ctype = mimetypes.guess_type(full)[0] or "application/octet-stream"
            return self.send(200, raw, ctype)
        src = raw.decode("utf-8")
        generated = bool(GENERATED.match(rel))
        page = src if generated else annotate(src)
        if "raw" in urllib.parse.parse_qs(url.query):
            return self.send(200, page)
        boot = json.dumps({"path": rel, "sha": sha(raw), "generated": generated})
        tag = f'<script>window.__W={boot}</script><script src="/__write/write.js"></script>'
        i = page.lower().rfind("</body>")
        page = page[:i] + tag + page[i:] if i >= 0 else page + tag
        self.send(200, page)

    def do_POST(self):
        if self.path != "/__write/save":
            return self.send(404, "not found", "text/plain")
        try:
            data = json.loads(self.rfile.read(int(self.headers.get("Content-Length", 0))))
            full, rel = resolve(data["path"])
            if not full or not rel.endswith(".html") or not os.path.isfile(full) or GENERATED.match(rel):
                raise ValueError("that page can't be saved from here")
            raw = open(full, "rb").read()
            if sha(raw) != data["sha"]:
                return self.send(409, json.dumps({"error": f"{rel} changed on disk since you opened it. "
                                                  "Your drafts are kept; reload the page and save again."}),
                                 "application/json")
            out = apply_edits(raw.decode("utf-8"), data["edits"])
            with open(full, "w", encoding="utf-8", newline="") as fh:
                fh.write(out)
            print(f"saved {len(data['edits'])} block(s) to {rel}")
            self.send(200, json.dumps({"ok": True, "saved": len(data["edits"]), "file": rel}), "application/json")
        except Exception as e:  # noqa: BLE001
            self.send(400, json.dumps({"error": str(e)}), "application/json")


if __name__ == "__main__":
    srv = ThreadingHTTPServer(("127.0.0.1", PORT), H)
    url = f"http://127.0.0.1:{PORT}/"
    print(f"write mode on {url}  (ctrl-c to stop)")
    if "--no-open" not in sys.argv:
        webbrowser.open(url)
    try:
        srv.serve_forever()
    except KeyboardInterrupt:
        pass
