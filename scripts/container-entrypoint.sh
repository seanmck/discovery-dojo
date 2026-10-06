#!/bin/sh
set -eu

secrets_path="${SECRETS_STORE_PATH:-/mnt/secrets-store}"

load_secret() {
  variable_name="$1"
  file_name="$2"
  file_path="${secrets_path}/${file_name}"

  eval "current_value=\${${variable_name}:-}"
  if [ -z "$current_value" ] && [ -f "$file_path" ]; then
    value="$(cat "$file_path")"
    export "${variable_name}=${value}"
  fi
}

load_secret DATABASE_URL database-url
load_secret AUTH_SECRET auth-secret
load_secret ANTHROPIC_API_KEY anthropic-api-key
load_secret OPENAI_API_KEY openai-api-key
load_secret ELEVENLABS_API_KEY elevenlabs-api-key
load_secret DEEPGRAM_API_KEY deepgram-api-key
load_secret LIVEAVATAR_API_KEY liveavatar-api-key

if [ -z "${DATABASE_URL:-}" ]; then
  echo "DATABASE_URL is required" >&2
  exit 1
fi

if [ "${1:-}" = "node" ] && [ "${2:-}" = "server.js" ] && [ -z "${AUTH_SECRET:-}" ]; then
  echo "AUTH_SECRET is required to start the application" >&2
  exit 1
fi

exec "$@"
