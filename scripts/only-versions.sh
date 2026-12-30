#!/usr/bin/env bash
# Fails unless what is staged is what a release writes: changesets that are used up, changelogs, and the version of each
# package. It's made by a job that runs other people's packages, and is about to be pushed to main.
set -euo pipefail

files=$(git diff --cached --name-only --no-renames)
if other=$(grep -vE '^(\.changeset/[^/]+\.md|([^/]+/)*(CHANGELOG\.md|package\.json))$' <<< "$files"); then
  echo "::error::A release does not change: $other"
  exit 1
fi
if added=$(git diff --cached --name-only --no-renames --diff-filter=d -- .changeset | grep .); then
  echo "::error::A release only deletes changesets: $added"
  exit 1
fi
lines=$(git diff --cached --no-renames --unified=0 -- '*package.json' | grep -E '^[-+]' | grep -vE '^(---|\+\+\+) ' || true)
if other=$(grep -vE '^[-+]  "version": "[0-9]+\.[0-9]+\.[0-9]+",$' <<< "$lines" | grep .); then
  echo "::error::A release changes nothing of a package.json but its version: $other"
  exit 1
fi
