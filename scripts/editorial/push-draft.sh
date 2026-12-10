#!/usr/bin/env bash
set -euo pipefail
result="$RUNNER_TEMP/editorial-output/result.json"
story=$(jq -er '.storyId | select(test("^[a-z][a-z0-9]*(-[a-z0-9]+)*$"))' "$result")
base=$(jq -er '.base | select(. == "main" or . == "integration/editorial-intake")' "$result")
branch="editorial/$story"
prs=$(gh pr list --state all --head "$branch" --json number,state,isDraft,url,baseRefName)
if ! jq -e --arg base "$base" 'all(.[]; .state == "OPEN" and .isDraft and .baseRefName == $base)' <<<"$prs" >/dev/null; then
  echo "::error::An existing review has closed or left draft state. Owner reconciliation required."
  exit 1
fi
if ! jq -e .duplicate "$result" >/dev/null; then
  git fetch "$RUNNER_TEMP/editorial-output/candidate.bundle" refs/heads/prepared-candidate
  git push origin "FETCH_HEAD:refs/heads/$branch"
fi
url=$(jq -r '.[0].url // empty' <<<"$prs")
if [[ -z "$url" ]]; then
  body="$RUNNER_TEMP/review-body.md"
  cat > "$body" <<BODY
Review the [article, evidence, social card and approval packet](https://github.com/$GITHUB_REPOSITORY/tree/$branch/editorial/candidates/$story). [Validation run](https://github.com/$GITHUB_REPOSITORY/actions/runs/$GITHUB_RUN_ID).

Owner editorial approval and separate release authorization are pending. Work on the proposed records and open questions is listed in REVIEW.md.
BODY
  if ! url=$(gh pr create --draft --base "$base" --head "$branch" --title "Editorial draft · $story" --body-file "$body"); then
    echo "Validated branch is available. The authorized connector can open its draft PR at https://github.com/$GITHUB_REPOSITORY/compare/$base...$branch?expand=1" >> "$GITHUB_STEP_SUMMARY"
    exit 1
  fi
fi
echo "Draft PR: $url" >> "$GITHUB_STEP_SUMMARY"
