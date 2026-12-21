#!/bin/bash
# CareerFlow v2 on an Oracle Always Free server (Ubuntu 24.04, VM.Standard.A1.Flex, 2 OCPU / 12 GB).
# Fill in the three lines below, then paste this whole file into Oracle "Create instance" →
# Advanced options → Management → "Paste cloud-init script". It runs once, as root, on first boot:
# installs Docker, downloads the v2 branch, starts the app, and checks GitHub every 5 minutes
# for updates to that branch. What you type here stays on the server; it is never put in the repo.
set -euxo pipefail
OWNER_EMAIL="you@example.com"          # your sign-in email (admin)
SIGNUP_EMAILS="you@example.com"        # everyone allowed to make an account, comma-separated
OPENAI_API_KEY=""                      # optional now; tailored CVs and job scoring need it
REPO="https://github.com/MohamedShereef/Career-flow-ai.git"
BRANCH="v2"
APP=/opt/careerflow

export DEBIAN_FRONTEND=noninteractive
apt-get update -y && apt-get install -y git curl openssl python3
install_docker() {
  if command -v docker >/dev/null && docker compose version >/dev/null 2>&1; then return 0; fi
  if curl -fsSL https://get.docker.com | sh && docker compose version >/dev/null 2>&1; then return 0; fi
  apt-get install -y docker.io docker-compose-v2 docker-buildx || apt-get install -y docker.io docker-compose-v2
}
install_docker
systemctl enable --now docker
[ -d "$APP/.git" ] || git clone --depth 1 -b "$BRANCH" "$REPO" "$APP"

umask 077
cat > /etc/careerflow.env <<ENV
OWNER_EMAIL=$OWNER_EMAIL
SIGNUP_EMAILS=$SIGNUP_EMAILS
OPENAI_API_KEY=$OPENAI_API_KEY
BRANCH=$BRANCH
ENV
umask 022

# First run; bootstrap.sh then installs the updater that tracks $BRANCH.
cat > /usr/local/bin/careerflow-update <<'SH'
#!/bin/bash
set -euo pipefail
exec 9>/var/lock/careerflow-update.lock
flock -n 9 || exit 0
set -a; . /etc/careerflow.env; set +a
cd /opt/careerflow
git fetch --depth 1 origin "$BRANCH"
git reset --hard FETCH_HEAD
USER=root bash deploy/bootstrap.sh
SH
chmod +x /usr/local/bin/careerflow-update

cat > /etc/systemd/system/careerflow-update.service <<'UNIT'
[Unit]
Description=CareerFlow update and deploy
After=network-online.target docker.service
Wants=network-online.target
[Service]
Type=oneshot
ExecStart=/usr/local/bin/careerflow-update
UNIT
cat > /etc/systemd/system/careerflow-update.timer <<'UNIT'
[Unit]
Description=Check for CareerFlow updates every 5 minutes
[Timer]
OnBootSec=1min
OnUnitActiveSec=5min
[Install]
WantedBy=timers.target
UNIT
systemctl daemon-reload
/usr/local/bin/careerflow-update --force
systemctl enable --now careerflow-update.timer
