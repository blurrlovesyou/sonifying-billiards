#!/usr/bin/env bash
set -euo pipefail

echo "Building Rust WebAssembly library..."
cd sim-lib
wasm-pack build --target web

echo "Building React frontend..."
cd ../web-ui
npm ci
npm run build

echo "Build completed successfully."
