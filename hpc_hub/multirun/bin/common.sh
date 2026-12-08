# Shared by claim.sh, job-wrap.sh, watch.sh and stop.sh of a run on several clusters (HPC Hub). Sourced, after the
# caller set R: the run's folder (.hpchub/runs/<run>) in this cluster's own clone of the project's hpc-hub-runs
# branch, the "sync clone" under ~/.hpc-hub/runs/<run>/sync, which only these scripts change (never your working
# folder), and CL: this cluster's id. POSIX sh; needs git, coreutils, grep and sed.
#
# Rules that keep every clone able to pull: events.log and notes.md only ever get lines added (.gitattributes merges
# them as a union), and a change to claims/ is pushed at once or dropped (push_or_drop), never left behind.

TOP=$(git -C "$R" rev-parse --show-toplevel 2>/dev/null) || TOP=""
LOCK="$TOP/.git/hpchub.lock"

now() {  # epoch seconds; tests give the time with HPCHUB_NOW
  if [ -n "${HPCHUB_NOW:-}" ]; then echo "$HPCHUB_NOW"; else date +%s; fi
}

pause() {  # a short random wait between tries, so clusters that collided don't collide again
  if [ -n "${HPCHUB_PAUSE:-}" ]; then sleep "$HPCHUB_PAUSE"; return; fi
  n=$(od -An -N1 -tu1 /dev/urandom 2>/dev/null | tr -dc 0-9)
  sleep $(( ${n:-0} % 3 + 1 ))
}

say() {  # a line in the job's or the watcher's log
  echo "$(date '+%F %T') hpc-hub: $*" >&2
}

setting() {  # setting <key> <default>: a number or true/false from run.json, which HPC Hub writes one key a line
  v=$(sed -n "s/^  \"$1\": *\([0-9a-z][0-9a-z]*\).*/\1/p" "$R/run.json" 2>/dev/null | head -n 1)
  echo "${v:-$2}"
}

lock() {  # every job of this run on this cluster shares the sync clone: one git command at a time
  [ -n "$TOP" ] || return 1
  i=0
  while ! mkdir "$LOCK" 2>/dev/null; do
    # a holder that died (its node failed) leaves the lock: older than 10 minutes is taken over
    if [ -d "$LOCK" ] && [ $(( $(date +%s) - $(stat -c %Y "$LOCK" 2>/dev/null || date +%s) )) -gt 600 ]; then
      say "taking over a lock left for over 10 minutes"
      rmdir "$LOCK" 2>/dev/null
      continue
    fi
    i=$((i + 1))
    [ "$i" -lt "${HPCHUB_LOCK_WAIT:-240}" ] || return 1
    sleep 0.5
  done
  LOCKED=1
}

unlock() {
  if [ "${LOCKED:-}" = 1 ]; then rmdir "$LOCK" 2>/dev/null; LOCKED=""; fi
}

g() {  # git in the sync clone; your own name on its commits when git knows it, else HPC Hub's
  if git -C "$TOP" config user.email >/dev/null 2>&1; then
    git -C "$TOP" "$@"
  else
    git -C "$TOP" -c user.name="HPC Hub" -c user.email="hpc-hub@localhost" "$@"
  fi
}

event() {  # event <kind> <job> <text>: one line in events.log (committed with the next commit)
  printf '%s %s %s %s %s\n' "$(now)" "$CL" "$1" "${2:--}" "${3:-}" >> "$R/events.log"
}

commit() {  # commit <message>: what changed in the run's folder; nothing changed is fine
  g add -A -- "$R" || return 1
  g diff --cached --quiet && return 0
  g commit -q -m "$1"
}

pull() {  # the others' claims, events and notes. 1 when git didn't answer
  g pull -q --rebase >/dev/null 2>&1 && return 0
  if [ -d "$TOP/.git/rebase-merge" ] || [ -d "$TOP/.git/rebase-apply" ]; then
    g rebase --abort >/dev/null 2>&1
    # it can't merge (it never should): take theirs, keep our events lines
    if g fetch -q >/dev/null 2>&1; then
      say "pull did not merge: taking the shared copy, keeping this cluster's events"
      cp "$R/events.log" "$TOP/.git/hpchub-ours" 2>/dev/null
      g reset -q --hard "@{u}" || return 1
      if [ -f "$TOP/.git/hpchub-ours" ]; then
        cp "$R/events.log" "$TOP/.git/hpchub-theirs" 2>/dev/null || : > "$TOP/.git/hpchub-theirs"
        grep -vxF -f "$TOP/.git/hpchub-theirs" "$TOP/.git/hpchub-ours" >> "$R/events.log"
        rm -f "$TOP/.git/hpchub-ours" "$TOP/.git/hpchub-theirs"
        commit "events of $CL"
      fi
      return 0
    fi
  fi
  return 1
}

sync_push() {  # push this clone's commits, pulling first when someone else pushed. 1 when it couldn't
  i=0
  while [ "$i" -lt 5 ]; do
    i=$((i + 1))
    g push -q >/dev/null 2>&1 && return 0
    pull || return 1
    pause
  done
  return 1
}

push_or_drop() {  # the last commit (a claim) goes out now, or it is taken back: 0 pushed, 1 taken back
  g push -q >/dev/null 2>&1 && return 0
  g reset -q --hard HEAD~1
  return 1
}

owner() {  # owner <job>: the cluster that has its claim, "" when none
  if [ -f "$R/claims/$1" ]; then sed -n '1s/ .*//p' "$R/claims/$1"; fi
}

settled() {  # settled <job>: finished somewhere, or its fixes ran out
  grep -qF " finished $1 " "$R/events.log" || grep -qF " failed $1 gave up" "$R/events.log"
}

send() {  # send <kind> <job...>: sbatch each through this cluster's submit.sh (made by HPC Hub), in order, and log
  # <kind> (submitted, resubmitted). Prints "ok <job> <id>" or "fail <job> <why>"; stops at the first that Slurm
  # turns down (a full queue: the watcher sends the rest later). The caller holds the lock and commits.
  kind=$1
  shift
  for j in "$@"; do
    if out=$(sh "$BASE/submit.sh" "$j" </dev/null 2>&1); then
      event "$kind" "$j" "job $out"
      echo "ok $j $out"
    else
      echo "fail $j $(printf '%s' "$out" | tr '\n' ' ')"
      return 1
    fi
  done
}

unschedule() {  # take this run's watcher out of scrontab
  command -v scrontab >/dev/null 2>&1 || return 0
  cur=$(scrontab -l 2>/dev/null) || return 0
  case "$cur" in *"# hpc-hub-run-$RUN begin"*) ;; *) return 0 ;; esac
  printf '%s\n' "$cur" | sed "/^# hpc-hub-run-$RUN begin\$/,/^# hpc-hub-run-$RUN end\$/d" > "$BASE/scrontab.new"
  scrontab "$BASE/scrontab.new" </dev/null && rm -f "$BASE/scrontab.new"
}
