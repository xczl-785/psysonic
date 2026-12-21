#!/usr/bin/env bash
set -eu
export PATH="$PATH:/opt/homebrew/bin:/usr/local/bin"
exec node "$(dirname -- "$0")/scripts/clean-cache.mjs" "$@"
