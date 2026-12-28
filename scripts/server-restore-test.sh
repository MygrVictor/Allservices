#!/usr/bin/env bash
# Test de restauration : prouve que vos sauvegardes sont utilisables.
# Restaure la dernière copie dans une base TEMPORAIRE (jetable) et compte les
# données. Ne touche jamais à la vraie base. À faire une fois par mois.
#
# Usage :  ./scripts/server-restore-test.sh [fichier]
#          (sans argument : la copie la plus récente de /var/backups/allservices)
set -euo pipefail

cd "$(dirname "$0")/.."

BACKUP_DIR="${BACKUP_DIR:-/var/backups/allservices}"
KEY_FILE="${BACKUP_KEY_FILE:-/root/.allservices-backup.key}"
FILE="${1:-}"
if [ -z "$FILE" ]; then
  FILE="$(ls -1t "$BACKUP_DIR"/allservices-*.sql.gz.enc 2>/dev/null | head -1 || true)"
fi
[ -n "$FILE" ] && [ -f "$FILE" ] || { echo "Aucune sauvegarde trouvée." >&2; exit 1; }
echo "Fichier testé : $FILE"

NAME="allservices-restore-test"
docker rm -f "$NAME" > /dev/null 2>&1 || true
docker run -d --rm --name "$NAME" -e POSTGRES_PASSWORD=test -e POSTGRES_DB=test postgres:17-alpine > /dev/null
trap 'docker stop "$NAME" > /dev/null 2>&1 || true' EXIT

for _ in $(seq 1 30); do
  docker exec "$NAME" pg_isready -U postgres -d test > /dev/null 2>&1 && break
  sleep 1
done

case "$FILE" in
  *.enc) openssl enc -d -aes-256-cbc -pbkdf2 -pass "file:$KEY_FILE" -in "$FILE" | gzip -dc ;;
  *.gz)  gzip -dc "$FILE" ;;
  *) echo "Format non reconnu." >&2; exit 1 ;;
esac | docker exec -i "$NAME" psql -U postgres -d test -v ON_ERROR_STOP=1 --single-transaction --quiet > /dev/null

echo "Restauration dans la base temporaire : OK. Contenu :"
docker exec "$NAME" psql -U postgres -d test -tA -c \
  "SELECT 'Commandes   : ' || count(*) FROM \"Booking\"
   UNION ALL SELECT 'Photos      : ' || count(*) FROM \"Image\"
   UNION ALL SELECT 'Réglages    : ' || count(*) FROM \"Setting\""
echo "Comparez ces chiffres avec ceux du back-office. Base temporaire supprimée."
