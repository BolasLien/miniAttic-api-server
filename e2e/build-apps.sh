#!/usr/bin/env bash
# 把舊前台、舊後台打包成「接本機後端 http://localhost:8787」的版本，放到 .e2e-dist/
# FRONT_APP_DIR、BACK_APP_DIR 可覆寫（預設是同一層的兩個 repo）
set -euo pipefail
cd "$(dirname "$0")/.."
ROOT="$(pwd)"
FRONT_APP_DIR="${FRONT_APP_DIR:-$ROOT/../miniAttic-front-app}"
BACK_APP_DIR="${BACK_APP_DIR:-$ROOT/../miniAttic-back-app}"
mkdir -p .e2e-dist

(cd "$FRONT_APP_DIR" && VUE_APP_API=http://localhost:8787 npm run build -- --dest "$ROOT/.e2e-dist/front")

(cd "$BACK_APP_DIR" && MINIATTIC_API=http://localhost:8787 NODE_OPTIONS=--openssl-legacy-provider npx quasar build)
mkdir -p .e2e-dist/back
cp -R "$BACK_APP_DIR/dist/spa/." .e2e-dist/back/
