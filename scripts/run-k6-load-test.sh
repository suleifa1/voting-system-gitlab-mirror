#!/usr/bin/env bash
# Простой runner для k6 теста
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "$0")" && pwd)"
K6_SCRIPT="$ROOT_DIR/k6-auth-test.js"

VUS=${1:-10}
DURATION=${2:-30s}
BASE_URL=${3:-http://dev.voting.local}
TEST_EMAIL=${TEST_EMAIL:-test@test.com}
TEST_PASSWORD=${TEST_PASSWORD:-loadtest123}

echo "Running k6 load test"
echo "  script: $K6_SCRIPT"
echo "  vus: $VUS"
echo "  duration: $DURATION"
echo "  base_url: $BASE_URL"

if ! command -v k6 >/dev/null 2>&1; then
  echo "k6 not found. Install it (https://k6.io/docs/getting-started/installation/) or use Docker:"
  echo "  docker run --rm -i grafana/k6 run - < $K6_SCRIPT"
  exit 1
fi

BASE_URL="$BASE_URL" TEST_EMAIL="$TEST_EMAIL" TEST_PASSWORD="$TEST_PASSWORD" VUS="$VUS" DURATION="$DURATION" \
  k6 run --vus "$VUS" --duration "$DURATION" "$K6_SCRIPT"
