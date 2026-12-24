#!/usr/bin/env bash
set -euo pipefail

echo "=== Installing Meridian dependencies (root, server, client) ==="
npm run install:all

echo "=== Seeding MongoDB database ==="
npm run seed

echo "=== Starting Meridian API (:5050) & Web (:5173) ==="
npm run dev
