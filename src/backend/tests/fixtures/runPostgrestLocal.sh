#!/usr/bin/env bash
set -euo pipefail
root="$(cd "$(dirname "$0")/../../../.." && pwd)"
fixture="$root/src/backend/tests/fixtures"
name="auratune-postgrest-test-$$"
cleanup() {
  docker rm -f "$name-api" "$name-db" >/dev/null 2>&1 || true
  docker network rm "$name" >/dev/null 2>&1 || true
}
trap cleanup EXIT
docker network create "$name" >/dev/null
docker run --name "$name-db" --network "$name" -e POSTGRES_PASSWORD=disposable-fixture-only -d postgres:17-alpine >/dev/null
for attempt in {1..60}; do
  if docker exec "$name-db" pg_isready -h 127.0.0.1 -U postgres >/dev/null 2>&1; then break; fi
  sleep 0.5
done
docker exec -i "$name-db" psql -U postgres -v ON_ERROR_STOP=1 < "$fixture/group090-postgrest-p2.sql" >/dev/null
docker exec "$name-db" psql -U postgres -v ON_ERROR_STOP=1 -c 'CREATE ROLE service_role;' >/dev/null
docker exec -i "$name-db" psql -U postgres -v ON_ERROR_STOP=1 < "$root/src/database/migrations/019_playable_catalog.sql" >/dev/null
# This disposable anonymous role stands in for the backend service role.
docker exec "$name-db" psql -U postgres -c 'GRANT SELECT ON playable_catalog_songs TO anon;' >/dev/null
docker run --name "$name-api" --network "$name" -p 127.0.0.1::3000/tcp \
  -e "PGRST_DB_URI=postgres://authenticator:disposable-fixture-only@$name-db:5432/postgres" \
  -e PGRST_DB_ANON_ROLE=anon -e PGRST_DB_SCHEMAS=public -d postgrest/postgrest:latest >/dev/null
port="$(docker port "$name-api" 3000/tcp | awk -F: '{print $NF}')"
export GROUP090_POSTGREST_URL="http://127.0.0.1:$port"
for attempt in {1..60}; do
  if curl -fsS "$GROUP090_POSTGREST_URL/" >/dev/null 2>&1; then break; fi
  sleep 0.5
done
cd "$root"
node --test src/backend/tests/fixtures/group090-postgrest-p2.mjs
cd "$root/src/ai-service"
GEMINI_API_KEY='' PYTHON_DOTENV_DISABLED=1 HF_HUB_OFFLINE=1 "$root/.venv/bin/python" -m pytest -ra tests/test_lyrics_postgrest.py
