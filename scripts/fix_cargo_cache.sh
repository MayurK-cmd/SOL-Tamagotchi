#!/bin/bash
# Remove all cached crates that require edition2024 (incompatible with cargo-build-sbf's Cargo 1.84)
REGISTRY="$HOME/.cargo/registry/src/index.crates.io-6f17d22bba15001f"
count=0
for dir in "$REGISTRY"/*/; do
  if [ -f "$dir/Cargo.toml" ] && grep -q 'edition2024' "$dir/Cargo.toml" 2>/dev/null; then
    name=$(basename "$dir")
    echo "removing $name"
    rm -rf "$dir"
    count=$((count + 1))
  fi
done
echo "Removed $count packages"
