"""Check the checked-in site without a network connection. Run with Python 3.9+."""
import argparse
from base64 import b64encode
from collections import Counter, defaultdict
from datetime import date, datetime
from functools import lru_cache
from hashlib import sha256
from html.parser import HTMLParser
import json
from pathlib import Path
import re
import sys
from urllib.parse import unquote, urljoin, urlsplit
import xml.etree.ElementTree as ET

ROOT = Path(__file__).resolve().parents[1]
SITE = "https://ranausman.dev"
FILES = sorted(p for p in ROOT.rglob("*.html") if not any(
    part.startswith(".") or part in ("tests", "node_modules") for part in p.relative_to(ROOT).parts))
ASSETS = re.compile(r'((?:src|href)=")(/[\w./-]+\.(?:js|css|woff2))(?:\?v=[\w.-]+)?(")')
FONTS = re.compile(r"(url\(')(fonts/[\w.-]+\.woff2)(?:\?v=[\w.-]+)?('\))")
errors = []
FEED_HOSTS = {"https://" + host for host in (
    "therecord.media", "www.darkreading.com", "www.eff.org", "www.wired.com",
    "blog.google", "www.nasa.gov", "thequantuminsider.com", "blogs.nvidia.com")}
ANALYTICS = {"https://www.googletagmanager.com", "https://*.google-analytics.com"}


@lru_cache(None)
def version(path):
    return "v=ru-" + sha256(path.read_bytes()).hexdigest()[:12]


def refresh(path, pattern, base):
    source = path.read_text(encoding="utf-8")

    def replace(match):
        left, url, right = match.groups()
        return left + url + "?" + version(base / url.lstrip("/")) + right

    updated = pattern.sub(replace, source)
    if source != updated:
        path.write_text(updated, encoding="utf-8")
        print("Updated", path.relative_to(ROOT))


