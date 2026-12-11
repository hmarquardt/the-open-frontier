"""Check draft branch idempotency with a local Git remote and a fake gh."""
import json
import os
from pathlib import Path
import subprocess
from tempfile import TemporaryDirectory
import unittest

SCRIPT = Path(__file__).resolve().parents[1] / "scripts" / "review-civic-directory.sh"
BRANCH = "maintenance/congressional-directory"


class DirectoryReviewTest(unittest.TestCase):
    def setUp(self):
        temp = TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.root = Path(temp.name)
        self.work = self.root / "work"
        self.work.mkdir()
        self.git("init", "-b", "main")
        self.git("config", "user.name", "Repository Owner")
        self.git("config", "user.email", "test@example.com")
        self.directory = self.work / "directory.json"
        self.directory.write_text("baseline")
        self.git("add", "directory.json")
        self.git("commit", "-m", "Baseline")
        self.base = self.git("rev-parse", "HEAD")
        self.git("init", "--bare", str(self.root / "origin.git"))
        self.git("remote", "add", "origin", str(self.root / "origin.git"))
        self.git("push", "origin", "main")
        self.ledger = self.root / "gh.log"
        self.review = self.root / "review.json"
        fake = self.root / "gh"
        fake.write_text("""#!/usr/bin/env bash
set -e
printf '%s\n' "$*" >> "$GH_LEDGER"
if [[ "$1" == 'api' ]]; then
  cat "$GH_REVIEW"
elif [[ "$1 $2" == 'pr create' ]]; then
  if [[ "${GH_CREATE_ALLOWED:-true}" != 'true' ]]; then exit 1; fi
  printf '%s\n' '[{"number":123,"state":"open","draft":true,"base":{"ref":"main"},"head":{"repo":{"full_name":"owner/repo"}}}]' > "$GH_REVIEW"
  echo 'https://github.com/owner/repo/pull/123'
fi
""")
        fake.chmod(0o700)
        self.review.write_text("[]")
        self.env = dict(
            os.environ,
            PATH=str(self.root) + os.pathsep + os.environ["PATH"],
            GH_LEDGER=str(self.ledger), GH_REVIEW=str(self.review),
            DIRECTORY_FILE="directory.json", DIRECTORY_BRANCH=BRANCH,
            GITHUB_REPOSITORY="owner/repo", GITHUB_REPOSITORY_OWNER="owner",
            GITHUB_SHA=self.base, GITHUB_STEP_SUMMARY=str(self.root / "summary.md"),
            GITHUB_RUN_ID="200", RUNNER_TEMP=str(self.root),
        )

    def git(self, *args):
        return subprocess.check_output(["git", *args], cwd=self.work, text=True, stderr=subprocess.PIPE).strip()

    def branch_head(self):
        return self.git("ls-remote", "origin", f"refs/heads/{BRANCH}").split("\t")[0]

    def propose(self, content, *, allowed=True):
        self.git("reset", "--hard", self.base)
        self.directory.write_text(content)
        return subprocess.run(
            ["bash", str(SCRIPT)], cwd=self.work, capture_output=True, text=True,
            env=dict(self.env, PREVIOUS_HEAD=self.branch_head(), GH_CREATE_ALLOWED=str(allowed).lower()),
            check=False,
        )

    def test_no_empty_commit_and_one_draft_with_idempotent_updates(self):
        first = self.propose("baseline")
        self.assertEqual(first.returncode, 0, first.stderr)
        self.assertEqual(self.branch_head(), "")
        self.assertEqual(self.propose("new listing").returncode, 0)
        published_head = self.branch_head()
        self.assertNotEqual(published_head, "")
        self.assertEqual(self.propose("new listing").returncode, 0)
        self.assertEqual(self.branch_head(), published_head)
        self.assertEqual(self.propose("revised listing").returncode, 0)
        self.assertNotEqual(self.branch_head(), published_head)
        commands = self.ledger.read_text().splitlines()
        self.assertEqual(sum(command.startswith("pr create ") for command in commands), 1)
        self.assertEqual(sum(command.startswith("pr edit 123 ") for command in commands), 1)
        self.assertEqual(self.git("ls-remote", "origin", "main").split("\t")[0], self.base)

    def test_permission_failure_leaves_validated_branch_and_reuses_it_on_retry(self):
        failed = self.propose("new listing", allowed=False)
        self.assertNotEqual(failed.returncode, 0)
        self.assertIn("Draft creation failed", failed.stdout)
        self.assertIn("compare/main...", (self.root / "summary.md").read_text())
        retained = self.branch_head()
        self.assertNotEqual(retained, "")
        self.assertEqual(self.propose("new listing").returncode, 0)
        self.assertEqual(self.branch_head(), retained)
        self.assertTrue(json.loads(self.review.read_text())[0]["draft"])

    def test_does_not_reopen_a_proposal_the_owner_closed_without_merging(self):
        self.assertEqual(self.propose("new listing").returncode, 0)
        previous = self.branch_head()
        closed = {"state": "closed", "merged_at": None, "head": {"sha": previous}}
        self.review.write_text(json.dumps([closed]))
        self.assertEqual(self.propose("new listing").returncode, 0)
        self.assertEqual(self.branch_head(), previous)
        self.assertEqual(self.ledger.read_text().count("pr create "), 1)


if __name__ == "__main__":
    unittest.main()
