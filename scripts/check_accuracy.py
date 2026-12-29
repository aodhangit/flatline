#!/usr/bin/env python3
"""Second opinion on Flatline's numbers.

Works out every status and count straight from CDC's catalog, written from the
rules in the Methods section and sharing no code with the site. Then compares.

  node scripts/weekly.js --out /tmp/flatline            (the site's rules, on today's catalog)
  python3 scripts/check_accuracy.py --site /tmp/flatline/saved.js

Run the two on the same day, since statuses depend on the date. Exits with 1 if anything differs.
"""
import argparse, collections, datetime as dt, html, json, os, re, sys, urllib.request

CARDS = "https://data.cdc.gov/api/views/%s/featured_content.json"
URL = "https://api.us.socrata.com/api/catalog/v1?domains=data.cdc.gov&only=dataset&limit=5000"
FIELDS = ["Common-Core_Update-Frequency", "Common-Core-3_Update-Frequency", "Data-Quality_Update-Frequency"]
GRACE, STALLED_AFTER = 30, 180
UNIT_DAYS = {"D": 1, "W": 7, "M": 31, "Y": 365}
WORDS = {"daily": 1, "weekdays": 1, "weekly": 7, "weekly (tuesday)": 7, "biweekly": 14, "four weeks": 28,
         "monthly": 31, "quarterly": 93, "annual": 365, "annually": 365}
FINISHED = {"no longer updated (dataset archived)", "archived", "archive", "never", "not updated", "no longer being updated",
            "none - this dataset is archived as of may 2023"}
NO_SCHEDULE = {"", "irregular", "n/a", "on a continuous basis"}


def read_schedule(raw):
    """Days between updates, 'finished', or None. Anything not listed here is an error, so new wording is never guessed at."""
    text = raw.strip()
    code = re.search(r"R/P([0-9.]+)([DWMY])\b", text)
    if code:
        return float(code[1]) * UNIT_DAYS[code[2]]
    text = text.lower()
    if text in WORDS: return WORDS[text]
    if text in FINISHED: return "finished"
    if text in NO_SCHEDULE: return None
    raise ValueError(f"schedule wording not seen before: {raw!r}")


def plain(text):
    return " ".join(html.unescape(re.sub(r"<[^>]*>", " ", text or "")).split())


def same_name_key(name):
    name = name.lower()
    if name.startswith("dqs "): name = name[4:]
    return "".join(c for c in name.replace("(archived)", "") if c in "abcdefghijklmnopqrstuvwxyz0123456789")


def saved_words(path):
    """CDC's exact closing words from descriptions, as saved in notes.js: {id: [words]}. Nothing else in a description closes a dataset."""
    found = re.findall(r"'(\w{4}-\w{4})':\{\"words\": (\[.*?\]), \"where\": \"description\"", open(path, encoding="utf-8").read())
    return {i: json.loads(words) for i, words in found}


def finished_titles(path):
    """Datasets the author marked as covering a finished period: {id: the title words that must still be there}."""
    found = re.findall(r"'(\w{4}-\w{4})':\{\"words\": (\[.*?\]), \"where\": \"title\", \"end\": null, \"finished\": true\}", open(path, encoding="utf-8").read())
    return {i: json.loads(words) for i, words in found}


def last_year_covered(name):
    spans = re.findall(r"(?<!\d)(?:19|20)\d\d\s*[-\u2013\u2500]\s*((?:19|20)\d\d)(?!\d)", name)
    if spans: return int(spans[-1])
    tail = re.search(r"\w (20\d\d)$", name)
    return int(tail[1]) if tail else None


def closing_notes(path):
    """The approved closing notes, each looked up again on CDC's own page. Returns {id: last accepted data date} and any that CDC no longer shows."""
    ends, gone = {}, []
    for i, words, end, through in re.findall(r"'(\w{4}-\w{4})':\{\"words\": \[\"([^\"]+)\"\][^}]*\"end\": \"([\d-]+)\", \"closes\": true(?:, \"through\": \"([\d-]+)\")?", open(path, encoding="utf-8").read()):
        with urllib.request.urlopen(CARDS % i, timeout=30) as r: cards = json.load(r)
        if any(words in (c.get("description") or "") for c in cards): ends[i] = through or end
        else: gone.append(i)
    return ends, gone


