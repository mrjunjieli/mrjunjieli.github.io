"""Refresh public website counts with one Scholar request and one per GitHub repo."""
import argparse
import json
import os
import re
from datetime import date, datetime, timezone
from html.parser import HTMLParser
from pathlib import Path
from urllib.error import HTTPError
from urllib.parse import parse_qs, urlencode, urlsplit
from urllib.request import HTTPRedirectHandler, ProxyHandler, Request, build_opener

HERE = Path(__file__).resolve().parent
REPO = r"[A-Za-z0-9_-]+/[A-Za-z0-9_.-]+"
INDICES = ("citedby", "citedby5y", "hindex", "hindex5y", "i10index", "i10index5y")
PUBLIC_PROFILE_HEADERS = {
    "User-Agent": "JunjieLiProfile/1.0 (+https://mrjunjieli.github.io/)",
    "Accept": "text/html",
}


class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, *args):
        return None  # Don't follow challenges or forward an Authorization header.


def fetch(url, headers=None):
    request = Request(url, headers=headers or {})
    with build_opener(ProxyHandler({}), NoRedirect()).open(request, timeout=15) as response:
        body = response.read()
        charset = response.headers.get_content_charset()
        if not charset and b'charset=iso-8859-1' in body[:2048].lower():
            charset = 'iso-8859-1'
        return body.decode(charset or "utf-8")


def is_count(value):
    return type(value) is int and value >= 0


def stars(repo):
    if not re.fullmatch(REPO, repo) or repo.split("/")[1] in (".", ".."):
        raise ValueError("invalid repository")
    headers = {"Accept": "application/vnd.github+json"}
    if token := os.getenv("GITHUB_TOKEN"):
        headers["Authorization"] = f"Bearer {token}"
    data = json.loads(fetch(f"https://api.github.com/repos/{repo}", headers))
    if (data.get("full_name", "").lower() != repo.lower() or data.get("private") is not False
            or not is_count(data.get("stargazers_count"))):
        raise ValueError("unexpected repository response")
    return data["stargazers_count"]


def number(text):
    if not re.fullmatch(r"(?:[0-9]+|[0-9]{1,3}(?:,[0-9]{3})+)", text):
        raise ValueError("invalid Scholar count")
    return int(text.replace(",", ""))


class ScholarPage(HTMLParser):
    """Read one public profile. A blank, linkless citation anchor means zero."""

    def __init__(self, profile):
        super().__init__()
        self.profile = profile
        self.indices, self.years, self.counts = [], [], []
        self.publications = {}
        self.name = self.article_range = ""
        self.complete = False
        self.row = self.capture = None

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        classes = attrs.get("class", "").split()
        element = attrs.get("id")
        if element == "gsc_bpf_more":
            self.complete = "disabled" in attrs
        if tag == "tr" and "gsc_a_tr" in classes:
            self.row = {}
        if element in ("gsc_prf_in", "gsc_a_nn"):
            self.capture = (tag, element, None)
        else:
            for key in ("gsc_rsb_std", "gsc_g_t", "gsc_g_al", "gsc_a_at", "gsc_a_ac", "gsc_a_y"):
                if key in classes:
                    self.capture = (tag, key, attrs.get("href"))
                    break
            else:
                return
        self.text = ""

    def handle_data(self, data):
        if self.capture:
            self.text += data

    def handle_endtag(self, tag):
        if self.capture and tag == self.capture[0]:
            _, key, href = self.capture
            self.capture = None
            value = self.text.strip()
            if key == "gsc_prf_in":
                self.name = value
            elif key == "gsc_a_nn":
                self.article_range = value
            elif key == "gsc_rsb_std":
                self.indices.append(number(value))
            elif key == "gsc_g_t":
                self.years.append(value)
            elif key == "gsc_g_al":
                self.counts.append(number(value))
            elif self.row is not None:
                self.row[key] = (value, href)
        if tag == "tr" and self.row is not None:
            self.add_article()
            self.row = None

    def add_article(self):
        title, link = self.row["gsc_a_at"]
        pub_id = parse_qs(urlsplit(link).query)["citation_for_view"][0]
        if (not re.fullmatch(re.escape(self.profile) + r":[A-Za-z0-9_-]+", pub_id)
                or pub_id in self.publications or not title):
            raise ValueError("wrong profile or invalid publication")
        text, href = self.row["gsc_a_ac"]
        citations = 0 if text == "" and href == "" else number(text)
        pub = {
            "container_type": "Publication", "source": "AUTHOR_PUBLICATION_ENTRY",
            "filled": False, "author_pub_id": pub_id, "num_citations": citations,
            "bib": {"title": title},
        }
        if year := self.row.get("gsc_a_y", ("",))[0]:
            pub["bib"]["pub_year"] = year
        if href and href.startswith("https://scholar.google.com/scholar?"):
            pub["citedby_url"] = href
            pub["cites_id"] = parse_qs(urlsplit(href).query).get("cites", [])
        self.publications[pub_id] = pub

    def result(self, now):
        n = len(self.publications)
        if (not n or not self.complete or len(self.indices) != len(INDICES)
                or not re.search(rf"\b1\s*[-–]\s*{n}$", self.article_range)):
            raise ValueError("incomplete Scholar profile")
        summary = {
            "profile": self.profile, "total": self.indices[0], "asOf": now.date().isoformat(),
            "citations": {key.split(":")[1]: pub["num_citations"]
                          for key, pub in self.publications.items()},
        }
        legacy = dict(zip(INDICES, self.indices))
        legacy.update(scholar_id=self.profile, name=self.name, updated=str(now.replace(tzinfo=None)),
                      publications=self.publications)
        if self.years and len(self.years) == len(self.counts):
            legacy["cites_per_year"] = dict(zip(self.years, self.counts))
        return summary, legacy


