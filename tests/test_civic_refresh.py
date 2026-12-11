"""Simulate the official feed shapes with synthetic names and no live requests."""
from copy import deepcopy
from datetime import date, datetime, timezone
from pathlib import Path
import runpy
import unittest
from unittest.mock import patch

SCRIPT = Path(__file__).resolve().parents[1] / "scripts" / "refresh-civic-directory.py"
implementation = runpy.run_path(str(SCRIPT))
refresh = implementation["refresh"]
start = implementation["start"]
TODAY = date(2027, 1, 3)
BEFORE = datetime(2027, 1, 3, 16, 59, tzinfo=timezone.utc)
AFTER = datetime(2027, 1, 3, 18, tzinfo=timezone.utc)


def feed(name, body):
    url = implementation[name]
    return {url: (body.encode(), url)}


def house(congress=120, date_label="January 3, 2027"):
    return feed("HOUSE", f'''<MemberData publish-date="{date_label}">
      <title-info><congress-num>{congress}</congress-num></title-info><members>
      <member><statedistrict>CA01</statedistrict><member-info><bioguideID>T000001</bioguideID>
      <official-name>Test Representative</official-name><sworn-date date="20270103" /></member-info></member>
      <member><statedistrict>CA02</statedistrict><member-info><bioguideID>T000002</bioguideID>
      <official-name>Test Member-Elect</official-name><sworn-date date="" /></member-info></member>
      <member><statedistrict>CA03</statedistrict><member-info><footnote>Vacancy due to resignation.</footnote></member-info></member>
      <member><statedistrict>CA04</statedistrict><member-info><footnote>The vacancy election is under review.</footnote></member-info></member>
      </members></MemberData>''')


def senate(congress=120, stamp="2027-01-03T12:40-05:00", generated="Sunday, January 3, 2027: 12:40 PM EST"):
    return feed("SENATE", f'''<contact_information><member><member_full>Sample (I-CA)</member_full>
      <first_name>Test</first_name><last_name>Sample</last_name><bioguide_id>T000003</bioguide_id>
      <state>CA</state></member><last_updated>{stamp}</last_updated></contact_information>''') | feed(
        "SENATE_ROSTER", f'''<!-- senators_cfm.xml Version: fixture was generated at: {generated} in folder: fixture -->
        <div class="contentsubtitle">Senators of the {congress}th Congress</div>
        <option value="">Sample (I-CA)</option>'''
    )


def assignments(congress=120, time="12:55:05 PM EST", code="SSBK"):
    return feed("SENATE_COMMITTEES", f'''<senators><lastUpdate><date>Sunday, January 3, 2027</date>
      <time>{time}</time></lastUpdate><senator><state>CA</state><bioguideId>T000003</bioguideId>
      <name><last>Sample</last></name><committees><committee code="SSBK00">Committee on Banking</committee>
      </committees></senator></senators>''') | feed("SENATE_ASSIGNMENTS", f'''
      <h1>Committee Assignments of the {congress}th Congress</h1>
      <a name="SampleCA">&nbsp;</a><a href="https://www.senate.gov/">Sample, Test</a> (I-CA)
      <a href="/general/committee_membership/committee_memberships_{code}.htm">Committee</a>''')


