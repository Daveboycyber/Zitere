#!/bin/sh
# Prepares /fiber (the Fly volume) and starts fnn through the official entrypoint.
set -eu

mkdir -p /fiber/ckb

# Always use the config from this repo, so config changes ship with a deploy.
cp /usr/local/share/zitere/config.yml /fiber/config.yml

# Optional per-app node name (the merchant demo node shares this image).
if [ -n "${FIBER_NODE_NAME:-}" ]; then
  sed -i "s/^  announced_node_name: .*/  announced_node_name: \"${FIBER_NODE_NAME}\"/" /fiber/config.yml
fi

# First boot only: write the node's CKB key from the Fly secret.
# fnn encrypts this file with FIBER_SECRET_KEY_PASSWORD on start, so later boots ignore the secret.
if [ ! -s /fiber/ckb/key ]; then
  if [ -z "${FIBER_CKB_PRIVATE_KEY:-}" ]; then
    echo "No /fiber/ckb/key and FIBER_CKB_PRIVATE_KEY is not set" >&2
    exit 1
  fi
  printf '%s\n' "$FIBER_CKB_PRIVATE_KEY" > /fiber/ckb/key
  chmod 600 /fiber/ckb/key
fi

# The RPC listens publicly, so fnn refuses to start without the Biscuit public key.
if [ -z "${RPC_BISCUIT_PUBLIC_KEY:-}" ]; then
  echo "RPC_BISCUIT_PUBLIC_KEY is not set" >&2
  exit 1
fi

exec /usr/local/bin/docker-entrypoint.sh fnn -c /fiber/config.yml -d /fiber