class Page(HTMLParser):
    def __init__(self, path):
        super().__init__()
        self.url = "/" + path.relative_to(ROOT).as_posix().removesuffix("index.html")
        self.ids, self.fields = Counter(), defaultdict(list)
        self.refs, self.schema, self.labels = [], [], []
        self.in_head = self.in_main = False
        self.collect = None
        self.feed(path.read_text(encoding="utf-8"))
        self.close()

    def check(self, ok, message):
        if not ok:
            errors.append(self.url + " — " + message)

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        self.safety(tag, a)
        if tag == "head":
            self.in_head = True
        if tag == "main":
            self.in_main = True
        if "id" in a:
            self.ids[a["id"]] += 1
        for ref in ("aria-labelledby", "aria-describedby", "aria-controls", "for"):
            self.labels.extend(a.get(ref, "").split())
        if tag == "title" and self.in_head or tag == "h1":
            self.collect = tag
            self.fields[tag].append("")
        if tag == "meta":
            self.fields[a.get("property", a.get("name", ""))].append(a.get("content", ""))
        if tag == "main" and "data-catalog" in a:
            self.fields["index-url"].append(a["data-catalog"])
            self.fields["index-integrity"].append(a.get("data-integrity", ""))
        if tag == "link" and "canonical" in a.get("rel", "").split():
            self.fields["canonical"].append(a.get("href", ""))
        if tag == "script" and a.get("type") == "application/ld+json":
            self.collect = "ld"
            self.fields["ld"].append("")
        if tag == "time" and self.in_main and "datetime" in a:
            self.fields["dates"].append(a["datetime"])
        if tag == "img":
            self.check("alt" in a and a.get("width") and a.get("height"), "Check image " + a.get("src", ""))
        for key in ("src", "href", "poster"):
            if key in a:
                self.refs.append((tag, a[key], self.in_main))

    def handle_endtag(self, tag):
        if tag == "head":
            self.in_head = False
        if tag == "main":
            self.in_main = False
        if tag == self.collect or tag == "script" and self.collect == "ld":
            self.collect = None

    def handle_data(self, data):
        if self.collect:
            self.fields[self.collect][-1] += data

    def one(self, key):
        values = self.fields[key]
        self.check(len(values) == 1 and values[0].strip(), "Expected one nonempty " + key)
        return values[0].strip() if values else ""

    def safety(self, tag, attrs):
        if tag == "meta" and attrs.get("http-equiv", "").lower() == "content-security-policy":
            self.check(self.in_head, "Place CSP in head")
            self.fields["csp"].append(attrs.get("content", ""))
        self.check(not any(k.startswith("on") or k in {"style", "srcdoc", "ping"} for k in attrs),
                   "Unexpected inline behavior on " + tag)
        self.check(tag not in {"base", "iframe", "object", "embed", "style"}, "Unexpected " + tag)
        if tag == "script" and "src" not in attrs:
            self.check(attrs.get("type") == "application/ld+json", "Unexpected inline script")
        if tag in {"link", "script"}:
            self.check(bool(self.fields["csp"]), "CSP should precede scripts and resources")
        if attrs.get("target", "").lower() == "_blank":
            self.check("noopener" in attrs.get("rel", "").lower().split(), "Check new-tab isolation")
        for key in ("src", "href", "xlink:href", "poster", "action", "formaction"):
            if key not in attrs:
                continue
            raw = attrs[key].strip()
            url = urlsplit(raw)
            local = not url.scheme and not url.netloc and not raw.startswith("//")
            allowed = local or (url.scheme == "https" and url.hostname and not url.username and not url.password)
            self.check((allowed or (tag == "a" and url.scheme in {"mailto", "tel"})) and "\\" not in raw,
                       "Check URL on " + tag)
            if key in {"src", "poster"} or tag == "link" and attrs.get("rel") != "canonical":
                self.check(local, "Unexpected remote resource on " + tag)
            if self.in_main and self.url.startswith("/skills/") and not local:
                self.check(tag == "a" and url.hostname == "github.com" and
                           attrs.get("target") == "_blank" and "noreferrer" in attrs.get("rel", "").split(),
                           "Check skill source destination")

    def policy(self):
        # Browser controls shared by every template, including the error page.
        parts = [s.split() for s in self.one("csp").split(";") if s.strip()]
        actual = {key: set(values) for key, *values in parts}
        self.check(len(actual) == len(parts), "Duplicate CSP directive")
        expected = {key: {"'none'"} for key in ("default-src", "script-src-attr", "style-src-attr",
                    "object-src", "frame-src", "worker-src", "manifest-src", "base-uri", "form-action")}
        for key in ("script-src", "style-src", "font-src", "img-src", "connect-src"):
            expected[key] = {"'self'"}
        if self.url != "/404.html":
            expected["script-src-elem"] = {"'self'", "https://www.googletagmanager.com/gtag/"}
            expected["img-src"] |= ANALYTICS
            expected["connect-src"] |= ANALYTICS | {"https://*.analytics.google.com"}
        if self.url == "/cyber-news/":
            expected["connect-src"] |= FEED_HOSTS
        self.check(actual.pop("media-src", None) in ({"'none'"}, {"'self'"}), "Check media policy")
        for key in set(actual) | set(expected):
            self.check(actual.get(key) == expected.get(key), "Check CSP " + key)
        self.check(self.one("referrer") in {"strict-origin-when-cross-origin", "no-referrer"},
                   "Check cross-origin referrer policy")

    def dates(self, article):
        # Accept honest day precision. When a time is supplied it needs an offset.
        values = {}
        for key in ("datePublished", "dateModified"):
            raw = article.get(key)
            if raw is None:
                continue
            try:
                if re.fullmatch(r"\d{4}-\d{2}-\d{2}", raw):
                    values[key] = date.fromisoformat(raw)
                else:
                    stamp = datetime.fromisoformat(raw.replace("Z", "+00:00"))
                    self.check("T" in raw and stamp.utcoffset() is not None, key + " needs a timezone")
                    values[key] = stamp.date()
            except (ValueError, TypeError):
                self.check(False, "Invalid " + key)
        published = values.get("datePublished")
        if published:
            day = published.isoformat()
            self.check(day in [v[:10] for v in self.fields["dates"]], "Publication date differs from visible date")
            self.check(self.one("article:published_time")[:10] == day, "Open Graph date mismatch")
            self.check(values.get("dateModified", published) >= published, "Modified before publication")
        if re.match(r"/blog/\d{4}-", self.url):
            self.check(published and self.url.split("/")[2] == published.isoformat(), "Edition date mismatch")

    def metadata(self):
        self.policy()
        for key in ("title", "description", "h1"):
            self.one(key)
        self.check(all(v == 1 for v in self.ids.values()), "Duplicate ID")
        for label in set(self.labels) - self.ids.keys():
            self.check(False, "Missing label or control #" + label)
        robots = " ".join(self.fields["robots"]).lower()
        if self.url == "/404.html":
            self.check("noindex" in robots, "Missing noindex")
            return
        self.check("noindex" not in robots, "Unexpected noindex")
        for key in ("canonical", "og:url"):
            self.check(self.one(key) == SITE + self.url, key + " does not match page URL")
        for key in ("og:type", "og:title", "og:description", "twitter:card", "twitter:title", "twitter:description"):
            self.one(key)
        for key in ("og:image", "twitter:image"):
            image = self.one(key)
            self.check(image.startswith(SITE + "/"), key + " must be an absolute site URL")
            self.refs.append(("image", image, False))
        for raw in self.fields["ld"]:
            try:
                doc = json.loads(raw)
                self.schema.extend(doc.get("@graph", [doc]))
            except (ValueError, AttributeError):
                self.check(False, "Invalid JSON-LD")
        for node in self.schema:
            if node.get("@type") in ("Article", "BlogPosting", "NewsArticle"):
                self.dates(node)
            if node.get("@type") in ("BreadcrumbList", "ItemList"):
                items = node.get("itemListElement", [])
                self.check(items and [i.get("position") for i in items] == list(range(1, len(items) + 1)),
                           "Missing or unordered structured items")
                if node["@type"] == "BreadcrumbList":
                    self.check(items and items[-1].get("item") == SITE + self.url, "Breadcrumb URL mismatch")
                else:
                    targets = [i.get("url") for i in items]
                    visible = {urljoin(SITE + self.url, v) for tag, v, main in self.refs if main and tag == "a"}
                    self.check(node.get("numberOfItems") == len(items) == len(set(targets)), "ItemList count mismatch")
                    self.check(set(targets) <= visible, "Structured listing is missing a link in main")
        types = {node.get("@type") for node in self.schema}
        self.check(("BreadcrumbList" if self.url != "/" else "ProfilePage") in types, "Missing structured data")
        toolkit = self.url.startswith("/toolkit/") and self.url != "/toolkit/"
        guide = bool(re.fullmatch(r"/blog/[^/]+[.]html", self.url))
        if toolkit or guide:
            kind = "WebApplication" if toolkit else "BlogPosting"
            entities = [n for n in self.schema if n.get("@type") == kind]
            self.check(len(entities) == 1, "Expected one " + kind)
            for entity in entities:
                header = "name" if toolkit else "headline"
                self.check(entity.get(header) == self.one("h1"), kind + " heading mismatch")
                self.check(entity.get("url") == SITE + self.url, kind + " URL mismatch")
                self.check(entity.get("description") == self.one("description"), kind + " description mismatch")
                self.check(entity.get("image") == self.one("og:image") == self.one("twitter:image"),
                           kind + " social image mismatch")
                if toolkit:
                    self.check(entity.get("isAccessibleForFree") is True and
                               str(entity.get("offers", {}).get("price")) == "0", "Check free tool offer")
                else:
                    links = {url for tag, url, main in self.refs if main and tag == "a"}
                    self.check(set(entity.get("citation", [])) <= links, "Guide cites an unlinked source")
                    if self.fields["article:modified_time"]:
                        stamp = self.one("article:modified_time")
                        self.check(stamp == entity.get("dateModified") and stamp in self.fields["dates"],
                                   "Updated guide dates differ")
                    if entity.get("publisher") and not entity.get("author"):
                        self.check("/blog/#editorial" in links, "Check guide publisher context")
        if self.url.startswith("/services/") and self.url != "/services/":
            services = [n for n in self.schema if n.get("@type") == "Service"]
            self.check(len(services) == 1, "Expected one service")
            for service in services:
                self.check(service.get("url") == SITE + self.url and service.get("name") == self.one("h1"),
                           "Service URL or name mismatch")
                self.check(service.get("provider", {}).get("@id") == SITE + "/#person", "Service provider mismatch")
                self.check(service.get("image") == self.one("og:image") == self.one("twitter:image"), "Service image mismatch")
        if re.match(r"/blog/\d{4}-", self.url):
            posts = [n for n in self.schema if n.get("@type") == "BlogPosting"]
            self.check(len(posts) == 1, "Expected one BlogPosting")
            sources = {url for tag, url, main in self.refs if main and tag == "a" and url.startswith("https://")
                       and not url.startswith(SITE + "/")}
            for post in posts:
                image = self.one("og:image")
                self.check(image == self.one("twitter:image") == post.get("image"), "Story image mismatch")
                self.check(sources and sources == set(post.get("citation", [])), "Citations differ from source links")
                self.check(post.get("publisher", {}).get("name") and any(
                    tag == "a" and url == "/blog/#editorial" for tag, url, _ in self.refs), "Check publisher context")


