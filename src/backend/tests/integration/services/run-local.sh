#!/usr/bin/env bash
set -euo pipefail

fixtures="$(cd "$(dirname "$0")" && pwd)"
migrations="$(cd "$fixtures/../../../../database/migrations" && pwd)"
workspace="$(mktemp -d)"
stack="$workspace/supabase"
mkdir -p "$stack/migrations"

# A unique project ID keeps stop and cleanup scoped to this run.
project_id="auratune-ci-$(basename "$workspace" | tr -cd '[:alnum:]' | tr '[:upper:]' '[:lower:]')"
sed "s|^project_id = .*|project_id = \"$project_id\"|" "$fixtures/supabase/config.toml" > "$stack/config.toml"

cleanup() {
  supabase stop --workdir "$workspace" --no-backup
}
trap cleanup EXIT
cp "$fixtures/supabase/seed.sql" "$stack/"
cp "$fixtures/firebase.json" "$workspace/"

# Migration 008 supersedes the legacy text-ID playlist migration (003).
# Migration 007 creates the history table required by index migration 002.
sources=(
  "$migrations/001_auth_tables.sql"
  "$fixtures/supabase/baseline.sql"
  "$migrations/003_artist_visibility.sql"
  "$migrations/004_artist_profile_read_policy.sql"
  "$migrations/005_artist_follows.sql"
  "$migrations/006_artist_studio_reads.sql"
  "$migrations/007_listening_history.sql"
  "$migrations/002_listening_history_index.sql"
  "$migrations/008_playlist_schema_alignment.sql"
  "$migrations/009_playlist_collaboration_preserve_visibility.sql"
  "$migrations/009_song_comments.sql"
  "$migrations/010_listening_history_retention_pagination.sql"
  "$migrations/011_saved_albums.sql"
)
for index in "${!sources[@]}"; do
  source_file="${sources[$index]}"
  printf -v version '%04d' "$((index + 1))"
  cp "$source_file" "$stack/migrations/${version}_$(basename "$source_file")"
done

# Keep Supabase Auth up so `supabase status` exports the local Data API keys.
supabase start --workdir "$workspace" \
  --exclude realtime,storage-api,imgproxy,mailpit,postgres-meta,studio,edge-runtime,logflare,vector,supavisor \
  > "$workspace/start.log" || { cat "$workspace/start.log"; exit 1; }
export AURATUNE_LOCAL_SUPABASE_STATUS="$workspace/status.json"
supabase status --workdir "$workspace" -o json > "$AURATUNE_LOCAL_SUPABASE_STATUS"

export AURATUNE_LOCAL_TEST="$fixtures/local.integration.mjs"
cd "$workspace"
npm exec --yes --package=firebase-tools@15.37.0 -- firebase emulators:exec --only auth --project demo-auratune-ci \
  'node --test "$AURATUNE_LOCAL_TEST"'
