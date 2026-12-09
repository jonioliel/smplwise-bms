#!/bin/bash
# gate_clean.sh - run BEFORE and AFTER every release gate (owner 2026-10-17). Conservative: only removes
#  * finished agent worktrees under ~/work that are clean (no tracked changes), whose HEAD is contained in a remote branch,
#    and that were not touched for 6 hours (so running agents are never hit)
#  * old gate logs / bundles / playwright caches in /tmp and ~/smplwise-results
# Never touches: gate-*, rel-build, integ-263/264 worktrees, ~/smplwisebms itself, anything modified in the last 6 h.
# RUNNER-DISK-2600: a worktree that is KEPT (tracked changes or unpushed commits) is never removed, but its node_modules,
#   frontend/node_modules and .tmp_* are trimmed by ~/watcher/disk_trim.py (only when no process uses it; logged to
#   ~/smplwise-results/disk_trim.log). Old /tmp/pytest-of-$USER dirs (2 h) go too. The RUNNER-CLEAN-2300 call of
#   ~/runner_tmp_clean.sh used to sit after `exit 0` and never ran; it now runs before the free-space measurement.
# Source of truth: scripts/gate/gate_clean.sh in the repo (install: docs/changes/RUNNER-DISK-2600.md).
cd /home/sw/smplwisebms || exit 1
TRIM=/home/sw/watcher/disk_trim.py
before=$(df -m / | awk 'NR==2{print $4}')
git fetch -q --all --prune 2>/dev/null
for W in /home/sw/work/*/; do
  W=${W%/}; d=$(basename "$W")
  case "$d" in gate-*|rel-build|integ-263|integ-264) continue;; esac
  [ -e "$W/.git" ] || continue
  if [ -n "$(find "$W" -maxdepth 1 -mmin -360 -print -quit 2>/dev/null)" ] || [ -n "$(find "$W/.git" -maxdepth 0 -mmin -360 2>/dev/null)" ]; then continue; fi
  tracked=$(git -C "$W" status --porcelain --untracked-files=no 2>/dev/null | wc -l)
  onremote=$(git -C "$W" branch -r --contains HEAD 2>/dev/null | wc -l)
  if [ "$tracked" != 0 ] || [ "$onremote" = 0 ]; then
    echo "KEEP $d tracked=$tracked remote=$onremote"
    [ -f "$TRIM" ] && python3 "$TRIM" worktree "$W" --apply 2>/dev/null | grep -E '^(trimmed|busy) ' | sed "s#^#  #"
    continue
  fi
  rm -rf "$W/node_modules" "$W/frontend/node_modules" 2>/dev/null
  git worktree remove --force "$W" && echo "removed $d"
done
git worktree prune
/home/sw/gate_clean_merged.sh || true
find /tmp -maxdepth 1 \( -name 'ui2*.tgz' -o -name 'ui25*.tgz' -o -name 'playwright-transform-cache-*' -o -name 'node-compile-cache' \) -mmin +360 -exec rm -rf {} + 2>/dev/null
find /home/sw/smplwise-results -maxdepth 1 -name '*.tgz' -mtime +2 -delete 2>/dev/null
cd /home/sw/smplwise-results && ls -dt gate_*.logs 2>/dev/null | tail -n +3 | while read d; do rm -rf "$d"; done; cd /home/sw/smplwisebms
find /home/sw/smplwise-results -maxdepth 1 -name '*.tmp' -mtime +1 -delete 2>/dev/null
# RUNNER-CLEAN-2300: gate tmp_b* and worktree .tmp_s1/.tmp_s2 leftovers (it skips itself while a gate runs)
[ -x /home/sw/runner_tmp_clean.sh ] && { /home/sw/runner_tmp_clean.sh || true; }
# RUNNER-DISK-2600: /tmp/pytest-of-$USER/pytest-N older than 2 h (pytest-current and dirs a live pytest may own stay)
[ -f "$TRIM" ] && { python3 "$TRIM" pytest --apply | tail -1 | sed 's/^/pytest-tmp: /'; }
after=$(df -m / | awk 'NR==2{print $4}')
echo "free_mb_before=$before free_mb_after=$after freed_mb=$((after-before))"
df -h / | tail -1
# guard: the gate must not start below 40 GB free
if [ "$after" -lt 40960 ]; then echo "DISK_LOW"; exit 2; fi
exit 0
