#!/usr/bin/env python3
"""Refresh the checked-in congressional snapshot from chamber and office sites."""
import argparse
from concurrent.futures import ThreadPoolExecutor
from datetime import date, datetime, timedelta
from html.parser import HTMLParser
import json
from pathlib import Path
import re
import unicodedata
from urllib.error import URLError
from urllib.parse import urljoin, urlsplit
from urllib.request import Request, urlopen
from xml.etree import ElementTree as ET

HOUSE = "https://clerk.house.gov/xml/lists/MemberData.xml"
HOUSE_SITES = "https://www.house.gov/representatives"
SENATE = "https://www.senate.gov/general/contact_information/senators_cfm.xml"
SENATE_COMMITTEES = "https://www.senate.gov/legislative/LIS_MEMBER/cvc_member_data.xml"
RESULT = Path(__file__).resolve().parents[1] / "src/data/civic/directory.json"


def load(url, timeout=18):
    with urlopen(Request(url, headers={"User-Agent": "OpenFrontier-CivicDirectory/1.0"}), timeout=timeout) as response:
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
        return None
    if not official(home, "house"):
        return None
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


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output", type=Path, default=RESULT)
    args = parser.parse_args()
    checked = date.today()
    day = checked.isoformat()
    with ThreadPoolExecutor(max_workers=4) as executor:
        raw_house, raw_sites, raw_senate, raw_assignments = executor.map(load, [HOUSE, HOUSE_SITES, SENATE, SENATE_COMMITTEES])
    house, senate, assignments = (ET.fromstring(x[0]) for x in (raw_house, raw_senate, raw_assignments))
    if (house.tag, senate.tag, assignments.tag) != ("MemberData", "contact_information", "senators"):
        raise ValueError("Unexpected congressional feed")
    house_date = datetime.strptime(house.attrib["publish-date"], "%B %d, %Y").date()
    senate_date = date.fromisoformat(value(senate, "last_updated")[:10])
    roster_date = datetime.strptime(value(assignments, "lastUpdate/date"), "%A, %B %d, %Y").date()
    for record_date in (house_date, senate_date, roster_date):
        if not (checked - timedelta(days=30) <= record_date <= checked):
            raise ValueError(f"Congressional feed date requires review: {record_date}")
    sites_html = raw_sites[0].decode("utf-8")
    sites = house_sites(sites_html)
    site_labels = {}
    for href, label in Links(sites_html).items:
        site_labels.setdefault(href, []).append(label)
    committees = {}
    for row in house.findall("committees/committee"):
        key = row.attrib["comcode"]
        committees[key] = dict(id=key, name=value(row, "committee-fullname"), chamber="house", source=HOUSE)
    memberships = {}
    for row in assignments.findall("senator"):
        key = value(row, "bioguideId")
        memberships[key] = []
        for committee in row.findall("committees/committee"):
            code = committee.attrib["code"]
            committees[code] = dict(id=code, name=(committee.text or "").strip(), chamber="senate", source=SENATE_COMMITTEES)
            memberships[key].append(code)
    offices, vacancies, states, house_websites = [], [], {}, []
    for row in house.findall("members/member"):
        seat = value(row, "statedistrict")
        info = row.find("member-info")
        state, district = seat[:2], int(seat[2:])
        name = value(info, "state/state-fullname")
        states[state] = name
        ident = value(info, "bioguideID")
        if not ident:
            vacancies.append(dict(state=state, district=district))
            continue
        site = sites.get((name, district))
        site_source = HOUSE_SITES
        # Match the seat and the name in the official websites table before using it.
        if site:
            labels = site_labels[site]
            surname = normalized_name(value(info, "lastname"))
            if not any(surname in normalized_name(label.split(",")[0]) for label in labels):
                site = None
        if not site:
            site, site_source = clerk_website(ident)
        urls = [channel("website", site, site_source, day)] if site else []
        phone = normalize_phone(value(info, "phone"))
        if phone:
            urls.append(channel("phone", phone, HOUSE, day))
        office = dict(id=ident, name=value(info, "official-name"), chamber="house", state=state,
                      district=district, committees=sorted({c.attrib["comcode"] for c in row.findall("committee-assignments/committee") if "comcode" in c.attrib}),
                      source=HOUSE, channels=urls)
        if value(info, "office-room") and value(info, "office-building") and value(info, "office-zip"):
            room = value(info, "office-room")
            building = value(info, "office-building")
            postal = value(info, "office-zip")
            office["address"] = f"{room} {building}, Washington, DC {postal}"
        offices.append(office)
        if site:
            house_websites.append((office, site))
    with ThreadPoolExecutor(max_workers=16) as executor:
        for (office, _), contact in zip(house_websites, executor.map(lambda item: house_contact(item[1], day), house_websites), strict=True):
            if contact:
                office["channels"].insert(0, contact)
    for row in senate.findall("member"):
        ident = value(row, "bioguide_id")
        website, contact = value(row, "website"), value(row, "email")
        urls = []
        if official(contact, "senate"):
            urls.append(channel("contact", contact, SENATE, day))
        if official(website, "senate"):
            urls.append(channel("website", website, SENATE, day))
        phone = normalize_phone(value(row, "phone"))
        if phone:
            urls.append(channel("phone", phone, SENATE, day))
        office = dict(id=ident, name=value(row, "first_name") + " " + value(row, "last_name"),
                      chamber="senate", state=value(row, "state"), committees=sorted(set(memberships[ident])),
                      source=SENATE, channels=urls)
        if value(row, "address"):
            office["address"] = value(row, "address")
        offices.append(office)
    # A silent partial feed would otherwise look like vacancies in the UI.
    house_count = sum(o["chamber"] == "house" for o in offices)
    senate_count = len(offices) - house_count
    if len(states) != 56 or not 420 <= house_count <= 441 or not 95 <= senate_count <= 100:
        raise ValueError(f"Incomplete snapshot: {len(states)} jurisdictions, {house_count} House, {senate_count} Senate")
    if len({o["id"] for o in offices}) != len(offices):
        raise ValueError("Duplicate congressional office identifier")
    snapshot = dict(schema_version=1, congress=int(value(house, "title-info/congress-num")), verifiedOn=day,
                    housePublishedOn=house_date.isoformat(), senatePublishedOn=senate_date.isoformat(),
                    senateCommitteesOn=roster_date.isoformat(), states=states, vacancies=vacancies,
                    committees=sorted(committees.values(), key=lambda c: c["id"]),
                    offices=sorted(offices, key=lambda o: (o["state"], o["chamber"], o.get("district", 0), o["name"])))
    args.output.write_text(json.dumps(snapshot, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"{house_count} House offices, {senate_count} Senate offices, {len(house_websites)} official House sites, "
          f"{sum(o['chamber'] == 'house' and any(c['kind'] == 'contact' for c in o['channels']) for o in offices)} House contact links")


if __name__ == "__main__":
    main()
