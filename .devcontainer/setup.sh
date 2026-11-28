#!/usr/bin/env bash
set -e
sudo apt-get update && sudo apt-get install -y pkg-config build-essential libudev-dev libssl-dev
sh -c "$(curl -sSfL https://release.anza.xyz/stable/install)"
echo 'export PATH="$HOME/.local/share/solana/install/active_release/bin:$PATH"' >> ~/.bashrc
export PATH="$HOME/.local/share/solana/install/active_release/bin:$PATH"
cargo install --git https://github.com/solana-foundation/anchor avm --locked --force
avm install 1.2.2 && avm use 1.2.2
npm install -g yarn
solana config set --url devnet
echo "Solana: $(solana --version)  Anchor: $(anchor --version)"
