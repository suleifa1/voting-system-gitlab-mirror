#!/bin/bash
set -euo pipefail

HOST="${COCKROACH_HOST}"

echo "==> Waiting for CockroachDB node to be reachable at ${HOST}..."

while true; do
  output=$(/cockroach/cockroach init --insecure --host="${HOST}" 2>&1)
  exit_code=$?

  if [ ${exit_code} -eq 0 ]; then
    echo "==> Cluster initialized successfully!"
    exit 0
  elif echo "${output}" | grep -q "already been initialized"; then
    echo "==> Cluster was already initialized, skipping."
    exit 0
  else
    echo "==> Not ready yet: ${output}"
    sleep 5
  fi
done
