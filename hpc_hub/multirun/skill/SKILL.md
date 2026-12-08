---
name: hpchub
description: Run the same Slurm jobs on several of the user's clusters at once with the hpchub command (HPC Hub). Use when the user wants to run experiments or jobs on more than one cluster, or asks how such a run is going.
---

# Run jobs on several clusters with hpchub

`hpchub` (in ~/.local/bin; call `~/.local/bin/hpchub` if it is not on PATH) talks to HPC Hub on the user's laptop,
which is signed in to their clusters. Every op prints JSON; exit code 1 means it failed, and stderr says why.
`hpchub help` lists the ops. Arguments are one JSON object: `hpchub plan '{"jobs": [...]}'` or `hpchub plan - < f.json`.

How a run works: every chosen cluster gets the same jobs, each in a different order, so the clusters start
different jobs first. The first cluster to start a job claims it in the run's private GitHub repository and the
other clusters cancel their copies. When two clusters start the same job within 120 seconds, the cluster the user
ranked higher keeps it. A watcher on each cluster (Claude or Codex, the user's pick per cluster) looks every few
minutes: it cancels copies claimed elsewhere, and when a job fails it reads the error, tries a fix (at most 2 times
per job), writes the fix to the run's shared notes, and submits the job again. Every watcher reads the notes.

## Steps (always in this order)

1. Ask the user which experiments or jobs to run. Read their job scripts, then list each job with its script,
   arguments, memory, cores and time limit, and let the user correct it.
2. Run `hpchub clusters`. Show the clusters with their biggest node and job limits.
3. ASK the user to rank the clusters (1 = best; the rank breaks ties) and which agent watches each one
   (claude or codex). Never pick the order yourself.
4. Run `hpchub plan` with the jobs and the ranked clusters. Show the plan: which clusters can run each job, the
   order on each cluster, and every check that failed. Fix what the user wants, and plan again.
5. Ask the user before `hpchub setup` (add `"data": "none"`, `"globus"` or `"laptop"` and `"copy_chats"` from their
   answers). HPC Hub also asks them in the app: wait for it.
6. Ask the user before `hpchub submit '{"run": "<id>"}'`. HPC Hub asks them again.
7. Report progress with `hpchub status '{"run": "<id>"}'`: jobs waiting, running, done and failed on each
   cluster, and when each watcher last looked. Explain failures and the fixes in `hpchub notes`.

`hpchub stop '{"run": "<id>"}'` cancels the waiting jobs and the watchers (HPC Hub asks first). `hpchub status`
with no run lists the runs in this project.

## Rules

- Each `setup`, `submit` and `stop` spends compute time or copies data: never run one the user has not agreed to.
- When HPC Hub answers that the user said no, stop and ask what to change.
- No answer for a while means HPC Hub may be closed or asking the user something: tell the user, do not retry in
  a loop.
- Results stay on the clusters; they never go into the run's repository.
