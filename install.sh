#!/usr/bin/env bash
# Telepiti a mission-control dashboard plugint ~/.hermes/plugins/ alá.
# Hasznalat: ./install.sh   (forras: a repo plugin/ alkonyvtara)
set -euo pipefail
SRC="$(cd "$(dirname "$0")" && pwd)/plugin"
DST="${HERMES_HOME:-$HOME/.hermes}/plugins/mission-control"
mkdir -p "$DST"
rsync -a --delete "$SRC/dashboard/" "$DST/dashboard/"
echo "telepitve ide: $DST/dashboard"
echo "UI ujrafedezes (restart nelkul): curl -s http://127.0.0.1:9119/api/dashboard/plugins/rescan"
echo "backend route-okhoz: sudo systemctl restart hermes-dashboard"