class CongressionalRefreshTest(unittest.TestCase):
    def setUp(self):
        self.baseline = dict(
            schema_version=2, states={"CA": "California"},
            snapshots=[implementation["empty_snapshot"](119, date(2026, 12, 11))],
        )
        self.baseline["snapshots"][0]["revision"] = 1
        blocker = patch.dict(implementation["house_records"].__globals__, {"clerk_website": lambda _ident: (None, None)})
        blocker.start()
        self.addCleanup(blocker.stop)

    def incoming(self, feeds, timestamp=AFTER, base=None):
        result, notes, readable = refresh(base or self.baseline, feeds, timestamp)
        self.assertTrue(readable, notes)
        self.assertEqual(result["snapshots"][0], self.baseline["snapshots"][0])
        return result, result["snapshots"][1], notes

    def test_house_stages_official_names_before_noon_and_waits_for_sworn_date(self):
        staged, snapshot, _notes = self.incoming(house(date_label="January 2, 2027"), BEFORE)
        self.assertEqual(snapshot["effectiveFrom"], start(120).strftime("%Y-%m-%dT%H:%M:%SZ"))
        self.assertEqual({office["id"] for office in snapshot["pendingOffices"]}, {"T000001", "T000002"})
        self.assertFalse(snapshot["offices"])
        self.assertIsNone(snapshot["sources"]["house"])
        _, confirmed, _notes = self.incoming(house(), base=staged)
        self.assertEqual([office["id"] for office in confirmed["offices"]], ["T000001"])
        self.assertEqual([office["id"] for office in confirmed["pendingOffices"]], ["T000002"])
        self.assertEqual(confirmed["revision"], 2)

    def test_confirmed_vacancy_differs_from_incomplete_row_and_no_contacts_are_inferred(self):
        _, snapshot, _notes = self.incoming(house())
        self.assertEqual(snapshot["vacancies"], [{"state": "CA", "district": 3}])
        self.assertEqual(snapshot["offices"][0]["channels"], [])
        self.assertIsNone(snapshot["sources"]["senate"])

    def test_cross_congress_and_mismatched_senate_rosters_are_withheld(self):
        for bad in (
            senate(congress=119),
            senate(generated="Sunday, January 3, 2027: 12:41 PM EST"),
            senate(stamp="2027-01-03T11:40-05:00", generated="Sunday, January 3, 2027: 11:40 AM EST"),
        ):
            with self.subTest(feed=bad):
                _, snapshot, _notes = self.incoming(house() | bad)
                self.assertEqual([row["chamber"] for row in snapshot["offices"]], ["house"])

    def test_incoming_senate_does_not_join_outgoing_house(self):
        _, snapshot, _notes = self.incoming(senate() | house(congress=119))
        self.assertEqual([office["chamber"] for office in snapshot["offices"]], ["senate"])
        self.assertIsNone(snapshot["sources"]["house"])

    def test_committee_delay_and_mismatched_assignments_do_not_block_senators(self):
        for bad in (assignments(congress=119), assignments(time="11:55:05 AM EST"), assignments(code="SSJU")):
            with self.subTest(feed=bad):
                _, snapshot, notes = self.incoming(senate() | bad)
                self.assertTrue(any("committee verification unavailable" in note for note in notes))
                self.assertIsNone(snapshot["sources"]["senateCommittees"])
                self.assertEqual(snapshot["offices"][0]["committees"], [])
        result, snapshot, _notes = self.incoming(senate() | assignments())
        self.assertEqual(snapshot["offices"][0]["committees"], ["SSBK00"])
        self.assertEqual(snapshot["sources"]["senateCommittees"]["congress"], 120)
        unchanged, _notes, readable = refresh(deepcopy(result), senate() | assignments(), AFTER)
        self.assertTrue(readable)
        self.assertEqual(unchanged, result)

    def test_no_source_cannot_mutate_historical_data(self):
        result, _notes, readable = refresh(self.baseline, {}, AFTER)
        self.assertFalse(readable)
        self.assertEqual(result, self.baseline)

    def test_maintenance_window_is_inclusive(self):
        due = implementation["schedule_due"]
        urgent = implementation["during_transition"]
        self.assertTrue(due(date(2026, 12, 28)))
        self.assertTrue(urgent(date(2026, 12, 28)))
        self.assertTrue(due(date(2027, 1, 15)))
        self.assertFalse(due(date(2027, 1, 16)))
        self.assertFalse(urgent(date(2027, 1, 18)))
        self.assertTrue(due(date(2027, 1, 18)))


if __name__ == "__main__":
    unittest.main()
