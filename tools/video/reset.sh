#!/bin/bash
# Prépare un tournage : base remise à zéro (l'API recrée le schéma par les migrations et les données
# de démonstration), API lancée avec le journal SQL horodaté, serveur statique de l'appli et de la scène.
set -e
cd "$(dirname "$0")"
DB="${DATABASE_URL:-postgres://rayti:rayti@localhost:5433/rayti}"
mkdir -p sortie
pkill -f "node dist/main.js" 2>/dev/null || true
pkill -f "run-api.mjs" 2>/dev/null || true
sleep 1
psql "$DB" -q -c "DROP SCHEMA public CASCADE; CREATE SCHEMA public;"
nohup node run-api.mjs sortie/api.log > sortie/run-api.out 2>&1 &
for i in $(seq 1 60); do
  curl -s -o /dev/null -w "%{http_code}" http://localhost:3000/api/health 2>/dev/null | grep -q 200 && break
  sleep 1
done
if ! curl -s -o /dev/null http://localhost:8092/; then
  nohup node serve.mjs ../../frontend/dist/frontend/browser stage 8092 > sortie/serve.out 2>&1 &
  sleep 1
fi
echo "API : $(curl -s http://localhost:3000/api/health | head -c 60) · comptes : $(psql "$DB" -Atc 'select count(*) from compte')"