def check_skills(pages):
    home = pages["/skills/"]
    file = ROOT / "skills/catalog.json"
    catalog = json.loads(file.read_text(encoding="utf-8"))
    digest = b64encode(sha256(file.read_bytes()).digest()).decode("ascii")
    home.check(home.one("index-url") == "/skills/catalog.json?" + version(file) and
               home.one("index-integrity") == "sha256-" + digest, "Search index version or integrity mismatch")
    groups = catalog["groups"]
    sources = catalog["sources"]
    home.check(len(groups) == len(set(groups)) == 25, "Check category coverage")
    home.check(len(sources) == len({repo for repo, _ in sources}), "Duplicate repository")
    for repo, revision in sources:
        home.check(re.fullmatch(r"[\w.-]+/[\w.-]+", repo) and ".." not in repo and
                   re.fullmatch("[0-9a-f]{40}", revision), "Check pinned repository")
    expected = defaultdict(set)
    for group, source, folder, *flag in catalog["files"]:
        home.check(0 <= group < len(groups) and 0 <= source < len(sources), "Unknown collection")
        home.check(re.fullmatch(r"[\w.@-]+(?:/[\w.@-]+)*", folder) and
                   not set(folder.split("/")) & {".", ".."}, "Check skill path")
        repo, ref = sources[source]
        home.check(not flag or (flag == [1] and repo == "sickn33/agentic-awesome-skills"), "Check source flag")
        expected[groups[group]].add(f"https://github.com/{repo}/blob/{ref}/{folder}/SKILL.md")
    all_files = set().union(*expected.values())
    home.check(len(all_files) == len(catalog["files"]), "Duplicate skill path")
    home.check(set(expected) == set(groups), "Empty category")
    def links(page):
        return {v for tag, v, main in page.refs if main and tag == "a" and v.startswith("https:")}
    home.check(links(home) <= all_files, "Unlisted skill on the directory")
    items = [item for node in home.schema if node.get("@type") == "ItemList"
             for item in node["itemListElement"]]
    home.check([item["name"] for item in items] == groups, "Check category names and order")
    for item in items:
        page = pages[urlsplit(item["url"]).path]
        page.check(links(page) == expected[item["name"]], "Search and static GitHub paths differ")
    print(f"{len(all_files)} source files across {len(sources)} repositories and {len(groups)} categories")


