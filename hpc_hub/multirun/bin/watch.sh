#!/bin/sh
# watch.sh <run> <cluster>: one look of a run's watcher on this cluster (HPC Hub), every ~5 minutes from scrontab
# or from a small watcher job. Deterministic steps here; the AI agent (agent.sh) only for judgment:
#  1. pull; cancel this cluster's copies of jobs another cluster claimed (a running one only when it lost a tie)
#  2. a copy here that failed: the agent reads the error and fixes it (fix_tries at most for each job, counted over
#     all clusters), writes a note for the others, and the job goes again
#  3. new notes from other clusters: the agent applies them to the jobs still waiting here (apply_fixes_to_waiting)
#  4. jobs that never went here (the queue was full) go when nobody has them yet
#  5. every job finished, or out of fixes: the watcher stops itself
# Never touches a job that isn't this run's copy on this cluster.
set -u
if [ $# -ne 2 ]; then echo "usage: watch.sh <run> <cluster>" >&2; exit 2; fi
RUN=$1
CL=$2
R=$(cd -- "$(dirname -- "$0")/.." && pwd -P) || exit 1
# shellcheck source=common.sh
. "$R/bin/common.sh"
BASE=${HPCHUB_BASE:-$HOME/.hpc-hub/runs/$RUN}
PROJECT=$TOP
AGENT=agent
WATCHER=""
# shellcheck disable=SC1091 # written by HPC Hub: PROJECT, AGENT, WATCHER
[ -f "$BASE/conf" ] && . "$BASE/conf"
FIX_TRIES=$(setting fix_tries 2)
APPLY=$(setting apply_fixes_to_waiting true)
ORDER="$R/order/$CL"
set -f  # opts and lists are split on spaces, never globbed
mkdir -p "$BASE/ids" "$BASE/sent" "$BASE/handled" "$BASE/logs" "$BASE/opts"
if [ -f "$BASE/stopped" ]; then say "this run's watcher has stopped"; exit 0; fi
if [ ! -f "$ORDER" ]; then say "no jobs for $CL in this run"; exit 1; fi
trap 'unlock' EXIT
now > "$BASE/last-look"

in_queue() {  # in_queue <slurm id>: its state while in the queue, "" once it left
  printf '%s\n' "$Q" | grep "^$1|" | sed 's/.*|//' | head -n 1
}

ended() {  # ended <slurm id>: how it ended, from sacct ("" when sacct doesn't know yet)
  sacct -n -X -P -j "$1" -o State </dev/null 2>/dev/null | head -n 1 | sed 's/ .*//'
}

agent() {  # agent <prompt file> <log name>: run the agent in the project folder, with a time limit
  rm -f "$BASE/note.md"
  ( cd "$PROJECT" && OUT=$BASE && export OUT &&
    timeout "${HPCHUB_AGENT_TIME:-3600}" sh "$BASE/agent.sh" "$1" ) </dev/null > "$BASE/logs/$2.log" 2>&1
}

note_in() {  # the agent's note (note.md) into the shared notes, under the lock
  [ -s "$BASE/note.md" ] || return 0
  { echo; echo "## $(date -u +%Y-%m-%dT%H:%M:%SZ) $AGENT on $CL"; echo
    sed 's/^## /### /' "$BASE/note.md"; } >> "$R/notes.md"
  rm -f "$BASE/note.md"
}

# 1. look, under the lock
lock || { say "the sync clone is busy: next time"; exit 0; }
pull || say "git pull failed: going by what this clone has"
if Q=$(squeue -h -u "${USER:-$(id -un)}" -o '%i|%j|%T' </dev/null 2>/dev/null); then QOK=1; else QOK=0; fi
fails=""
later=""
waiting=""
while read -r JOB _ <&3; do
  [ -n "$JOB" ] || continue
  id=$(cat "$BASE/ids/$JOB" 2>/dev/null)
  who=$(owner "$JOB")
  if [ -z "$id" ]; then
    if [ ! -f "$BASE/sent/$JOB" ] && [ -z "$who" ] && ! settled "$JOB"; then later="$later $JOB"; fi
    continue
  fi
  [ "$QOK" = 1 ] || continue  # Slurm didn't answer: nothing is cancelled on a guess
  st=$(in_queue "$id")
  if [ -n "$st" ]; then
    if [ -n "$who" ] && [ "$who" != "$CL" ]; then
      if [ "$st" != RUNNING ]; then
        if scancel "$id" </dev/null; then event cancelled "$JOB" "job $id: $who has it"; rm -f "$BASE/ids/$JOB"; fi
      elif [ "$(cat "$BASE/claimed/$JOB" 2>/dev/null)" = "$id" ]; then
        # it had claimed the job, then a better-ranked cluster started it within tie_seconds and took it over
        if scancel "$id" </dev/null; then event tie-yield "$JOB" "job $id: $who won the tie"; rm -f "$BASE/ids/$JOB"; fi
      fi  # else it just started: its own claim.sh sees the claim and stops it
    elif [ "$st" = PENDING ]; then
      waiting="$waiting $JOB:$id"
    fi
    continue
  fi
  end=$(ended "$id")
  case "$end" in
    FAILED|OUT_OF_MEMORY|TIMEOUT|NODE_FAIL)
      if [ -z "$who" ] || [ "$who" = "$CL" ]; then
        fails="$fails $JOB:$id:$end"
        grep -qF " $CL failed $JOB job $id " "$R/events.log" || event failed "$JOB" "job $id $end"
      else
        rm -f "$BASE/ids/$JOB"
      fi ;;
    "") ;;  # sacct doesn't know it yet: next time
    *) rm -f "$BASE/ids/$JOB" ;;  # finished, or cancelled (by you, or as another cluster had it)
  esac
