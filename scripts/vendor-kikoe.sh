#!/usr/bin/env bash

# Packs the Kikoe SDK from a local checkout into vendor/kikoe, until it's on npm:
#   bash scripts/vendor-kikoe.sh ../kikoe

set -euo pipefail

PACKAGES=(core react)

if [ $# -ne 1 ]; then
  echo "Usage: bash scripts/vendor-kikoe.sh <path to a Kikoe checkout>" >&2
  exit 1
fi

root="$(cd "$(dirname "$0")/.." && pwd)"
kikoe="$(cd "$1" && pwd)"
target="$root/vendor/kikoe"
work="$(mktemp -d)"

trap 'rm -rf "$work"' EXIT

if [ -n "$(git -C "$kikoe" status --porcelain -- packages)" ]; then
  echo "Commit the changes in Kikoe's packages first, because the files are named after the commit." >&2
  exit 1
fi

commit="$(git -C "$kikoe" rev-parse --short=7 HEAD)"

(cd "$kikoe" && pnpm --filter @kikoe/core --filter @kikoe/react build)

mkdir -p "$target"
rm -f "$target"/*.tgz

for name in "${PACKAGES[@]}"; do
  mkdir "$work/$name"
  (cd "$kikoe/packages/$name" && pnpm pack --pack-destination "$work/$name")
  tar -xzf "$work/$name"/*.tgz -C "$work/$name"

  find "$work/$name/package" -name "*.map" -delete
  find "$work/$name/package/dist" -type f -exec sed -i "/^\/\/# sourceMappingURL=/d" {} +

  tar --sort=name --mtime=@0 --owner=0 --group=0 --numeric-owner \
    -C "$work/$name" -cf - package | gzip -n > "$target/kikoe-$name-$commit.tgz"
done

sed -i -E "s/kikoe-(core|react)-[0-9a-f]+\.tgz/kikoe-\1-$commit.tgz/" \
  "$root/package.json" "$root/pnpm-workspace.yaml"

(cd "$root" && pnpm install)
