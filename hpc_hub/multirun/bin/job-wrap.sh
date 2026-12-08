#!/bin/sh
# job-wrap.sh <run> <job> <cluster> <rank> <command...>: a job of a run on several clusters (HPC Hub). Claims the
# job first (claim.sh); when another cluster has it, this copy stops without running your command. Logs started,
# finished or failed, and exits with your command's exit code (so Slurm marks a failed job FAILED).
set -u
if [ $# -lt 5 ]; then echo "usage: job-wrap.sh <run> <job> <cluster> <rank> <command...>" >&2; exit 2; fi
RUN=$1
JOB=$2
CL=$3
RANK=$4
shift 4
R=$(cd -- "$(dirname -- "$0")/.." && pwd -P) || exit 1
# shellcheck source=common.sh
. "$R/bin/common.sh"
BASE=${HPCHUB_BASE:-$HOME/.hpc-hub/runs/$RUN}
ID=${SLURM_JOB_ID:-}

log_event() {  # log_event <kind> <text> [push]: best effort, the job never waits long for git
  if lock; then
    event "$1" "$JOB" "$2"
    commit "$1 $JOB $CL" >/dev/null 2>&1
    if [ "${3:-}" = push ]; then sync_push || say "could not push the $1 event now; the watcher will"; fi
    unlock
  else
    say "could not log $1: the sync clone stayed busy"
  fi
}

got=$(sh "$R/bin/claim.sh" "$RUN" "$JOB" "$CL" "$RANK")
if [ $? -eq 3 ]; then
  say "job $JOB already runs on another cluster: this copy stops"
  log_event lost "job ${ID:-?}" push
  exit 0
fi
mkdir -p "$BASE/claimed" && echo "$ID" > "$BASE/claimed/$JOB"
say "claim of $JOB: $got"
log_event started "job ${ID:-?} on ${SLURMD_NODENAME:-?}"

"$@"
code=$?
if [ "$code" -eq 0 ]; then
  log_event finished "job ${ID:-?}" push
else
  log_event failed "job ${ID:-?} exit $code" push
fi
exit "$code"