done 3< "$ORDER"
commit "watcher on $CL" >/dev/null
sync_push || say "could not push: next time"
unlock

# 2. failed copies here: the agent fixes, the job goes again
for f in $fails; do
  JOB=${f%%:*}
  rest=${f#*:}
  id=${rest%%:*}
  end=${rest#*:}
  tries=$(grep -cF " resubmitted $JOB " "$R/events.log")
  if [ ! -f "$BASE/handled/$id" ]; then
    if [ "$tries" -ge "$FIX_TRIES" ]; then
      lock || continue
      event failed "$JOB" "gave up after $tries fixes"
      rm -f "$BASE/ids/$JOB"
      commit "$JOB gave up on $CL" >/dev/null
      sync_push || say "could not push: next time"
      unlock
      continue
    fi
    p="$BASE/prompt-$JOB.md"
    {
      echo "You are the watcher agent of HPC Hub's run $RUN, on the cluster $CL. The same jobs run on several"
      echo "clusters; each job runs once. Job $JOB failed here (Slurm job $id, $end). Fix try $((tries + 1)) of $FIX_TRIES."
      echo
      echo "Its project folder (you are in it): $PROJECT"
      echo
      echo "Do this:"
      echo "- Find why it failed. Change the job's script or code in the project folder so it runs, and commit"
      echo "  the change with git. Do not push: HPC Hub pushes it after you finish."
      echo "- If it needs other Slurm resources (memory, time, cores), write them as sbatch options on one line"
      echo "  (for example --mem=600G --time=24:00:00) to $BASE/opts/$JOB"
      echo "- Write a short note for the other clusters to $BASE/note.md: what failed and what you changed."
      echo "- Do not submit, cancel or change any Slurm job: HPC Hub sends the job again after you finish."
      echo
      echo "The run (run.json):"
      cat "$R/run.json"
      echo
      echo "The end of the job's output:"
      tail -n 80 "$BASE/logs/$JOB-$id.out" 2>/dev/null || echo "(no output file)"
      echo
      echo "The shared notes of all clusters:"
      cat "$R/notes.md"
    } > "$p"
    agent "$p" "agent-$JOB-$id"
    code=$?
    echo "$code" > "$BASE/handled/$id"
    if [ "$code" -eq 0 ]; then
      { git -C "$PROJECT" pull -q --rebase --autostash && git -C "$PROJECT" push -q; } </dev/null >/dev/null 2>&1 ||
        say "could not push the fix of $JOB from $PROJECT"
    fi
  fi
  code=$(cat "$BASE/handled/$id")
  lock || continue  # the fix stays handled: it goes again next time
  note_in
  if [ "$code" -ne 0 ]; then
    event failed "$JOB" "gave up: the agent stopped with exit $code"
    rm -f "$BASE/ids/$JOB"
  else
    event fixed "$JOB" "try $((tries + 1))"
    send resubmitted "$JOB" >/dev/null || say "could not send $JOB again: next time"
  fi
  commit "fix of $JOB on $CL" >/dev/null
  sync_push || say "could not push: next time"
  unlock
done

# 3. new notes from other clusters, for the jobs waiting here
lines=$(wc -l < "$R/notes.md" 2>/dev/null || echo 0)
seen=$(cat "$BASE/notes-seen" 2>/dev/null || echo 0)
if [ "$lines" -gt "$seen" ]; then
  new=$(tail -n "+$((seen + 1))" "$R/notes.md")
  if [ "$APPLY" = true ] && [ -n "$waiting" ] &&
     printf '%s\n' "$new" | grep '^## ' | grep -qv " on $CL\$"; then
    p="$BASE/prompt-notes.md"
    {
      echo "You are the watcher agent of HPC Hub's run $RUN, on the cluster $CL. The same jobs run on several"
      echo "clusters; each job runs once. Other clusters wrote these new notes about fixes:"
      echo
      printf '%s\n' "$new"
      echo
      echo "These jobs of the run wait in the queue here (job:Slurm id):$waiting"
      echo
      echo "If a fix applies to them, apply it here: pull the project in $PROJECT with git (git pull --ff-only),"
      echo "change a waiting job's Slurm settings with scontrol update JobId=<id> (for example MinMemoryNode=600G),"
      echo "or write sbatch options for a job on one line to $BASE/opts/<job>. Do not cancel or submit jobs."
      echo "Say in one line what you did."
    } > "$p"
    agent "$p" "agent-notes-$(now)"
    code=$?
    if lock; then
      event note - "applied new notes to waiting jobs: agent exit $code"
      commit "notes applied on $CL" >/dev/null
      sync_push || say "could not push: next time"
      unlock
    fi
  fi
  echo "$lines" > "$BASE/notes-seen"
fi

# 4. jobs that never went here: when nobody has them yet
if [ -n "$later" ] && lock; then
  pull || say "git pull failed: going by what this clone has"
  go=""
  for JOB in $later; do [ -n "$(owner "$JOB")" ] || go="$go $JOB"; done
  # shellcheck disable=SC2086 # one word a job
  [ -z "$go" ] || send submitted $go >/dev/null || say "the queue is full: the rest go next time"
  commit "watcher on $CL sent jobs" >/dev/null
  sync_push || say "could not push: next time"
  unlock
fi

# 5. all done: stop
all=1
while read -r JOB _ <&3; do
  [ -n "$JOB" ] || continue
  if ! settled "$JOB" || [ -f "$BASE/ids/$JOB" ]; then all=0; fi
done 3< "$ORDER"
if [ "$all" = 1 ] && lock; then
  touch "$BASE/stopped"
  event note - "watcher on $CL stopped: every job is done"
  commit "watcher on $CL stopped" >/dev/null
  sync_push || say "could not push: next time"
  unlock
  [ "$WATCHER" = scrontab ] && unschedule
  say "every job is done: the watcher stops"
fi
exit 0
