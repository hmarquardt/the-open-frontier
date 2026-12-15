#!/usr/bin/env bash
set -euo pipefail

# Installs and loads the local macOS LaunchAgents for The Open Frontier editorial pipeline
# using an isolated runtime worktree under ~/.local/state/the-open-frontier/runtime so
# background ticks never interfere with the owner's active working tree.

REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
STATE_DIR="${HOME}/.local/state/the-open-frontier"
RUNTIME_DIR="${STATE_DIR}/runtime"
LAUNCH_DIR="${HOME}/Library/LaunchAgents"
REF="${1:-main}"

NODE_BIN="$(command -v node)"
PYTHON_BIN_DIR="$(dirname "$(command -v python3)")"
GH_BIN_DIR="$(dirname "$(command -v gh)")"
CODEX_BIN_DIR=""
if command -v codex >/dev/null 2>&1; then
  CODEX_BIN_DIR="$(dirname "$(command -v codex)"):"
fi
PATH_ENV="${GH_BIN_DIR}:${CODEX_BIN_DIR}$(dirname "${NODE_BIN}"):${PYTHON_BIN_DIR}:/usr/local/bin:/usr/bin:/bin"
DRAFTER_CMD="${NODE_BIN} ${RUNTIME_DIR}/scripts/editorial-pipeline/drafter.mjs"

mkdir -p "${STATE_DIR}/logs" "${STATE_DIR}/briefings" "${LAUNCH_DIR}"

if [[ ! -e "${RUNTIME_DIR}/.git" ]]; then
  git -C "${REPO_ROOT}" worktree add --detach "${RUNTIME_DIR}" "${REF}"
else
  git -C "${RUNTIME_DIR}" fetch origin
  git -C "${RUNTIME_DIR}" checkout --detach "${REF}"
fi

if [[ ! -d "${RUNTIME_DIR}/node_modules" ]]; then
  (cd "${RUNTIME_DIR}" && npm ci)
fi

render_plist() {
  local template="$1"
  local dest="$2"
  sed \
    -e "s|__NODE_BIN__|${NODE_BIN}|g" \
    -e "s|__RUNTIME_DIR__|${RUNTIME_DIR}|g" \
    -e "s|__STATE_DIR__|${STATE_DIR}|g" \
    -e "s|__HOME_DIR__|${HOME}|g" \
    -e "s|__PATH_ENV__|${PATH_ENV}|g" \
    -e "s|__DRAFTER_CMD__|${DRAFTER_CMD}|g" \
    "${template}" > "${dest}"
}

PIPELINE_PLIST="${LAUNCH_DIR}/com.openfrontier.editorial-pipeline.plist"
BRIEFING_PLIST="${LAUNCH_DIR}/com.openfrontier.editorial-briefing.plist"

render_plist "${REPO_ROOT}/ops/launchd/com.openfrontier.editorial-pipeline.plist.template" "${PIPELINE_PLIST}"
render_plist "${REPO_ROOT}/ops/launchd/com.openfrontier.editorial-briefing.plist.template" "${BRIEFING_PLIST}"

UID_NUM="$(id -u)"
for label in com.openfrontier.editorial-pipeline com.openfrontier.editorial-briefing; do
  launchctl bootout "gui/${UID_NUM}/${label}" 2>/dev/null || true
done

launchctl bootstrap "gui/${UID_NUM}" "${PIPELINE_PLIST}"
launchctl bootstrap "gui/${UID_NUM}" "${BRIEFING_PLIST}"

echo "Installed and loaded LaunchAgents:"
launchctl list | grep openfrontier || true
