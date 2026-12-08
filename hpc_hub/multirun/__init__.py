"""Run the same jobs on several clusters: each cluster starts them in its own order, the first copy of a job to
start keeps it and the others are cancelled. Coordination goes through the project's private GitHub repo, so it
works with the laptop off. plan.py (who runs what first), run_files.py (the files in the repo and on each
cluster, bin/*.sh) and ops.py (setup, submit, status, stop over SSH)."""
