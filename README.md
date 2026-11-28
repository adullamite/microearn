# MicroEarn

An AI posts the job. You do it. You get paid in seconds.

An AI agent with its own budget posts real-world micro-jobs, people complete them with a photo, the photo is verified, and an on-chain escrow program on Solana pays them in USDC. The results build a live fuel-price map of Nigeria.

> Devnet only. Production use in Nigeria requires a licensed partner under CBN rules.

## Repo layout
| Folder | Owner | What goes here |
|---|---|---|
| `program/` | Role A | Anchor 1.2.2 `bounty_escrow` program + tests |
| `scripts/` | Role A | `setup.ts`: mint dUSDC, initialize config, fund treasury |
| `agent/` | Role A | Agent loop (Firecrawl + LLM), calls `post-task` |
| `backend/supabase/` | Role B | Migrations (schema already applied) + Edge Functions |
| `dashboard/` | Role B | Live map (Leaflet + Realtime) |
| `mobile/` | Role C | Expo Android worker app with Mobile Wallet Adapter |
| `landing/` | Role A | Landing page (section H) |
| `docs/` | everyone | `CONTRACT.md` is the single source of truth |

Read `docs/CONTRACT.md` before writing any code.

## Status
Work in progress for the Dev3pack Solana hackathon.
