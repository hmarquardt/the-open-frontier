#!/usr/bin/env bash
set -euo pipefail
result="$RUNNER_TEMP/editorial-output/result.json"
story=$(jq -er '.storyId | select(test("^[a-z][a-z0-9]*(-[a-z0-9]+)*$"))' "$result")
base=$(jq -er '.base | select(. == "main" or . == "integration/editorial-intake")' "$result")
branch="editorial/$story"
prs=$(gh api --method GET "repos/$GITHUB_REPOSITORY/pulls" -f state=all -f "head=$GITHUB_REPOSITORY_OWNER:$branch" --jq 'map({number, state: (.state | ascii_upcase), isDraft: .draft, url: .html_url, baseRefName: .base.ref})')
if ! jq -e --arg base "$base" 'all(.[]; .state == "OPEN" and .isDraft and .baseRefName == $base)' <<<"$prs" >/dev/null; then
  echo "::error::An existing review has closed or left draft state. Owner reconciliation required."
  exit 1
fi
verified=$(jq -er .parent "$result")
if ! jq -e .duplicate "$result" >/dev/null; then
  git fetch "$RUNNER_TEMP/editorial-output/candidate.bundle" refs/heads/prepared-candidate
  verified=$(git rev-parse FETCH_HEAD)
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

# Token-authored commits do not reliably trigger PR CI. Attach this exact validation
# to the reviewed head so the owner can open its run from the PR checks.
if jq -e .statusEligible "$result" >/dev/null; then
  gh api --method POST "repos/$GITHUB_REPOSITORY/statuses/$verified" \
    -f state=success -f context='Editorial intake / validated draft' \
    -f description='Schema, evidence, build, browser and draft isolation passed' \
    -f target_url="https://github.com/$GITHUB_REPOSITORY/actions/runs/$GITHUB_RUN_ID" >/dev/null
fi