def scholar(profile, now):
    query = urlencode({"user": profile, "hl": "en", "pagesize": 100})
    page = ScholarPage(profile)
    page.feed(fetch(f"https://scholar.google.com/citations?{query}", PUBLIC_PROFILE_HEADERS))
    page.close()
    return page.result(now)


def read_previous(path):
    if path.exists():
        try:
            data = json.loads(path.read_text(encoding="utf-8"))
            if isinstance(data, dict):
                return data
        except ValueError:
            pass
        print(f"::warning::Ignoring invalid previous {path.name}")
    return {}


def save(path, data):
    temp = path.with_suffix(".json.tmp")
    temp.write_text(json.dumps(data, ensure_ascii=False, indent=2, sort_keys=True) + "\n",
                    encoding="utf-8")
    temp.replace(path)


def recent(value, fallback, today):
    if not isinstance(value, dict) or not isinstance(value.get("asOf"), str):
        return False
    try:
        stamp = date.fromisoformat(value["asOf"]).isoformat()
    except ValueError:
        return False
    return stamp == value["asOf"] and fallback.get("asOf", "") <= stamp <= today


def repositories(data):
    repos = set(data["github"])
    papers = HERE.parent / "src/data/papers.json"
    if papers.exists():
        for paper in json.loads(papers.read_text(encoding="utf-8")):
            if match := re.fullmatch(rf"https://github\.com/({REPO})/?", paper.get("code") or ""):
                repos.add(match[1].removesuffix(".git"))
    return sorted(repos)


def baseline(output, today):
    data = json.loads((HERE / "snapshot.json").read_text(encoding="utf-8"))
    repos = repositories(data)
    old = read_previous(output / "site-metrics.json")
    if old.get("schema") != data["schema"]:
        return data, repos
    old_scholar = old.get("scholar")
    if (recent(old_scholar, data["scholar"], today)
            and old_scholar.keys() == data["scholar"].keys()
            and old_scholar["profile"] == data["scholar"]["profile"]
            and is_count(old_scholar["total"])
            and isinstance(old_scholar["citations"], dict) and old_scholar["citations"]
            and all(re.fullmatch(r"[A-Za-z0-9_-]+", key) and is_count(n)
                    for key, n in old_scholar["citations"].items())):
        data["scholar"] = old_scholar
    if isinstance(old.get("github"), dict):
        for repo in repos:
            item = old["github"].get(repo)
            if (recent(item, data["github"].get(repo, {}), today)
                    and item.keys() == {"asOf", "stars"} and is_count(item["stars"])):
                data["github"][repo] = item
    return data, repos


def warn(source, exc):
    # Exception bodies may contain request headers or remote HTML. Never log them.
    reason = f"HTTP {exc.code}" if isinstance(exc, HTTPError) else type(exc).__name__
    print(f"::warning::{source} failed ({reason}). Keeping previous counts and dates where available.")


def save_scholar(output, legacy):
    previous = read_previous(output / "gs_data.json")
    if previous.get("scholar_id") == legacy["scholar_id"]:
        fields = ("container_type", "filled", "source", "url_picture", "affiliation",
                  "organization", "interests", "email_domain", "homepage")
        legacy.update({key: previous[key] for key in fields if key in previous})
    save(output / "gs_data.json", legacy)
    save(output / "gs_data_shieldsio.json",
         {"schemaVersion": 1, "label": "citations", "message": str(legacy["citedby"])})


def report(data, scholar_ok, updated, count):
    info = data["scholar"]
    status = "Updated" if scholar_ok else "Kept last verified counts"
    totals = f"{info['total']} citations · {len(info['citations'])} records"
    print(f"GitHub updated {updated}/{count}. Scholar {status.lower()} ({info['asOf']}, {totals}).")
    if summary := os.getenv("GITHUB_STEP_SUMMARY"):
        with open(summary, "a", encoding="utf-8") as log:
            log.write(f"### Research metrics\n\n- GitHub updated {updated}/{count} repositories.\n"
                      f"- Google Scholar · {status} · {info['asOf']} · {totals}.\n")
            if not scholar_ok:
                log.write("- The next scheduled run will check again. "
                          "For an earlier [local update](https://github.com/mrjunjieli/mrjunjieli.github.io/"
                          "blob/main/google_scholar_crawler/README.md#local-update), "
                          "run `python3 -B google_scholar_crawler/sync_scholar.py --publish`.\n")


def refresh(output):
    now = datetime.now(timezone.utc)
    today = now.date().isoformat()
    data, repos = baseline(output, today)
    legacy = None
    try:
        data["scholar"], legacy = scholar(data["scholar"]["profile"], now)
    except Exception as exc:
        warn("Google Scholar", exc)
    updated = 0
    for repo in repos:
        try:
            data["github"][repo] = {"stars": stars(repo), "asOf": today}
            updated += 1
        except Exception as exc:
            warn(f"GitHub {repo}", exc)
    report(data, bool(legacy), updated, len(repos))
    if not legacy and not updated:
        raise SystemExit("All sources failed. Existing files unchanged.")
    output.mkdir(parents=True, exist_ok=True)
    if legacy:
        save_scholar(output, legacy)
    save(output / "site-metrics.json", data)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output", type=Path, default=Path("results"))
    refresh(parser.parse_args().output)
