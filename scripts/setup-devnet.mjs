// Creates the dUSDC test mint (6 decimals) and mints 1000 dUSDC to the relayer (payout) wallet.
// Run from the repo root in Codespaces:  cd scripts && npm install && npm run setup
import { readFileSync } from "fs";
import { Connection, Keypair, LAMPORTS_PER_SOL } from "@solana/web3.js";
import { createMint, getOrCreateAssociatedTokenAccount, mintTo } from "@solana/spl-token";

const RPC = process.env.RPC_URL || "https://api.devnet.solana.com";
const load = (p) => Keypair.fromSecretKey(Uint8Array.from(JSON.parse(readFileSync(p, "utf8"))));
const admin = load("../keys/admin.json");
const relayer = load("../keys/relayer.json");
const conn = new Connection(RPC, "confirmed");

const bal = await conn.getBalance(admin.publicKey);
console.log("admin", admin.publicKey.toBase58(), (bal / LAMPORTS_PER_SOL).toFixed(2), "SOL");
if (bal < 0.05 * LAMPORTS_PER_SOL) throw new Error("Admin needs devnet SOL first (faucet.solana.com)");
const rbal = await conn.getBalance(relayer.publicKey);
console.log("relayer", relayer.publicKey.toBase58(), (rbal / LAMPORTS_PER_SOL).toFixed(2), "SOL");
if (rbal < 0.2 * LAMPORTS_PER_SOL) console.warn("WARNING: relayer needs ~1-2 devnet SOL to pay fees + worker account rent");

const mint = await createMint(conn, admin, admin.publicKey, null, 6);
const ata = await getOrCreateAssociatedTokenAccount(conn, admin, mint, relayer.publicKey);
await mintTo(conn, admin, mint, ata.address, admin, 1000n * 1_000_000n);

console.log("\nDone. Put these in Supabase Edge Function secrets and docs/DEPLOYMENTS.md:");
console.log("MINT=" + mint.toBase58());
console.log("RELAYER_PUBKEY=" + relayer.publicKey.toBase58());
console.log("RELAYER_TOKEN_ACCOUNT=" + ata.address.toBase58());
console.log("\nRELAYER_SECRET_KEY: copy the whole contents of keys/relayer.json (the [..] array) into the Supabase secret. Never commit it.");
