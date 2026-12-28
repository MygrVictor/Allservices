#!/usr/bin/env bash
# Restaure une sauvegarde dans la base du SERVEUR Hetzner.
#
# Usage :  ./scripts/server-restore.sh <fichier>
#   <fichier> = copie du serveur (.sql.gz.enc, chiffrée)
#            ou copie faite depuis Supabase avec scripts/backup-db.sh (.sql.gz)
#
# ATTENTION : le contenu actuel de la base du serveur est REMPLACÉ.
# Garde-fous : confirmation à taper, copie de sécurité automatique de l'état
# actuel avant de remplacer, et restauration « tout ou rien » (une erreur
# annule tout, la base reste comme avant).
set -euo pipefail

cd "$(dirname "$0")/.."

FILE="${1:-}"
[ -n "$FILE" ] && [ -f "$FILE" ] || { echo "Usage : $0 <fichier .sql.gz ou .sql.gz.enc>" >&2; exit 1; }

BACKUP_DIR="${BACKUP_DIR:-/var/backups/allservices}"
KEY_FILE="${BACKUP_KEY_FILE:-/root/.allservices-backup.key}"

envval() { grep -E "^$1=" .env | head -1 | cut -d= -f2- | sed -e 's/^"//' -e 's/"$//'; }
PG_USER="$(envval POSTGRES_USER)"
PG_DB="$(envval POSTGRES_DB)"
[ -n "$PG_USER" ] && [ -n "$PG_DB" ] || { echo "POSTGRES_USER / POSTGRES_DB introuvables dans .env" >&2; exit 1; }

# Lecture du fichier : déchiffrer si besoin, puis décompresser.
read_sql() {
  case "$FILE" in
    *.enc)
      [ -s "$KEY_FILE" ] || { echo "Clé de chiffrement absente : $KEY_FILE" >&2; exit 1; }
      openssl enc -d -aes-256-cbc -pbkdf2 -pass "file:$KEY_FILE" -in "$FILE" | gzip -dc ;;
    *.gz) gzip -dc "$FILE" ;;
    *) echo "Format non reconnu (attendu : .sql.gz ou .sql.gz.enc)" >&2; exit 1 ;;
  esac
}

# On vérifie le fichier AVANT de toucher à la base.
TABLES="$(read_sql | grep -c '^CREATE TABLE' || true)"
[ "$TABLES" -ge 5 ] || { echo "Fichier suspect : $TABLES tables trouvées. Abandon." >&2; exit 1; }
echo "Fichier lisible : $TABLES tables."

read -r -p "Ceci REMPLACE le contenu de la base « $PG_DB » de ce serveur. Tapez RESTAURER pour continuer : " ANSWER
[ "$ANSWER" = "RESTAURER" ] || { echo "Annulé."; exit 1; }

# Copie de sécurité de l'état actuel (si la base contient déjà des tables).
EXISTING="$(docker compose exec -T db psql -U "$PG_USER" -d "$PG_DB" -tAc \
  "SELECT count(*) FROM information_schema.tables WHERE table_schema='public'" | tr -d '[:space:]')"
if [ "${EXISTING:-0}" -gt 0 ]; then
  umask 077
  mkdir -p "$BACKUP_DIR"
  SAFE="$BACKUP_DIR/avant-restauration-$(date +%Y-%m-%d_%Hh%M%S).sql.gz"
  docker compose exec -T db pg_dump -U "$PG_USER" -d "$PG_DB" --no-owner --no-privileges --clean --if-exists \
    | gzip > "$SAFE"
  gzip -t "$SAFE"
  echo "Copie de sécurité de l'état actuel : $SAFE"
fi

echo "Restauration en cours…"
read_sql | docker compose exec -T db psql -U "$PG_USER" -d "$PG_DB" \
  -v ON_ERROR_STOP=1 --single-transaction --quiet > /dev/null
echo "Restauration terminée."

docker compose exec -T db psql -U "$PG_USER" -d "$PG_DB" -tAc \
  "SELECT 'Commandes : ' || count(*) FROM \"Booking\"" || true
