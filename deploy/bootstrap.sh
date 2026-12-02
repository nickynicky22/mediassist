#!/usr/bin/env bash
# =============================================================================
# Amorçage du serveur de production MediAssist (Ubuntu 24.04, x86 ou ARM).
# À exécuter une seule fois, en root ou via sudo, sur une machine neuve :
#   sudo bash bootstrap.sh https://github.com/nickynicky22/mediassist.git
# Idempotent : peut être relancé sans casser l'existant.
# =============================================================================
set -euo pipefail

REPO_URL="${1:?usage: bootstrap.sh <url-du-depot>}"
APP_DIR="/opt/mediassist"
DEPLOY_USER="${DEPLOY_USER:-mediassist}"

if [ "$(id -u)" -ne 0 ]; then
  echo "✗ Lancer avec sudo." >&2
  exit 1
fi

echo "→ Paquets système"
export DEBIAN_FRONTEND=noninteractive
apt-get update -qq
apt-get install -y -qq ca-certificates curl gnupg git iptables iptables-persistent unattended-upgrades fail2ban awscli

echo "→ Docker (dépôt officiel)"
if ! command -v docker >/dev/null 2>&1; then
  install -m 0755 -d /etc/apt/keyrings
  curl -fsSL https://download.docker.com/linux/ubuntu/gpg -o /etc/apt/keyrings/docker.asc
  chmod a+r /etc/apt/keyrings/docker.asc
  echo "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.asc] \
https://download.docker.com/linux/ubuntu $(. /etc/os-release && echo "$VERSION_CODENAME") stable" \
    > /etc/apt/sources.list.d/docker.list
  apt-get update -qq
  apt-get install -y -qq docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin
fi
systemctl enable --now docker

echo "→ Utilisateur de déploiement"
if ! id "$DEPLOY_USER" >/dev/null 2>&1; then
  adduser --disabled-password --gecos "" "$DEPLOY_USER"
  usermod -aG docker "$DEPLOY_USER"
fi
install -d -m 700 -o "$DEPLOY_USER" -g "$DEPLOY_USER" "/home/$DEPLOY_USER/.ssh"
touch "/home/$DEPLOY_USER/.ssh/authorized_keys"
chown "$DEPLOY_USER:$DEPLOY_USER" "/home/$DEPLOY_USER/.ssh/authorized_keys"
chmod 600 "/home/$DEPLOY_USER/.ssh/authorized_keys"

echo "→ Dépôt applicatif"
if [ ! -d "$APP_DIR/.git" ]; then
  git clone "$REPO_URL" "$APP_DIR"
fi
chown -R "$DEPLOY_USER:$DEPLOY_USER" "$APP_DIR"
install -d -m 750 -o "$DEPLOY_USER" -g "$DEPLOY_USER" "$APP_DIR/backups"

echo "→ Rotation des journaux Docker (global)"
cat > /etc/docker/daemon.json <<'JSON'
{
  "log-driver": "json-file",
  "log-opts": { "max-size": "10m", "max-file": "5" }
}
JSON
systemctl restart docker

echo "→ Pare-feu"
# Les images Ubuntu d'OCI embarquent des règles iptables qui terminent par un REJECT :
# une règle ajoutée en fin de chaîne n'est jamais atteinte, il faut l'insérer AVANT.
# ufw entre en conflit avec ces règles : on le laisse désactivé.
systemctl disable --now ufw 2>/dev/null || true
for port in 22 80 443; do
  iptables -C INPUT -p tcp --dport "$port" -j ACCEPT 2>/dev/null \
    || iptables -I INPUT 1 -p tcp --dport "$port" -j ACCEPT
done
ip6tables -C INPUT -p tcp --dport 443 -j ACCEPT 2>/dev/null \
  || ip6tables -I INPUT 1 -p tcp --dport 443 -j ACCEPT
netfilter-persistent save >/dev/null
if command -v fail2ban-client >/dev/null 2>&1; then systemctl enable --now fail2ban; fi

echo "→ Mises à jour automatiques de sécurité"
dpkg-reconfigure -f noninteractive unattended-upgrades

echo "→ Rotation mensuelle sans coupure : purge des images inutilisées"
cat > /etc/cron.weekly/docker-prune <<'CRON'
#!/bin/sh
docker image prune -af --filter "until=336h" >/dev/null 2>&1 || true
docker builder prune -af --filter "until=336h" >/dev/null 2>&1 || true
CRON
chmod 755 /etc/cron.weekly/docker-prune

echo
echo "✓ Serveur prêt."
echo "  1. Vérifier le fuseau : timedatectl set-timezone UTC"
echo "  2. Ajouter la clé publique de déploiement dans /home/$DEPLOY_USER/.ssh/authorized_keys"
echo "  3. Copier deploy/env.production.example vers $APP_DIR/.env et remplir les secrets"echo "  4. Installer la sauvegarde : cp deploy/systemd/* /etc/systemd/system/ && systemctl enable --now mediassist-backup.timer"
echo "  5. Premier déploiement : sudo -u $DEPLOY_USER $APP_DIR/deploy/deploy.sh main"
