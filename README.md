# MicroEarn

An AI posts the job. You do it. You get paid in seconds.

An AI agent with its own budget posts real-world micro-jobs, people complete them with a photo, the photo is verified, and an on-chain escrow program on Solana pays them in USDC. The results build a live fuel-price map of Nigeria.

> Devnet only. Production use in Nigeria requires a licensed partner under CBN rules.

## Repo layout
| Folder | What goes here |
|---|---|
| `program/` | Anchor 1.2.2 `bounty_escrow` program + tests |
| `scripts/` | `setup.ts`: mint dUSDC, initialize config, fund treasury |
| `agent/` | Agent loop (Firecrawl + LLM), calls `post-task` |
| `backend/supabase/` | Migrations (schema already applied) + Edge Functions |
| `dashboard/` | Live map (Leaflet + Realtime) |
| `mobile/` | Expo Android worker app with Mobile Wallet Adapter |
| `landing/` | Landing page (section H) |
| `docs/` | `CONTRACT.md` is the single source of truth |

Read `docs/CONTRACT.md` before writing any code.

## Status
Work in progress for the Dev3pack Solana hackathon.
