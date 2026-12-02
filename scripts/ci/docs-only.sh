#!/usr/bin/env bash
# Decides whether a change can skip the build and test gates in .github/workflows/ci.yml.
#
# Reads changed file paths on stdin, one per line. Exits 0 when every path is documentation
# that the build, the tests and the npm package never read. Exits 1 otherwise, and also when
# the list is empty, so anything unexpected runs the full gates.
set -euo pipefail

seen=0
while IFS= read -r path; do
  [ -z "$path" ] && continue
  seen=1
  case "$path" in
    # Bundled into the web UI (What's New) and parsed by the release scripts.
    CHANGELOG.md) exit 1 ;;
    *.md | docs/* | LICENSE | .github/ISSUE_TEMPLATE/* | .github/CODEOWNERS) ;;
    *) exit 1 ;;
  esac
done

[ "$seen" = 1 ]
