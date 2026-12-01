#!/usr/bin/env bash
# Sauvegarde complète de la base de données (commandes, catalogue, horaires, photos).
#
# Usage :   ./scripts/backup-db.sh
#   → demande l'URL de connexion Supabase (saisie masquée, jamais enregistrée).
#   Variables facultatives : BACKUP_DATABASE_URL (évite la question), BACKUP_DIR.
#
# URL à utiliser : Supabase → Project Settings → Database → Connection string,
# onglet « Direct connection » ou « Session pooler » (port 5432).
# Pas le « Transaction pooler » (port 6543) : pg_dump ne fonctionne pas avec.
set -euo pipefail

BACKUP_DIR="${BACKUP_DIR:-$HOME/Backups/allservices}"
STAMP="$(date +%Y-%m-%d_%Hh%M)"
OUT="$BACKUP_DIR/allservices-$STAMP.sql.gz"

# pg_dump doit être au moins de la même version que le serveur (Supabase : 15+).
PG_DUMP="$(command -v pg_dump || true)"
for candidate in /opt/homebrew/opt/libpq/bin/pg_dump /usr/local/opt/libpq/bin/pg_dump; do
  [ -x "$candidate" ] && PG_DUMP="$candidate" && break
done
if [ -z "$PG_DUMP" ]; then
  echo "pg_dump introuvable. Installez-le : brew install libpq" >&2
  exit 1
fi

URL="${BACKUP_DATABASE_URL:-}"
if [ -z "$URL" ]; then
  read -r -s -p "URL de connexion de la base (postgresql://…) : " URL
  echo
fi
case "$URL" in
  *:6543/*) echo "Cette URL est le « Transaction pooler » (port 6543) : utilisez la connexion directe ou le Session pooler (port 5432)." >&2; exit 1 ;;
esac

mkdir -p "$BACKUP_DIR"
umask 077
echo "Sauvegarde en cours…"
# Schéma public uniquement (nos tables). --clean/--if-exists : restauration simple.
"$PG_DUMP" "$URL" --schema=public --no-owner --no-privileges --clean --if-exists \
  | gzip > "$OUT"

gzip -t "$OUT"
if [ "$(wc -c < "$OUT")" -lt 2000 ]; then
  echo "Fichier suspect (trop petit) : $OUT — sauvegarde probablement incomplète." >&2
  exit 1
fi
echo "OK : $OUT ($(du -h "$OUT" | cut -f1))"
echo "Tables sauvegardées : $(gzip -dc "$OUT" | grep -c '^CREATE TABLE')"

# Garde les 24 dernières sauvegardes.
ls -1t "$BACKUP_DIR"/allservices-*.sql.gz 2>/dev/null | tail -n +25 | xargs -r rm -f
