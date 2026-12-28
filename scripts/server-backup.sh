#!/usr/bin/env bash
# Sauvegarde automatique de la base du SERVEUR Hetzner.
# À lancer sur le serveur, depuis le dossier du projet (cron : voir docs/HETZNER.md).
#
# Étapes : copie de la base -> compression -> chiffrement -> vérification
#          -> copie hors du serveur (Storage Box) -> nettoyage des vieilles copies locales.
#
# Réglages (variables d'environnement, tous facultatifs sauf la clé) :
#   BACKUP_DIR         dossier local            (défaut /var/backups/allservices)
#   BACKUP_KEY_FILE    clé de chiffrement       (défaut /root/.allservices-backup.key)
#   BACKUP_REMOTE      copie distante, ex. u123456@u123456.your-storagebox.de:allservices/
#   BACKUP_REMOTE_PORT port SSH distant         (défaut 23, Hetzner Storage Box)
#   BACKUP_SSH_KEY     clé SSH pour la copie    (défaut /root/.ssh/storagebox_ed25519)
#   BACKUP_PING_URL    adresse à appeler quand tout s'est bien passé (healthchecks.io)
#   KEEP_DAYS          durée de garde des copies locales (défaut 30)
set -euo pipefail

cd "$(dirname "$0")/.."

BACKUP_DIR="${BACKUP_DIR:-/var/backups/allservices}"
KEY_FILE="${BACKUP_KEY_FILE:-/root/.allservices-backup.key}"
REMOTE="${BACKUP_REMOTE:-}"
REMOTE_PORT="${BACKUP_REMOTE_PORT:-23}"
SSH_KEY="${BACKUP_SSH_KEY:-/root/.ssh/storagebox_ed25519}"
PING_URL="${BACKUP_PING_URL:-}"
KEEP_DAYS="${KEEP_DAYS:-30}"

fail() { echo "ERREUR : $*" >&2; exit 1; }

envval() { grep -E "^$1=" .env | head -1 | cut -d= -f2- | sed -e 's/^"//' -e 's/"$//'; }
PG_USER="$(envval POSTGRES_USER)"
PG_DB="$(envval POSTGRES_DB)"
[ -n "$PG_USER" ] && [ -n "$PG_DB" ] || fail "POSTGRES_USER / POSTGRES_DB introuvables dans .env"
[ -s "$KEY_FILE" ] || fail "clé de chiffrement absente ou vide : $KEY_FILE"

umask 077
mkdir -p "$BACKUP_DIR"
chmod 700 "$BACKUP_DIR"

STAMP="$(date +%Y-%m-%d_%Hh%M)"
OUT="$BACKUP_DIR/allservices-$STAMP.sql.gz.enc"
TMP="$OUT.partial"
trap 'rm -f "$TMP"' EXIT

echo "[$(date '+%F %T')] Sauvegarde en cours…"
docker compose exec -T db pg_dump -U "$PG_USER" -d "$PG_DB" \
    --no-owner --no-privileges --clean --if-exists \
  | gzip \
  | openssl enc -aes-256-cbc -pbkdf2 -salt -pass "file:$KEY_FILE" -out "$TMP"

# Vérification : le fichier doit se déchiffrer, se décompresser et contenir nos tables.
openssl enc -d -aes-256-cbc -pbkdf2 -pass "file:$KEY_FILE" -in "$TMP" | gzip -t \
  || fail "la copie est illisible (déchiffrement ou compression)"
TABLES="$(openssl enc -d -aes-256-cbc -pbkdf2 -pass "file:$KEY_FILE" -in "$TMP" | gzip -dc | grep -c '^CREATE TABLE' || true)"
[ "$TABLES" -ge 5 ] || fail "copie suspecte : seulement $TABLES tables trouvées"

mv "$TMP" "$OUT"
SIZE="$(du -h "$OUT" | cut -f1)"
echo "OK : $OUT ($SIZE, $TABLES tables)"

# Copie hors du serveur : indispensable (si le serveur disparaît, la copie locale aussi).
if [ -n "$REMOTE" ]; then
  [ -r "$SSH_KEY" ] || fail "clé SSH de la Storage Box introuvable : $SSH_KEY"
  rsync -a -e "ssh -p $REMOTE_PORT -i $SSH_KEY -o StrictHostKeyChecking=yes" "$OUT" "$REMOTE" \
    || fail "la copie vers la Storage Box a échoué"
  echo "Copie distante OK : $REMOTE"
else
  echo "ATTENTION : BACKUP_REMOTE non défini, la copie reste uniquement sur ce serveur." >&2
fi

# Nettoyage : on ne supprime les vieilles copies locales que si l'envoi a réussi
# (on arrive ici seulement en cas de succès) et en gardant toujours au moins 7 copies.
COUNT="$(find "$BACKUP_DIR" -maxdepth 1 -name 'allservices-*.sql.gz.enc' | wc -l | tr -d ' ')"
if [ "$COUNT" -gt 7 ]; then
  find "$BACKUP_DIR" -maxdepth 1 -name 'allservices-*.sql.gz.enc' -mtime +"$KEEP_DAYS" -delete
fi

if [ -n "$PING_URL" ]; then
  curl -fsS -m 10 --retry 3 "$PING_URL" > /dev/null || echo "Ping de supervision non envoyé." >&2
fi
