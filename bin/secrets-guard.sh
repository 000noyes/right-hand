#!/usr/bin/env bash
# secrets-guard: refuse to commit a token-shaped string or a real-data path.
#
# Wire it as a pre-commit hook:
#   ln -sf ../../bin/secrets-guard.sh .git/hooks/pre-commit
# Or run it directly on files: bin/secrets-guard.sh path/to/file ...
# With no args it scans the staged set (git diff --cached).
#
# This is a belt-and-suspenders control on top of .gitignore: the gitignore keeps
# real data out of the tree, this stops a token or real-data path that slipped
# past it from ever being committed.

set -u

# Token-shaped strings (read-only OAuth tokens, cloud keys, private keys).
TOKEN_RE='(AKIA[0-9A-Z]{16}|ghp_[A-Za-z0-9]{20,}|gho_[A-Za-z0-9]{20,}|xox[bpas]-[A-Za-z0-9-]{10,}|sk-ant-[A-Za-z0-9-]{20,}|sk_live_[A-Za-z0-9]{20,}|ya29\.[A-Za-z0-9_-]{20,}|-----BEGIN [A-Z ]*PRIVATE KEY-----|"(access_token|refresh_token|client_secret)"[[:space:]]*:[[:space:]]*"[A-Za-z0-9._-]{16,}")'

# Paths that must never be committed (real data / credentials).
PATH_RE='(^|/)(\.tokens/|config\.json$|input/)|\.items\.json$|\.token$'

fail=0

scan_file() {
  local f="$1"
  if echo "$f" | grep -qE "$PATH_RE"; then
    echo "secrets-guard: refusing real-data/credential path: $f" >&2
    fail=1
  fi
  [ -f "$f" ] || return 0
  if grep -InqE "$TOKEN_RE" "$f" 2>/dev/null; then
    echo "secrets-guard: token-shaped string found in: $f" >&2
    fail=1
  fi
}

if [ "$#" -gt 0 ]; then
  for f in "$@"; do scan_file "$f"; done
else
  # staged set
  while IFS= read -r f; do
    [ -n "$f" ] || continue
    if echo "$f" | grep -qE "$PATH_RE"; then
      echo "secrets-guard: refusing to commit real-data/credential path: $f" >&2
      fail=1
      continue
    fi
    # scan staged content
    if git show ":$f" 2>/dev/null | grep -InqE "$TOKEN_RE"; then
      echo "secrets-guard: token-shaped string staged in: $f" >&2
      fail=1
    fi
  done < <(git diff --cached --name-only --diff-filter=ACM 2>/dev/null)
fi

if [ "$fail" -ne 0 ]; then
  echo "secrets-guard: commit refused. Remove the secret/real-data path and try again." >&2
  exit 1
fi
exit 0
