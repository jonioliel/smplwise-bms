#!/usr/bin/env bash
# WISKEY-HA-ACCEPT-2600 - OWNER APPROVAL REQUIRED. Never run by an agent. Needs sudo once.
#
# Creates the dedicated, unprivileged system user that `run_vendor_acceptance.py --isolation system-user` runs vendor code
# as. It is the stronger isolation: a different uid (no access to sw's home, ssh keys, docker socket, user D-Bus), not in
# the sudo/docker/adm/lxd groups, plus systemd's own sandbox (ProtectHome=tmpfs, ProtectSystem=strict, NoNewPrivileges,
# PrivateTmp, PrivateDevices, IPAddressDeny=any + IPAddressAllow=localhost in the test phase).
#
#   sudo bash scripts/wiskey_accept/setup_system_user.sh [USER] [ROOT]      # defaults: wiskeyrun /srv/wiskey-accept
#
# What it changes on the host (all listed in docs/changes/WISKEY-HA-ACCEPT-2600.md, "Owner approval items"):
#   1. system user + group USER, home ROOT, shell /usr/sbin/nologin, no password, no supplementary groups;
#   2. ROOT owned by USER (mode 750), group-readable by sw so the harness can collect results;
#   3. /etc/sudoers.d/wiskey-accept: sw may run ONLY `systemd-run --uid=USER ...`, `systemctl show/stop/reset-failed wkha-*`
#      and `chown -R` below ROOT without a password. USER itself gets no sudo at all.
# Undo: userdel -r USER; rm /etc/sudoers.d/wiskey-accept; rm -rf ROOT.
set -Eeuo pipefail
U=${1:-wiskeyrun}
ROOT=${2:-/srv/wiskey-accept}
RUNNER=${SUDO_USER:-sw}
[[ $EUID -eq 0 ]] || { echo "run with sudo (owner approval first)" >&2; exit 1; }
[[ $U =~ ^[a-z][a-z0-9-]{2,30}$ ]] || { echo "bad user name" >&2; exit 64; }

if ! id -u "$U" >/dev/null 2>&1; then
  useradd --system --user-group --home-dir "$ROOT" --create-home --shell /usr/sbin/nologin "$U"
fi
passwd -l "$U" >/dev/null
gpasswd -a "$RUNNER" "$U" >/dev/null                     # sw reads results (group), never the other way round
install -d -o "$U" -g "$U" -m 0750 "$ROOT" "$ROOT/runs"
for g in sudo docker adm lxd; do gpasswd -d "$U" "$g" >/dev/null 2>&1 || true; done

cat > /etc/sudoers.d/wiskey-accept.tmp <<EOF
# WISKEY-HA-ACCEPT-2600: the acceptance harness (user $RUNNER) starts vendor code as $U, nothing else.
$RUNNER ALL=(root) NOPASSWD: /usr/bin/systemd-run --uid=$U --gid=$U *
$RUNNER ALL=(root) NOPASSWD: /usr/bin/systemctl show wkha-*, /usr/bin/systemctl stop wkha-*, /usr/bin/systemctl reset-failed wkha-*
$RUNNER ALL=(root) NOPASSWD: /usr/bin/chown -R $U\:$U $ROOT/runs/*, /usr/bin/chown -R [0-9]*\:[0-9]* $ROOT/runs/*
EOF
visudo -cf /etc/sudoers.d/wiskey-accept.tmp
install -m 0440 /etc/sudoers.d/wiskey-accept.tmp /etc/sudoers.d/wiskey-accept
rm -f /etc/sudoers.d/wiskey-accept.tmp
id "$U"
echo "done: run the harness with --isolation system-user --system-user $U --work-root $ROOT/runs"
