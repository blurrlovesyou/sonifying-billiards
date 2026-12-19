#!/usr/bin/env bash
set -euo pipefail

echo "Installing Rust..."
curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs | sh -s -- -y --profile minimal

source "$HOME/.cargo/env"

echo "Installing WebAssembly target..."
rustup target add wasm32-unknown-unknown

echo "Installing wasm-pack..."
cargo install wasm-pack --locked

echo "Building Rust WebAssembly library..."
cd sim-lib
wasm-pack build --target web

echo "Building React frontend..."
cd ../web-ui
npm ci
npm run build

echo "Build completed successfully."