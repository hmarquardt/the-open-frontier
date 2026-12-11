#!/usr/bin/env python3
"""Refresh the checked-in congressional snapshot from chamber and office sites."""
import argparse
from concurrent.futures import ThreadPoolExecutor
from datetime import date, datetime, timedelta, timezone
from html import unescape
from html.parser import HTMLParser
import json
import sys
from pathlib import Path
import re
import unicodedata
from urllib.error import URLError
from urllib.parse import urljoin, urlsplit
from urllib.request import HTTPRedirectHandler, Request, build_opener
from zoneinfo import ZoneInfo
from xml.etree import ElementTree as ET

HOUSE = "https://clerk.house.gov/xml/lists/MemberData.xml"
HOUSE_SITES = "https://www.house.gov/representatives"
SENATE = "https://www.senate.gov/general/contact_information/senators_cfm.xml"
SENATE_ROSTER = "https://www.senate.gov/senators/senators-contact.htm"
SENATE_ASSIGNMENTS = "https://www.senate.gov/general/committee_assignments/assignments.htm"
SENATE_COMMITTEES = "https://www.senate.gov/legislative/LIS_MEMBER/cvc_member_data.xml"
RESULT = Path(__file__).resolve().parents[1] / "src/data/civic/directory.json"


class ChamberRedirects(HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        chamber = next((name for name in ("house", "senate") if official(req.full_url, name)), None)
        if not chamber or not official(newurl, chamber):
            raise URLError("Redirect left the official chamber domain")
        return super().redirect_request(req, fp, code, msg, headers, newurl)


def load(url, timeout=18):
    with build_opener(ChamberRedirects()).open(Request(url, headers={"User-Agent": "OpenFrontier-CivicDirectory/1.0"}), timeout=timeout) as response:
        return response.read(3_000_000), response.geturl()


def value(node, tag):
    return (node.findtext(tag) or "").strip()


def official(url, chamber):
    parsed = urlsplit(url)
    host = parsed.hostname or ""
    return parsed.scheme == "https" and (host == chamber + ".gov" or host.endswith("." + chamber + ".gov")) and not parsed.username and not parsed.password


class Links(HTMLParser):
    def __init__(self, html):
        super().__init__()
        self.items = []
        self.href = None
        self.label = []
        self.feed(html)

    def handle_starttag(self, tag, attrs):
        if tag == "a":
            self.href = dict(attrs).get("href")
            self.label = []

    def handle_data(self, data):
        if self.href:
            self.label.append(data)

    def handle_endtag(self, tag):
        if tag == "a" and self.href:
            self.items.append((self.href, " ".join("".join(self.label).split())))
            self.href = None


def house_sites(html):
    """Map the official by-state tables by state name and district."""
    sites = {}
    for table in re.findall(r"<table\b.*?</table>", html, re.S):
        caption = re.search(r'<caption id="state-[^"]+">\s*(.*?)\s*</caption>', table, re.S)
        if not caption:
            continue
        state = " ".join(caption.group(1).split())
        for district, link in re.findall(
            r'<td headers="view-value-2-table-column(?:--\d+)?"[^>]*>\s*([^<]+?)\s*</td>\s*'
            r'<td headers="view-value-4-table-column(?:--\d+)?"[^>]*><a href="([^"]+)"', table
        ):
            key = re.match(r"\d+", district)
            number = int(key.group()) if key else 0
            if official(link, "house"):
                sites[(state, number)] = link
    return sites


def channel(kind, value_, source, checked):
    return dict(kind=kind, value=value_, source=source, verifiedOn=checked)


def normalized_name(name):
    return "".join(c for c in unicodedata.normalize("NFKD", name.casefold()) if not unicodedata.combining(c)).replace("’", "'")


def clerk_website(ident):
    url = f"https://clerk.house.gov/members/{ident}"
    try:
        raw, source = load(url, 7)
    except (URLError, TimeoutError, OSError):
        return None, None
    if urlsplit(source).hostname != "clerk.house.gov":
        return None, None
    for href, label in Links(raw.decode("utf-8", errors="replace")).items:
        if official(href, "house") and href.rstrip("/") == label.split(" ")[0].rstrip("/"):
            return href, source
    return None, None


def house_contact(site, checked):
    try:
        raw, home = load(site, 7)
    except (URLError, TimeoutError, OSError):
        return False
    if not official(home, "house"):
        return False
    links = []
    for href, label in Links(raw.decode("utf-8", errors="replace")).items:
        link = urljoin(home, href)
        if not official(link, "house") or urlsplit(home).hostname != urlsplit(link).hostname:
            continue
        if not re.fullmatch(r"e-?mail( me| the (office|congressman|congresswoman))?|contact( me| us| the (office|congressman|congresswoman))?|write to me", label, re.I):
            continue
        path = urlsplit(link).path.lower()
        if re.search(r"(newsletter|subscribe|privacy|press|casework|services|tour)", path) or path in ("", "/"):
            continue
        links.append((0 if re.search(r"email|form", path) else 1, link))
    return channel("contact", min(links)[1], home, checked) if links else None


def normalize_phone(text):
    digits = re.sub(r"\D", "", text)
    return "+1" + digits if len(digits) == 10 else None


EASTERN = ZoneInfo("America/New_York")
UTC = timezone.utc


def start(congress):
    return datetime(1789 + 2 * (congress - 1), 1, 3, 17, tzinfo=UTC)


def current_congress(now):
    term = (now.year - 1789) // 2 + 1
    return term - (now < start(term))


def during_transition(day):
    return (day.month == 12 and day.day >= 28) or (day.month == 1 and day.day <= 15)


def schedule_due(day):
    return during_transition(day) or day.weekday() == 0


def fresh_day(published, now):
    today = now.astimezone(EASTERN).date()
    return today - timedelta(days=30) <= published <= today


def local_timestamp(timestamp):
    raw, _, zone = timestamp.rpartition(" ")
    if zone not in ("EST", "EDT"):
        raise ValueError("Senate publication timestamp has no Eastern time zone")
    seconds = ":%S" if re.search(r"\d:\d\d:\d\d [AP]M$", raw) else ""
    pattern = "%A, %B %d, %Y: %I:%M" + seconds + " %p"
    return datetime.strptime(raw, pattern).replace(tzinfo=EASTERN)


def official_page(feeds, url):
    raw, resolved = feeds[url]
    if urlsplit(resolved).hostname != urlsplit(url).hostname or not resolved.startswith("https://"):
        raise ValueError(f"Unexpected redirect for {url}")
    return raw


def house_records(feeds, now, states, snapshots):
    house = ET.fromstring(official_page(feeds, HOUSE))
    if house.tag != "MemberData":
        raise ValueError("Unrecognized House roster")
    congress = int(value(house, "title-info/congress-num"))
    active = current_congress(now)
    if congress not in (active, active + 1):
        raise ValueError(f"House roster still names Congress {congress}")
    published = datetime.strptime(house.attrib["publish-date"], "%B %d, %Y").date()
    begin = start(congress).date()
    staging = now < start(congress)
    if not fresh_day(published, now) or (not staging and published < begin):
        raise ValueError("House publication date falls outside its term or freshness window")
    checked = now.astimezone(EASTERN).date().isoformat()
    if staging or (now.astimezone(EASTERN).date() - begin).days < 13:
        # The House.gov website table has no term label. Near rollover, use the
        # Clerk's Bioguide-specific link instead of matching seat and surname.
        sites_html = ""
    else:
        sites_html = official_page(feeds, HOUSE_SITES).decode("utf-8") if HOUSE_SITES in feeds else ""
    sites = house_sites(sites_html)
    old_offices = {
        office["id"]: office for office in snapshots.get(congress, {}).get("offices", [])
        if office["chamber"] == "house"
    }
    labels = {}
    for href, label in Links(sites_html).items:
        labels.setdefault(href, []).append(label)
    offices, pending, vacancies, websites = [], [], [], []
    for row in house.findall("members/member"):
        info = row.find("member-info")
        seat = value(row, "statedistrict")
        if not re.fullmatch(r"[A-Z]{2}\d{2}", seat) or seat[:2] not in states or info is None:
            raise ValueError("Unexpected House seat")
        state, district = seat[:2], int(seat[2:])
        ident = value(info, "bioguideID")
        name = value(info, "official-name")
        if not ident or not name:
            if not staging and not ident and re.match(r"^(?:Vacancy|Vacant)\b", value(info, "footnote"), re.I):
                vacancies.append(dict(state=state, district=district))
            continue
        if not re.fullmatch(r"[A-Z]\d{6}", ident):
            raise ValueError("Unexpected House Bioguide identifier")
        office = dict(id=ident, name=name, chamber="house", state=state, district=district, source=HOUSE)
        sworn = info.find("sworn-date")
        sworn_day = sworn.get("date") if sworn is not None else ""
        if staging or not sworn_day or not begin <= date.fromisoformat(sworn_day) <= published:
            pending.append(office)
            continue
        site = sites.get((states[state], district))
        site_source = HOUSE_SITES
        if site:
            surname = normalized_name(value(info, "lastname"))
            if not surname or not any(surname == normalized_name(label.split(",")[0]) for label in labels.get(site, [])):
                site = None
        if not site:
            site, site_source = clerk_website(ident)
        channels = [channel("website", site, site_source, checked)] if site else []
        phone = normalize_phone(value(info, "phone"))
        if phone:
            channels.append(channel("phone", phone, HOUSE, checked))
        office.update(
            channels=channels,
            committees=sorted({c.attrib["comcode"] for c in row.findall("committee-assignments/committee") if "comcode" in c.attrib}),
        )
        room, building, postal = (value(info, key) for key in ("office-room", "office-building", "office-zip"))
        if room and building and postal:
            office["address"] = f"{room} {building}, Washington, DC {postal}"
        offices.append(office)
        if site:
            websites.append((office, site))
    if not offices and not pending and not vacancies:
        raise ValueError("Empty House roster")
    with ThreadPoolExecutor(max_workers=16) as executor:
        results = executor.map(lambda item: house_contact(item[1], checked), websites)
        for (office, site), contact in zip(websites, results, strict=True):
            if contact is False:
                old = old_offices.get(office["id"])
                if old and old["district"] == office["district"] and old["state"] == office["state"]:
                    previous = old["channels"]
                    if any(item["kind"] == "website" and item["value"] == site for item in previous):
                        # Preserve the old verification date so a contact still expires.
                        office["channels"].extend(item for item in previous if item["kind"] == "contact")
            elif contact:
                office["channels"].insert(0, contact)
            office["channels"].sort(key=lambda item: {"contact": 0, "website": 1, "phone": 2}[item["kind"]])
    committees = [
        dict(id=row.attrib["comcode"], name=value(row, "committee-fullname"), chamber="house", source=HOUSE)
        for row in house.findall("committees/committee")
    ] if offices else []
    return congress, published, offices, pending, committees, vacancies


def senate_records(feeds, now):
    contacts = ET.fromstring(official_page(feeds, SENATE))
    html = official_page(feeds, SENATE_ROSTER).decode("utf-8")
    heading = re.search(r'class="contentsubtitle">Senators of the (\d+)(?:st|nd|rd|th) Congress</div>', html)
    stamp = re.search(r"senators_cfm\.xml Version: .*? generated at: (.*?) in folder:", html)
    if contacts.tag != "contact_information" or not heading or not stamp:
        raise ValueError("Senate roster and contact feed have no matching term or generation marker")
    congress = int(heading[1])
    published = datetime.fromisoformat(value(contacts, "last_updated"))
    listed = {
        unescape(label)
        for label in re.findall(r"<option [^>]*>([^<]+ \([A-Z]-[A-Z]{2}\))</option>", html)
    }
    rows = contacts.findall("member")
    if (
        not rows or len(rows) != len(listed)
        or listed != {value(row, "member_full") for row in rows}
        or published.replace(second=0, microsecond=0) != local_timestamp(stamp[1])
        or not fresh_day(published.date(), now)
        or published > now
        or (now >= start(congress) and not start(congress) <= published < start(congress + 1))
    ):
        raise ValueError("Senate contact XML does not match its Congress-labelled directory")
    checked = now.astimezone(EASTERN).date().isoformat()
    offices, pending, identities = [], [], {}
    for row in rows:
        ident, state = value(row, "bioguide_id"), value(row, "state")
        name = f"{value(row, 'first_name')} {value(row, 'last_name')}"
        key = (normalized_name(value(row, "last_name")), state)
        if key in identities or not ident or not value(row, "first_name") or not key[0]:
            raise ValueError("Unresolved identity in Senate roster")
        identities[key] = ident
        office = dict(id=ident, name=name, chamber="senate", state=state, source=SENATE_ROSTER)
        if now < start(congress):
            pending.append(office)
            continue
        website, contact = value(row, "website"), value(row, "email")
        channels = []
        if official(contact, "senate"):
            channels.append(channel("contact", contact, SENATE, checked))
        if official(website, "senate"):
            channels.append(channel("website", website, SENATE, checked))
        phone = normalize_phone(value(row, "phone"))
        if phone:
            channels.append(channel("phone", phone, SENATE, checked))
        office.update(channels=channels, committees=[])
        if value(row, "address"):
            office["address"] = value(row, "address")
        offices.append(office)
    return congress, published.date(), offices, pending, identities


def senate_assignments(feeds, now, congress, identities):
    assignments = ET.fromstring(official_page(feeds, SENATE_COMMITTEES))
    html = official_page(feeds, SENATE_ASSIGNMENTS).decode("utf-8")
    heading = re.search(r"<h1>Committee Assignments of the (\d+)(?:st|nd|rd|th) Congress</h1>", html)
    published = local_timestamp(f"{value(assignments, 'lastUpdate/date')}: {value(assignments, 'lastUpdate/time')}")
    if (
        assignments.tag != "senators" or not heading or int(heading[1]) != congress
        or not start(congress) <= published <= now or published >= start(congress + 1)
        or not fresh_day(published.date(), now)
    ):
        raise ValueError("Senate assignments are not verified for this Congress")
    headings = list(re.finditer(r'<a name="[^"]+">&nbsp;</a><a href="[^"]+">([^<]+)</a>\s*\([A-Z]-([A-Z]{2})\)', html))
    committees_on_page = {}
    for index, member in enumerate(headings):
        end = headings[index + 1].start() if index + 1 < len(headings) else len(html)
        key = (normalized_name(unescape(member[1]).split(",")[0]), member[2])
        if key in committees_on_page:
            raise ValueError("Ambiguous Senate committee roster identity")
        committees_on_page[key] = {
            code + "00" for code in re.findall(r"committee_memberships_([A-Z]{2,4})\.htm", html[member.end():end])
        }
    memberships, committees = {}, {}
    for row in assignments.findall("senator"):
        ident = value(row, "bioguideId")
        key = (normalized_name(value(row, "name/last")), value(row, "state"))
        items = {c.attrib["code"]: (c.text or "").strip() for c in row.findall("committees/committee")}
        if ident in memberships or identities.get(key) != ident or committees_on_page.get(key) != set(items):
            raise ValueError("Senate assignment membership differs between the verified roster, XML and term-labelled page")
        memberships[ident] = sorted(items)
        for code, name in items.items():
            committees[code] = dict(id=code, name=name, chamber="senate", source=SENATE_COMMITTEES)
    if set(memberships) != set(identities.values()) or set(committees_on_page) != set(identities):
        raise ValueError("Senate assignment roster is incomplete")
    return published.date(), memberships, list(committees.values())


def source_record(congress, published, checked):
    return dict(congress=congress, publishedOn=published.isoformat(), verifiedOn=checked.isoformat())


def empty_snapshot(term, checked):
    def stamp(at):
        return at.strftime("%Y-%m-%dT%H:%M:%SZ")

    return dict(
        congress=term, revision=0, effectiveFrom=stamp(start(term)), effectiveUntil=stamp(start(term + 1)),
        recordedOn=checked.isoformat(), sources=dict(house=None, senate=None, senateCommittees=None),
        vacancies=[], committees=[], offices=[], pendingOffices=[],
    )


def office_key(office):
    return office["state"], office["chamber"], office.get("district", 0), office["id"]


def without_contact_dates(offices):
    return [
        dict(office, channels=[{k: v for k, v in c.items() if k != "verifiedOn"} for c in office["channels"]])
        for office in offices
    ]


def should_replace(previous, source, data_changed, checked):
    if not previous:
        return True
    if source["publishedOn"] < previous["publishedOn"]:
        return False
    # Suppress generation timestamps and identical rechecks. Renew the record only
    # when a newer publication can extend its freshness or when content changed.
    return data_changed or (
        source["publishedOn"] > previous["publishedOn"]
        and date.fromisoformat(previous["publishedOn"]) <= checked - timedelta(days=21)
    )


def refresh(directory, feeds, now):
    active = current_congress(now)
    checked = now.astimezone(EASTERN).date()
    snapshots = {item["congress"]: item for item in directory["snapshots"]}
    notes = []
    readable = False

    def updated(term, chamber, published, offices, pending, committees, vacancies=None, assignment_day=None):
        nonlocal readable
        if term not in (active, active + 1):
            notes.append(f"{chamber}: ignoring Congress {term}; current term is {active}")
            return
        readable = True
        prior = snapshots.get(term) or empty_snapshot(term, checked)
        old_offices = [row for row in prior["offices"] if row["chamber"] == chamber]
        old_assignments = {row["id"]: row["committees"] for row in old_offices}
        old_pending = [row for row in prior["pendingOffices"] if row["chamber"] == chamber]
        old_committees = [row for row in prior["committees"] if row["chamber"] == chamber]
        old_vacancies = prior["vacancies"]
        roster_source = source_record(term, published, checked)
        offices = sorted(offices, key=office_key)
        pending = sorted(pending, key=office_key)
        committees = sorted(committees, key=lambda item: item["id"])
        if vacancies is not None:
            vacancies = sorted(vacancies, key=lambda item: (item["state"], item["district"]))
        sources = dict(prior["sources"])
        if not offices and pending and old_offices:
            notes.append(f"{chamber}: pending rows cannot replace confirmed offices")
            return
        if chamber == "house" and offices and len(offices) + len(pending) + len(vacancies or []) < len(old_offices) + len(old_vacancies):
            notes.append(f"{chamber}: incomplete response cannot replace a fuller roster for Congress {term}")
            return
        if offices and sources[chamber] and roster_source["publishedOn"] < sources[chamber]["publishedOn"]:
            notes.append(f"{chamber}: publication date moved backward")
            return
        if chamber == "senate":
            previous_assignment = sources["senateCommittees"]
            roster_ids = {row["id"] for row in offices}
            if assignment_day is None and roster_ids == set(old_assignments):
                # A transient lag does not discard a matching, previously verified
                # same-term assignment. Its original dates still expire in the UI.
                for office in offices:
                    office["committees"] = old_assignments[office["id"]]
                committees = old_committees
            elif assignment_day is None:
                sources["senateCommittees"] = None
            else:
                assignment_source = source_record(term, assignment_day, checked)
                assignment_changed = committees != old_committees or any(
                    office["committees"] != old_assignments.get(office["id"])
                    for office in offices
                )
                if should_replace(previous_assignment, assignment_source, assignment_changed, checked):
                    sources["senateCommittees"] = assignment_source
                else:
                    committees = old_committees
                    for office in offices:
                        office["committees"] = old_assignments.get(office["id"], [])
        roster_changed = (
            without_contact_dates(offices) != without_contact_dates(old_offices)
            or pending != old_pending or (vacancies is not None and vacancies != old_vacancies)
            or committees != old_committees
        )
        if offices or vacancies:
            if not should_replace(sources[chamber], roster_source, roster_changed, checked):
                offices = old_offices
            else:
                sources[chamber] = roster_source
        if not roster_changed and sources == prior["sources"]:
            return
        snapshots[term] = dict(
            prior, recordedOn=checked.isoformat(), sources=sources,
            offices=sorted([row for row in prior["offices"] if row["chamber"] != chamber] + offices, key=office_key),
            pendingOffices=sorted([row for row in prior["pendingOffices"] if row["chamber"] != chamber] + pending, key=office_key),
            committees=sorted([row for row in prior["committees"] if row["chamber"] != chamber] + committees, key=lambda item: item["id"]),
            vacancies=old_vacancies if vacancies is None else vacancies,
        )
        notes.append(f"{chamber}: updated Congress {term} ({len(offices)} confirmed, {len(pending)} pending)")

    try:
        house = house_records(feeds, now, directory["states"], snapshots)
        updated(house[0], "house", *house[1:])
    except (ValueError, KeyError, ET.ParseError) as error:
        notes.append(f"House verification unavailable: {error}")
    try:
        term, published, offices, pending, identities = senate_records(feeds, now)
        assignment_day, committees = None, []
        if offices and term == active:
            try:
                assignment_day, memberships, committees = senate_assignments(feeds, now, term, identities)
                for office in offices:
                    office["committees"] = memberships[office["id"]]
            except (ValueError, KeyError, ET.ParseError) as error:
                notes.append(f"Senate committee verification unavailable: {error}")
        updated(term, "senate", published, offices, pending, committees, assignment_day=assignment_day)
    except (ValueError, KeyError, ET.ParseError) as error:
        notes.append(f"Senate verification unavailable: {error}")

    result = []
    originals = {row["congress"]: row for row in directory["snapshots"]}
    for term, snapshot in sorted(snapshots.items()):
        if snapshot != originals.get(term):
            snapshot["revision"] += 1
        result.append(snapshot)
    return dict(directory, snapshots=result), notes, readable


def fetch(url):
    try:
        return url, load(url)
    except (URLError, TimeoutError, OSError) as error:
        print(f"Source unavailable: {url} ({error})", file=sys.stderr)
        return url, None


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--input", type=Path, default=RESULT)
    parser.add_argument("--output", type=Path, default=RESULT)
    parser.add_argument("--weekly-due", action="store_true", help="Print whether the weekly run is due today")
    args = parser.parse_args()
    now = datetime.now(UTC)
    today = now.astimezone(EASTERN).date()
    if args.weekly_due:
        print("true" if schedule_due(today) and not during_transition(today) else "false")
        return
    urls = [HOUSE, HOUSE_SITES, SENATE, SENATE_ROSTER, SENATE_COMMITTEES, SENATE_ASSIGNMENTS]
    with ThreadPoolExecutor(max_workers=len(urls)) as executor:
        feeds = {url: page for url, page in executor.map(fetch, urls) if page is not None}
    directory = json.loads(args.input.read_text(encoding="utf-8"))
    result, notes, readable = refresh(directory, feeds, now)
    for note in notes:
        print(note)
    if result != directory or not args.output.exists():
        args.output.write_text(json.dumps(result, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    if not readable:
        raise SystemExit("No congressional feed could be verified for the current or incoming term.")
    if result == directory:
        print("No directory change needs review.")


if __name__ == "__main__":
    main()
