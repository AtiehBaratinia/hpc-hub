#!/bin/sh
# claim.sh <run> <job> <cluster> <rank>: the first thing a job of a run on several clusters does (HPC Hub).
# Only one push can win a claim file, so only one cluster runs each job:
#   claimed  exit 0: this cluster has the job (also when it won a tie: see below)
#   lost     exit 3: another cluster started it first, or within tie_seconds and ranks better (lower number)
#   unknown  exit 0: git didn't answer; the job runs anyway, as twice is better than never
set -u
if [ $# -ne 4 ]; then echo "usage: claim.sh <run> <job> <cluster> <rank>" >&2; exit 2; fi
JOB=$2
CL=$3
RANK=$4
R=$(cd -- "$(dirname -- "$0")/.." && pwd -P) || { echo unknown; exit 0; }
# shellcheck source=common.sh
. "$R/bin/common.sh"
TIE=$(setting tie_seconds 120)

unknown() {  # git failed: log it (pushed later by the watcher) and run
  say "claim of $JOB: $1; running it anyway"
  event claimed "$JOB" "unknown: $1"
  commit "claim $JOB $CL unknown" >/dev/null 2>&1
  unlock
  echo unknown
  exit 0
}

number() { case "$1" in ''|*[!0-9]*) return 1 ;; *) return 0 ;; esac; }

if ! lock; then say "claim of $JOB: the sync clone stayed busy; running it anyway"; echo unknown; exit 0; fi
tries=0
while [ "$tries" -lt 5 ]; do
  tries=$((tries + 1))
  pull || unknown "git pull failed"
  t=$(now)
  how=first
  if [ -f "$R/claims/$JOB" ]; then
    read -r o_cl o_ts o_rank < "$R/claims/$JOB" || o_cl=""
    if [ -n "$o_cl" ] && [ "$o_cl" != "$CL" ] && number "${o_ts:-}" && number "${o_rank:-}"; then
      if [ $((t - o_ts)) -gt "$TIE" ] || [ "$o_rank" -le "$RANK" ]; then
        unlock
        echo lost
        exit 3
      fi
      how="tie won over $o_cl"
    fi
  fi
  mkdir -p "$R/claims"
  echo "$CL $t $RANK" > "$R/claims/$JOB"
  event claimed "$JOB" "$how"
  commit "claim $JOB $CL" || unknown "git commit failed"
  if push_or_drop; then
    unlock
    echo claimed
    exit 0
  fi
  pause  # someone else pushed first: pull and look again
done
unknown "push kept being turned down"