def check():
    pages = {p.url: p for p in map(Page, FILES)}
    sitemap = ET.parse(ROOT / "sitemap.xml").getroot()
    locs = [e.findtext("{*}loc") for e in sitemap]
    wanted = {SITE + u for u in pages if u != "/404.html"}
    if len(locs) != len(set(locs)) or set(locs) != wanted:
        errors.append(f"Duplicate or inconsistent sitemap entries. Difference {wanted ^ set(locs)}")
    for e, url in zip(sitemap, locs):
        try:
            date.fromisoformat(e.findtext("{*}lastmod") or "")
        except ValueError:
            errors.append(f"Invalid sitemap date for {url}")
    if f"Sitemap: {SITE}/sitemap.xml" not in (ROOT / "robots.txt").read_text().splitlines():
        errors.append("Check robots.txt sitemap location")

    graph = defaultdict(set)
    for url, page in pages.items():
        page.metadata()
        for tag, value, _ in page.refs:
            target = urlsplit(urljoin(SITE + url, value))
            if target.netloc != "ranausman.dev":
                continue
            path = unquote(target.path)
            if path in pages:
                if tag == "a":
                    graph[url].add(path)
                if target.fragment:
                    page.check(unquote(target.fragment) in pages[path].ids, "Missing fragment " + value)
            else:
                asset = ROOT / path.lstrip("/")
                page.check(asset.is_file(), "Missing target " + value)
                if asset.is_file() and (asset.suffix in (".css", ".js", ".woff2") or
                                        tag == "image" and target.query.startswith("v=ru-")):
                    page.check(target.query == version(asset), "Stale cache key " + value)
    for key in ("title", "description"):
        counts = Counter(page.one(key) for page in pages.values())
        errors.extend("Duplicate " + key + " — " + v for v, n in counts.items() if n > 1)
    posts = [node.get("@id") for page in pages.values() for node in page.schema if node.get("@type") == "BlogPosting"]
    listed = [item.get("@id") for node in pages["/blog/"].schema if node.get("@type") == "Blog"
              for item in node.get("blogPost", [])]
    if len(set(posts)) != len(posts) or Counter(posts) != Counter(listed):
        errors.append("Blog index must reference every BlogPosting exactly once")
    check_skills(pages)
    directory = pages["/toolkit/"]
    listed_tools = {item.get("url") for node in directory.schema if node.get("@type") == "ItemList"
                    for item in node.get("itemListElement", [])}
    lab = "/toolkit/architecture-lab/"
    expected = {SITE + url for url in pages if url.startswith("/toolkit/") and url not in ("/toolkit/", lab)}
    directory.check(listed_tools == expected, "The tool directory must list every standalone tool")
    directory.check(lab in graph[directory.url], "Link the separate Architecture Lab")
    # Also check nested toolkit styles without traversing build or dependency directories.
    for css in [*ROOT.glob("*/*.css"), *ROOT.glob("toolkit/*/*.css")]:
        for url in re.findall(r'''url\(['"]?([^'")]+)''', css.read_text()):
            if url.startswith("#"):
                continue
            path = urlsplit(url)
            asset = css.parent / path.path
            if not asset.is_file() or (asset.suffix == ".woff2" and path.query != version(asset)):
                errors.append(f"Check CSS resource {css.name} {url}")
    seen, todo = set(), ["/"]
    while todo:
        url = todo.pop()
        if url not in seen:
            seen.add(url)
            todo.extend(graph[url])
    errors.extend("Unreachable from home " + url for url in set(pages) - seen - {"/404.html"})
    print(f"{len(pages)} HTML files, {len(locs)} sitemap entries, {len(seen)} pages reachable from home")
    for issue in errors:
        print(issue, file=sys.stderr)
    sys.exit(bool(errors))


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--refresh-assets", action="store_true", help="Refresh CSS, JS and font query hashes before checking")
    if parser.parse_args().refresh_assets:
        refresh(ROOT / "motherboard/tokens.css", FONTS, ROOT / "motherboard")
        for html in FILES:
            refresh(html, ASSETS, ROOT)
    check()