def judge(results, today, ends={}, said={}, over={}):
    rows = {}
    for item in results:
        res = item["resource"]
        meta = {m["key"]: m["value"].strip() for m in item["classification"].get("domain_metadata", [])}
        raw = next((meta[f] for f in FIELDS if meta.get(f)), "")
        rows[res["id"]] = dict(name=plain(res["name"]), text=plain(res.get("description")), raw=raw, schedule=read_schedule(raw),
                               data=res["data_updated_at"][:10], label=res["updatedAt"][:10])  # the date CDC itself shows as "Last Updated"
    newest = collections.defaultdict(list)
    for i, r in rows.items(): newest[same_name_key(r["name"])].append((r["data"], i))
    for i, r in rows.items():
        r["age"] = (today - dt.date.fromisoformat(r["data"])).days
        s = r["schedule"]
        if s is None: r["status"] = "none"; continue
        if s == "finished" or re.search(r"\barchived?\b", r["name"], re.I): r["status"], r["why"] = "closed", "marked finished"; continue
        if i in ends and r["data"] <= ends[i]: r["status"], r["why"] = "closed", "note on CDC's page"; continue
        if i in over and all(w in r["name"] for w in over[i]): r["status"], r["why"] = "closed", "finished period, author's decision"; continue
        late = r["age"] - s - GRACE
        if late <= 0: r["status"] = "ok"; continue
        group = newest[same_name_key(r["name"])]
        year = last_year_covered(r["name"])
        if max(d for d, _ in group) > r["data"]: r["status"], r["why"] = "closed", "newer version, same name"
        elif i in said and all(w in r["text"] for w in said[i]): r["status"], r["why"] = "closed", "description says it ended"
        elif year and year < today.year: r["status"], r["why"] = "closed", "fixed period has passed"
        else: r["status"] = "dark" if late > STALLED_AFTER else "late"
    return rows


def read_site(path):
    text = open(path, encoding="utf-8").read()
    if not path.endswith(".js"): return json.loads(text)
    rows = json.loads(text[text.index("{"):].rstrip().rstrip(";"))["rows"]
    return {r[0]: dict(n=r[1], p=r[2], d=r[3], m=r[4], s=r[7]) for r in rows}


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--site", default="saved.js"); ap.add_argument("--catalog"); ap.add_argument("--today"); ap.add_argument("--out")
    a = ap.parse_args()
    if a.catalog: catalog = json.load(open(a.catalog, encoding="utf-8"))
    else:
        with urllib.request.urlopen(URL, timeout=60) as r: catalog = json.load(r)
    today = dt.date.fromisoformat(a.today) if a.today else dt.datetime.now(dt.timezone.utc).date()
    notes = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "notes.js")
    ends, gone = closing_notes(notes)
    print("closing notes confirmed on CDC's pages:", len(ends), "| no longer there:", gone or "none")
    mine, site = judge(catalog["results"], today, ends, saved_words(notes), finished_titles(notes)), read_site(a.site)
    count = lambda s: dict(collections.Counter(s))
    print("mine:", len(mine), count(r["status"] for r in mine.values())); print("site:", len(site), count(r["s"] for r in site.values()))
    dark = [r for r in mine.values() if r["status"] == "dark"]
    print("stalled, data last changed before 2025:", sum(r["data"] < "2025" for r in dark))
    bad = len(gone)
    for i in sorted(set(mine) | set(site)):
        m, s = mine.get(i), site.get(i)
        if not m or not s: bad += 1; print("only in", "mine" if m else "site", i); continue
        diffs = []
        if m["status"] != s["s"]: diffs.append(f"status {m['status']} vs site {s['s']}")
        if m["data"] != s["d"]: diffs.append(f"data last changed {m['data']} vs {s['d']}")
        if m["label"] != s["m"]: diffs.append(f"CDC label {m['label']} vs {s['m']}")
        if m["schedule"] is not None and (0 if m["schedule"] == "finished" else m["schedule"]) != s.get("p"): diffs.append(f"schedule {m['schedule']} vs {s.get('p')}")
        if "n" in s and s["n"] != re.sub(r",(?=[A-Z])", ", ", m["name"]): diffs.append(f"name {m['name']!r} vs {s['n']!r}")
        if diffs: bad += 1; print(i, m["name"][:60], "|", "; ".join(diffs), "|", m.get("why", ""))
    print("mismatches:", bad)
    if a.out: json.dump(mine, open(a.out, "w"), indent=1)
    return 1 if bad else 0


if __name__ == "__main__": sys.exit(main())
