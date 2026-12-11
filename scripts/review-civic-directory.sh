#!/usr/bin/env bash
set -euo pipefail

if [[ "$(git ls-remote origin refs/heads/main | cut -f 1)" != "$GITHUB_SHA" ]]; then
  echo '::error::main advanced after directory validation. Rerun from main to refresh the proposal.'
  exit 1
fi
if [[ "$(git ls-remote origin "refs/heads/$DIRECTORY_BRANCH" | cut -f 1)" != "$PREVIOUS_HEAD" ]]; then
  echo '::error::The maintenance branch changed after validation. Rerun before updating the draft.'
  exit 1
fi

pulls=$(gh api --method GET "repos/$GITHUB_REPOSITORY/pulls" -f state=all -f "head=$GITHUB_REPOSITORY_OWNER:$DIRECTORY_BRANCH" -f sort=updated -f direction=desc)
open=$(jq '[.[] | select(.state == "open")]' <<<"$pulls")
if ! jq -e --arg repo "$GITHUB_REPOSITORY" 'length <= 1 and all(.[]; .draft and .base.ref == "main" and .head.repo.full_name == $repo)' <<<"$open" >/dev/null; then
  echo '::error::An existing directory pull request is outside its draft review state.'
  exit 1
fi
number=$(jq -r '.[0].number // empty' <<<"$open")

git add -- "$DIRECTORY_FILE"
if git diff --cached --quiet; then
  echo 'The validated directory matches main.' >> "$GITHUB_STEP_SUMMARY"
  exit 0
fi
if [[ -n "$PREVIOUS_HEAD" ]]; then
  git fetch --depth=1 origin "$PREVIOUS_HEAD"
fi
updated=false
if [[ -z "$PREVIOUS_HEAD" ]] || ! git diff --cached --quiet "$PREVIOUS_HEAD" -- "$DIRECTORY_FILE"; then
  git -c 'user.name=github-actions[bot]' \
    -c 'user.email=41898282+github-actions[bot]@users.noreply.github.com' \
    commit -m 'Refresh congressional directory from official sources'
  gh auth setup-git --hostname github.com
  git push --force-with-lease="refs/heads/$DIRECTORY_BRANCH:$PREVIOUS_HEAD" origin "HEAD:refs/heads/$DIRECTORY_BRANCH"
  updated=true
fi

body="$RUNNER_TEMP/directory-review.md"
cat > "$body" <<BODY
Review the changes to the congressional directory against the official chamber sources and the [January transition runbook](https://github.com/$GITHUB_REPOSITORY/blob/main/docs/congressional-transition.md). [Validation run](https://github.com/$GITHUB_REPOSITORY/actions/runs/$GITHUB_RUN_ID).

Owner review and explicit release authorization are required before merge.
BODY
if [[ -z "$number" ]]; then
  if [[ "$updated" == false ]] && jq -e --arg sha "$PREVIOUS_HEAD" 'any(.[]; .state == "closed" and .merged_at == null and .head.sha == $sha)' <<<"$pulls" >/dev/null; then
    echo 'The owner closed the draft for this exact proposal. A new source change is required to open another draft.' >> "$GITHUB_STEP_SUMMARY"
    exit 0
  fi
  if ! gh pr create --draft --base main --head "$DIRECTORY_BRANCH" --title 'Refresh the congressional directory' --body-file "$body" >> "$GITHUB_STEP_SUMMARY"; then
    echo "The validated branch is available at https://github.com/$GITHUB_REPOSITORY/compare/main...$DIRECTORY_BRANCH?expand=1" >> "$GITHUB_STEP_SUMMARY"
    echo '::error::Draft creation failed. Check the repository Actions setting for creating pull requests or have the owner open the validated branch as a draft.'
    exit 1
  fi
else
  if [[ "$updated" == true ]]; then
    gh pr edit "$number" --body-file "$body" >/dev/null
  fi
  echo "Directory draft: https://github.com/$GITHUB_REPOSITORY/pull/$number" >> "$GITHUB_STEP_SUMMARY"
fi
