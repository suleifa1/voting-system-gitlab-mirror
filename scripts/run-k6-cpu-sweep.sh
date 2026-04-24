#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "$0")" && pwd)"
SCRIPT="$ROOT_DIR/k6-login-only.js"

if [ ! -f "$SCRIPT" ]; then
  echo "k6 script not found: $SCRIPT"
  exit 1
fi

VUS_LIST=(1 2 5 10 20 50 100)
DURATION=${1:-30s}
BASE_URL=${2:-http://dev.voting.local}
TEST_EMAIL=${TEST_EMAIL:-test@test.com}
TEST_PASSWORD=${TEST_PASSWORD:-loadtest123}

mkdir -p "$ROOT_DIR/k6-logs"

echo "Starting VU sweep: duration=$DURATION base_url=$BASE_URL"

for vus in "${VUS_LIST[@]}"; do
  out="$ROOT_DIR/k6-logs/login_vus_${vus}.log"
  echo "Running VUs=$vus -> $out"

  if command -v k6 >/dev/null 2>&1; then
    echo "DEBUG=1 BASE_URL=$BASE_URL TEST_EMAIL=$TEST_EMAIL TEST_PASSWORD=$TEST_PASSWORD VUS=$vus DURATION=$DURATION k6 run --vus $vus --duration $DURATION $SCRIPT" > "$out"
    DEBUG=1 BASE_URL="$BASE_URL" TEST_EMAIL="$TEST_EMAIL" TEST_PASSWORD="$TEST_PASSWORD" VUS="$vus" DURATION="$DURATION" k6 run --vus "$vus" --duration "$DURATION" "$SCRIPT" 2>&1 | tee -a "$out"
  else
    echo "k6 not found locally; using Docker fallback" >> "$out"
    HOST_IP=$(ping -c1 host.docker.internal | sed -nE 's/.*\(([^)]+)\).*/\1/p' || true)
    if [ -z "$HOST_IP" ]; then
      echo "Could not determine host IP; container may not reach dev.voting.local" >> "$out"
    fi
    docker run --rm -i --add-host dev.voting.local:${HOST_IP} -e DEBUG=1 -e BASE_URL="$BASE_URL" -e TEST_EMAIL="$TEST_EMAIL" -e TEST_PASSWORD="$TEST_PASSWORD" grafana/k6 run --vus "$vus" --duration "$DURATION" - < "$SCRIPT" 2>&1 | tee -a "$out"
  fi

  echo "Finished VUs=$vus"
  sleep 2
done

echo "Sweep complete. Logs in $ROOT_DIR/k6-logs"
