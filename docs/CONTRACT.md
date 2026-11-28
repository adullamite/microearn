# PROJECT CONTRACT — MicroEarn: the AI that hires humans (Dev3pack, 8-hour build)

App name everywhere (app, wallet prompt, README, slides, video): **MicroEarn**. Tagline: "An AI posts the job. You do it. You get paid in seconds." Internal names (`bounty_escrow`, `bounty-escrow|…` message) stay as they are.

Paste THIS WHOLE FILE into your Claude chat, then say: "I am Role A, B or C. Build my part exactly to this contract."
Do not change names, fields or URLs in this file without telling the Lead. If you need a change, ask the Lead; the Lead updates this file and reposts it.

## The product in one paragraph
An AI agent with a budget posts paid micro-jobs ("Photograph the petrol price board at this station, 0.50 USDC"). A worker opens the Android app (Solana Mobile, Mobile Wallet Adapter), takes the photo in-app, signs it with their wallet, submits it. The backend checks location, time, duplicates, then a vision model reads the photo. If it passes, the backend's VERIFIER key calls the on-chain escrow program, which releases USDC to the worker in seconds. A live map shows fuel prices, open bounties, payouts and the agent's reasoning. The AI never holds a money key; the on-chain program enforces caps.

Network: Solana DEVNET only. Token: our own devnet test mint "dUSDC", 6 decimals (1 USDC = 1_000_000 base units). Say "devnet test USDC" in the demo.

## KEY DECISIONS (read first)
- PITCH VIDEO TASK = "code on screen" (`demo_code`). The agent posts "Photograph the code on this screen, 0.50 USDC". The map dashboard in `?demo=1` mode shows the 4-character code in huge type. Moses films at his desk: laptop shows the code, phone snaps it in the app, wallet signs, payout lands. `fuel_price` stays as the real-world use case (field test + pitch story). This flow must work first, before anything else is polished.
- Native Android app. Expo + Solana Mobile template + Mobile Wallet Adapter (MWA), built with EAS as an APK. Targets the Solana Mobile track.
- Refunds: bounties are locked in a per-task vault when posted; expired, unpaid tasks are refunded to the treasury.
- Reputation: on-chain worker stats (completed, earned) plus an off-chain trust tier that sets each worker's daily limit.
- Wallet signing by workers: every submission is signed with the worker's wallet via MWA; the backend verifies the signature.
- Field test: real volunteers at real petrol stations before the demo. Seeded map points stay clearly labelled "(seed)".
- A fallback for payouts. If the Anchor program isn't deployed on devnet by hour 4:30, the backend switches to plain SPL transfers so the demo still works. Be upfront about it in the pitch.
- A fallback for signing. If MWA isn't working on a real phone by hour 4:30, set `REQUIRE_SIGNATURE=false`; the app lets workers paste their address instead. Keep both code paths.

## SCOPE CUTS — still not building
- Staking, disputes/appeals UI, NGN off-ramp, iOS, our own token.
- Only two task kinds: `fuel_price` and `demo_code`.
- Synchronous pipeline: /submit does checks → vision → payout in one request.

## PRIZE TRACKS WE ENTER (every feature below exists to win one of these)
| Track | Prize | How MicroEarn qualifies | Owner | Proof for judges |
|---|---|---|---|---|
| Solana: Best App Overall | 2,500 / 1,500 / 1,000 USDC | Open-source, full product: AI employer + on-chain escrow + mobile app + live map | All | Public repo, live demo, devnet tx links |
| Solana: Best Agentic App | 250 USDC | AI decides what to buy and posts bounties; Solana gives it a wallet, escrow and caps it cannot break | A | Agent log on dashboard; "AI posts, program pays" slide |
| Firecrawl | credits per member | Agent uses Firecrawl to scan Nigerian news for fuel-price changes and decides where to spend | A | Agent log lines quoting the scraped source |
| ElevenLabs | credits per member | Voice briefings for every task (English + Pidgin) and a spoken payout confirmation in the app; demo video voice-over | B (API), C (playback), A (video) | Play a task briefing live in the demo |
| Pollar (Payments) | 500 USDC | Payout / cash-out layer for workers (see section I; confirm Pollar's exact requirements first) | B | Pollar call visible in the payout flow |
| Solana Mobile | credits per member | Native Android APK with Mobile Wallet Adapter signing every submission | C | APK link on landing page; MWA signing in video |
| Supabase | credits per member | Postgres, Realtime, Storage, Edge Functions, cron: the whole backend | B | Architecture slide |
| Dev3pack Nigeria local | 500 USDC | Nigerian problem (fuel prices), naira data, Pidgin voice, Nigerian testers | All | Field-test numbers and clips |
Not entering: Best DeFi App (not a DeFi product), Byte (gaming).

## PHASES (clock times, Algiers time UTC+1; deadline about 06:15)
Each phase ends with a checkpoint. Do not start the next phase's polish until the checkpoint passes.

### Phase 0 — Setup (23:20–23:50)
- A: open Codespace (auto-installs Solana + Anchor 1.2.2); generate admin/relayer/verifier keypairs in `keys/`; airdrop devnet SOL (use the Dev3pack Devnet faucet page if the public faucet is slow); add B and C as GitHub collaborators.
- A: get API keys: vision model, Firecrawl, ElevenLabs, Pollar (read the Pollar track page and paste its requirements to the team), a devnet RPC (Helius/QuickNode free).
- A: set Supabase Edge Function secrets (section C list).
- B: install Supabase CLI, link project `gtnrlxzpcjbzwvjqlifv`, add seed data.
- C: create Expo account, create the app from the Solana Mobile Expo template, start the first EAS preview build immediately.
- Checkpoint: everyone can push to the repo; keys and secrets set; first EAS build queued.

### Phase 1 — Foundations (23:50–01:30)
- A: Anchor program (section A) + tests passing locally in Codespace, then deploy to devnet and run `scripts/setup.ts`. Post PROGRAM_ID, MINT, CONFIG, TREASURY to the team.
- B: `post-task` Edge Function (writes task, calls `post_task`, creates ElevenLabs briefing). Test with curl.
- C: Connect screen (MWA authorize) + Tasks screen reading Supabase with Realtime.
- Checkpoint: a task posted with curl appears on a real phone within seconds.

### Phase 2 — Core loop (01:30–02:45)
- A: agent (section F) with Firecrawl; `npm run demo-task`.
- B: `submit` Edge Function (checks, signature, vision, `release`).
- C: Capture + Result screens (camera, GPS, sha256, MWA `signMessages`, POST /submit, payout sound + ElevenLabs payout clip).
- Checkpoint 02:45 (HARD): agent posts a `demo_code` task → phone photographs the code → wallet signs → USDC lands. If the program is not deployed: `PAYOUT_MODE=fallback`. If MWA fails on a real phone: `REQUIRE_SIGNATURE=false`.
- Record a rough backup demo video the moment this works.

### Phase 3 — Track features (02:45–04:00)
- A: landing page (section H); demo-video script + ElevenLabs voice-over.
- B: `refund-expired` + cron; reputation tiers; Pollar integration (section I); map dashboard (section E).
- C: tier/leaderboard display; task voice-briefing play button; polish for cheap Android phones; final preview APK.
- Checkpoint: every track in the table above has something visible that works.

### Phase 4 — Deploy (04:00–04:30)
- Program: already on devnet; commit IDL + addresses to `docs/DEPLOYMENTS.md`.
- Edge Functions: `supabase functions deploy post-task submit refund-expired`; cron schedule for refunds and the agent.
- Web: deploy `dashboard/` and `landing/` to Vercel (two projects, or one with `/` = landing and `/live` = map).
- Mobile: final EAS preview APK; upload to GitHub Releases; link it on the landing page.
- Checkpoint: a person outside the team can download the APK from the landing page and complete a task.

### Phase 5 — Testing (04:00–05:15, overlaps deploy)
Run every row; write results in `docs/TEST-REPORT.md`.
| # | Test | Expected |
|---|---|---|
| 1 | Program tests (`anchor test`) | all pass, incl. refund + caps |
| 2 | Correct code photo | approved, paid in under 10 s |
| 3 | Wrong code photo | rejected, no payout, rejected_count +1 |
| 4 | Same photo submitted twice | second rejected as duplicate |
| 5 | Bad signature / wrong wallet | rejected |
| 6 | Pay same task twice | second rejected (on-chain AlreadyPaid) |
| 7 | Bounty over 2 USDC via /post-task | rejected |
| 8 | Task expires unpaid | refund-expired returns funds, status refunded |
| 9 | New worker hits daily limit (3) | 4th rejected |
| 10 | Fuel-price photo at a real station (field test) | approved, price pin on map |
| 11 | APK on 2 different cheap Android phones over mobile data | works end to end |
| 12 | Landing page on phone + laptop | loads, APK link works, live stats update |
| 13 | Full demo rehearsal x3, timed | under 3 minutes each |
- Field test (non-coding teammates): 3–5 volunteers at real petrol stations, 04:15–05:00.

### Phase 6 — Submit (05:15–06:00)
- Final demo video (2–3 min) with ElevenLabs voice-over; upload.
- README complete; slides; TEST-REPORT; DEPLOYMENTS.
- Submit on the Dev3pack dashboard ("Submit project"), select every track in the table above, add repo, video, landing page and APK links.
- 06:00–06:15 buffer. Do not edit code after submitting.

## ROLES (3 builders, each in their own Claude chat)
- ROLE A — LEAD (Moses): owns this file, keys, repo, submission. Builds section A (program, incl. refunds + worker stats) first, then section F (agent), then section H (landing page), then section G (story + video, with the non-coding teammates).
- ROLE B — BACKEND: builds section B (database, RLS, storage, Realtime, seed data), then section C (Edge Functions incl. signature check, reputation, refunds), then section I (Pollar), then section E (map dashboard, single page). Also owns ElevenLabs briefing generation. Owns the PAYOUT_MODE and REQUIRE_SIGNATURE switches. If B runs late, A takes the map after the agent.
- ROLE C — MOBILE: builds section D (native Android worker app with MWA, incl. ElevenLabs audio playback) only. Starts the EAS build at T+0:10. Reads Supabase directly, so C can start before B finishes using the table definitions in section B.
- Teammates without a build role: recruit and brief field-test volunteers, install the APK + Phantom on their phones, run the field test, make slides, draft the README, record the video.

Each builder: paste this whole file and say "I am Role A/B/C. Build my sections exactly to this contract, in order."

---

## A. ON-CHAIN PROGRAM (Role A)

Anchor 1.2.2, program name `bounty_escrow`, devnet. Program ID: fill in after deploy → `PROGRAM_ID=________`

### Accounts
`Config` — PDA seeds `[b"config"]`
| field | type | meaning |
|---|---|---|
| admin | Pubkey | can initialize/update |
| poster | Pubkey | backend key allowed to post tasks (= RELAYER key) |
| verifier | Pubkey | backend key allowed to release payouts |
| mint | Pubkey | dUSDC mint |
| max_bounty | u64 | max per task, base units (default 2_000_000 = 2 USDC) |
| daily_cap | u64 | max total released per UTC day (default 50_000_000) |
| current_day | i64 | unix_timestamp / 86400 |
| spent_today | u64 | released so far today |
| task_count | u64 | stats |
| bump | u8 | |

Treasury — token account PDA seeds `[b"treasury"]`, mint = dUSDC, authority = Config PDA.

`Task` — PDA seeds `[b"task", task_id.to_le_bytes()]` (task_id: u64)
| field | type |
|---|---|
| task_id | u64 |
| amount | u64 |
| expires_at | i64 |
| status | u8 (0 = Open, 1 = Paid, 2 = Refunded) |
| worker | Pubkey (default until paid) |
| bump | u8 |

Task vault — token account PDA seeds `[b"vault", task_id.to_le_bytes()]`, mint = dUSDC, authority = Config PDA. Holds the bounty while the task is open.

`WorkerStats` — PDA seeds `[b"worker", worker_pubkey]`
| field | type |
|---|---|
| worker | Pubkey |
| completed | u32 |
| total_earned | u64 |
| last_paid_at | i64 |
| bump | u8 |

### Instructions
1. `initialize(max_bounty: u64, daily_cap: u64)` — signer admin; creates Config + Treasury; sets poster, verifier, mint from passed accounts.
2. `post_task(task_id: u64, amount: u64, expires_at: i64)` — signer `poster` (also fee payer). Requires amount <= max_bounty, amount > 0, expires_at > now, treasury balance >= amount. Creates Task (Open) and its vault, and moves `amount` treasury → vault (signed by Config PDA).
3. `release(task_id: u64)` — signers: `verifier`, `payer` (relayer, pays fees + rent). Accounts: config, task, vault, worker (UncheckedAccount), worker_ata (init_if_needed), worker_stats (init_if_needed), mint, token program, associated token program, system program.
   Checks: task.status == Open; now <= expires_at; roll day if changed (reset spent_today); spent_today + amount <= daily_cap. Then transfer vault → worker_ata, set status = Paid, worker = worker, update worker_stats (completed += 1, total_earned += amount, last_paid_at = now).
4. `refund_expired(task_id: u64)` — signer `poster`. Checks status == Open and now > expires_at. Moves vault → treasury, sets status = Refunded.
Errors: `NotPoster, NotVerifier, BountyTooLarge, ZeroAmount, InsufficientTreasury, AlreadyPaid, AlreadyRefunded, Expired, NotExpired, DailyCapReached`.

### Deliverables
- `program/` Anchor workspace, tests for: happy path, wrong verifier, pay twice, over max, over daily cap, refund before expiry (fails), refund after expiry, release after refund (fails), worker stats increment.
- Script `scripts/setup.ts`: create dUSDC mint, initialize config, mint 1000 dUSDC to treasury. Prints PROGRAM_ID, MINT, CONFIG, TREASURY.
- `target/idl/bounty_escrow.json` committed for Role B.
- Key roles for devnet: ADMIN = Lead's deploy key; POSTER = RELAYER key; VERIFIER = separate key. Lead generates RELAYER and VERIFIER keypairs and airdrops devnet SOL to RELAYER (≥2 SOL) and ADMIN.

---

## B. DATABASE (ALREADY CREATED in Supabase project `MicroEarn`, ref `gtnrlxzpcjbzwvjqlifv`; see backend/supabase/migrations. Role B adds seed data only.)

Supabase Postgres. Enable Realtime on: `tasks`, `submissions`, `price_points`, `agent_log`, `workers`.

```sql
create table tasks (
  id bigint generated always as identity primary key,  -- also the on-chain task_id
  title text not null,
  kind text not null check (kind in ('fuel_price','demo_code')),
  lat double precision not null,
  lng double precision not null,
  radius_m int not null default 300,
  bounty_usdc numeric(10,2) not null,
  challenge_code text,                 -- only for demo_code tasks
  reason text,                         -- agent's one-line reason
  expires_at timestamptz not null,
  status text not null default 'open' check (status in ('open','paid','refunded')),
  post_sig text,                       -- on-chain post_task signature
  refund_sig text,                     -- on-chain refund_expired signature
  created_at timestamptz default now()
);

create table submissions (
  id uuid primary key default gen_random_uuid(),
  task_id bigint references tasks(id),
  worker_pubkey text not null,
  photo_path text not null,            -- storage path in bucket 'photos'
  lat double precision, lng double precision,
  captured_at timestamptz,
  image_hash text,                     -- sha256 hex of file bytes
  signature text,                      -- base58 ed25519 signature of the signed message (null if REQUIRE_SIGNATURE=false)
  status text not null default 'pending' check (status in ('pending','approved','rejected')),
  reject_reason text,
  vision jsonb,
  payout_sig text,
  created_at timestamptz default now()
);

create table price_points (
  id bigint generated always as identity primary key,
  submission_id uuid references submissions(id),
  lat double precision not null, lng double precision not null,
  station_name text, brand text,
  price_ngn_per_litre numeric(10,2) not null,
  observed_at timestamptz default now()
);

create table workers (
  pubkey text primary key,
  approved_count int not null default 0,
  rejected_count int not null default 0,
  total_earned_usdc numeric(10,2) not null default 0,
  tier text not null default 'new' check (tier in ('new','trusted','blocked')),
  created_at timestamptz default now()
);
-- tier rules (computed in /submit after every result):
-- trusted: approved_count >= 5 and rejected_count * 3 < approved_count
-- blocked: rejected_count >= 5 and rejected_count > approved_count
-- daily approved limit: new = 3, trusted = 15, blocked = 0

create table agent_log (
  id bigint generated always as identity primary key,
  message text not null,               -- human-readable decision line
  data jsonb,
  created_at timestamptz default now()
);
```
RLS: anon may SELECT all five tables; only the service role may INSERT/UPDATE (Edge Functions use the service role key).
Storage: bucket `photos`, public read. Path format: `{task_id}/{submission_uuid}.jpg`.

Seed data (Role B): 10–20 `price_points` across Lokoja, Abuja, Minna, Lagos so the map is not empty. Label seeded points in `station_name` with "(seed)". Be honest in the demo that these are seeded if no real ones exist.

---

## C. EDGE FUNCTIONS (Role B)

Base URL: `https://gtnrlxzpcjbzwvjqlifv.supabase.co/functions/v1`
Secrets (Lead sets with Supabase dashboard): `RELAYER_SECRET_KEY` (base58 or JSON array), `VERIFIER_SECRET_KEY`, `RPC_URL` (devnet), `PROGRAM_ID`, `MINT`, `VISION_API_KEY`, `AGENT_SECRET`, `PAYOUT_MODE` (`program` | `fallback`), `REQUIRE_SIGNATURE` (`true` | `false`), `ELEVENLABS_API_KEY`, `ELEVENLABS_VOICE_ID`, `POLLAR_API_KEY` (if Pollar uses one), `LLM_API_KEY` (for Pidgin briefing text; may equal VISION_API_KEY).

### POST /post-task  (called only by the agent)
Header: `x-agent-secret: <AGENT_SECRET>`
Request JSON:
```json
{ "title": "Photograph the petrol price board at NNPC Lokoja Rd", "kind": "fuel_price",
  "lat": 7.8023, "lng": 6.7333, "radius_m": 300, "bounty_usdc": 0.5,
  "ttl_minutes": 120, "reason": "No fresh price in Lokoja for 3 days; news reports a hike" }
```
Server rules: bounty_usdc <= 2; for `demo_code` generate a 4-character `challenge_code` (A–Z, 2–9). Insert row, call `post_task(id, bounty*1e6, expires_at)`, store `post_sig`, insert an `agent_log` line. Then (do not block the response on it) write `briefing_text` = one short English sentence + one Nigerian Pidgin sentence, call ElevenLabs text-to-speech, upload MP3 to bucket `voice` at `tasks/{task_id}.mp3`, set `voice_url`. If ElevenLabs fails, the task still works without audio.
Response: `{ "task_id": 12, "post_sig": "5x...", "challenge_code": null }`

### POST /submit  (called by the worker app)
`multipart/form-data` fields: `task_id`, `worker_pubkey`, `lat`, `lng`, `captured_at` (ISO), `image_hash` (sha256 hex of the JPEG bytes as uploaded), `signature` (base58), `photo` (JPEG, resized to ≤1280px on the client).

Signed message (UTF-8, exact format, no spaces): `bounty-escrow|{task_id}|{image_hash}|{captured_at}`
The worker signs it with MWA `signMessages`. Backend verifies with tweetnacl `sign.detached.verify(message, signature, worker_pubkey bytes)`.
Pipeline, in order, reject at first failure with `reject_reason`:
1. Task exists, status `open`, not expired.
2. `worker_pubkey` is a valid base58 Solana address. Recompute sha256 of the uploaded file; it must equal `image_hash`. If `REQUIRE_SIGNATURE=true`, the signature must verify.
3. Distance(lat,lng → task) <= radius_m  (skip for `demo_code` if lat/lng missing; venue GPS indoors is bad).
4. captured_at within last 10 minutes.
5. sha256 of file not already in `submissions.image_hash`.
6. Upsert `workers` row. Reject if tier is `blocked` or the worker has reached their tier's daily approved limit.
7. Upload photo to storage, insert submission (pending).
8. Vision call. Model must return ONLY this JSON:
```json
{ "is_relevant": true, "price_ngn_per_litre": 1150, "station_name": "NNPC", "brand": "NNPC",
  "code_read": "7F3K", "looks_like_screen_or_print": false, "confidence": 0.86, "notes": "short" }
```
   `fuel_price` passes if is_relevant && price between 500 and 3000 && !looks_like_screen_or_print && confidence >= 0.6.
   `demo_code` passes if code_read (uppercased, trimmed) == task.challenge_code. (The code is shown on the stage screen, so `looks_like_screen_or_print` is ignored for demo_code.)
9. If pass: payout (below), set submission approved + payout_sig, task status `paid`; for fuel_price insert `price_points`; workers.approved_count += 1, total_earned += bounty. If the vision check fails: workers.rejected_count += 1. Recompute tier.
Response:
```json
{ "submission_id": "uuid", "status": "approved", "payout_sig": "3y...", "amount_usdc": 0.5,
  "reject_reason": null, "price_ngn_per_litre": 1150 }
```

### POST /refund-expired  (cron every 5 min, or called by hand)
Header: `x-agent-secret`. Finds tasks with status `open` and expires_at < now; for each calls `refund_expired(task_id)` with the RELAYER (poster) key, sets status `refunded` + `refund_sig`, writes an `agent_log` line ("Refunded 0.50 USDC from expired task #12"). In fallback mode, just mark them refunded (no vault exists).

### Payout
- `PAYOUT_MODE=program`: build `release(task_id)` with VERIFIER + RELAYER signing, commitment `confirmed`.
- `PAYOUT_MODE=fallback` (use only if the program is not deployed by T+4:30): RELAYER sends a plain SPL transfer of dUSDC to the worker ATA (create idempotent), with the same caps enforced in code. Tell judges honestly that on-chain caps are the next step.

---

## D. WORKER APP (Role C)
Native Android app: Expo (React Native) from the Solana Mobile Expo template, built as an APK with EAS (`eas build -p android --profile preview`). Needs a development/preview build, NOT Expo Go (MWA uses native code). Test phones need Phantom or Solflare installed with devnet enabled.
Libraries: `@solana-mobile/mobile-wallet-adapter-protocol-web3js`, `@solana/web3.js`, `@supabase/supabase-js`, `expo-camera` (CameraView only, no gallery picker), `expo-location`, `expo-image-manipulator` (resize to ≤1280px JPEG), `expo-crypto` (sha256), `expo-av` (payout sound), `bs58`.
Screens:
1. Connect: "Connect wallet" via MWA `transact → authorize` (cluster devnet, app identity name "MicroEarn"). Store the auth token + pubkey. If `REQUIRE_SIGNATURE=false` mode is in use, also allow pasting an address.
2. Tasks: open tasks from Supabase sorted by distance, with title, bounty, distance, time left. Realtime updates. Show the worker's tier and completed count from `workers`.
3. Capture: in-app camera only. On shutter: read GPS, set captured_at, resize, compute sha256 of the final JPEG bytes, build the signed message from section C, sign with MWA `signMessages`, then POST /submit.
   Each task card has a speaker button that plays `voice_url` (ElevenLabs briefing) for workers who prefer listening.
4. Result: big "+0.50 USDC" with sound and a bundled ElevenLabs clip ("Payment received. You don earn am!", generated once and shipped in `assets/`) + Explorer link (`https://explorer.solana.com/tx/<sig>?cluster=devnet`), or the reject reason. Show the wallet's dUSDC balance (RPC `getTokenAccountsByOwner` for MINT).
Big fonts, works on a cheap Android phone over mobile data. Keep the APK download link in the README for judges.
Stretch (only if everything else works): Solana dApp Store submission.

## E. MAP DASHBOARD (Role B, last)
Single-page web app (one HTML file or small Vite app, Leaflet/OpenStreetMap), deployed to Vercel, shown on the big screen.
- Map: price_points pins coloured by age (green <6h, amber <24h, grey older), popup with price + photo.
- Open tasks as pulsing pins.
- Right panel: live feed via Realtime: "Task posted", "Photo verified", "Paid 0.50 USDC → 7xQ…" with Explorer links; agent_log lines in italics.
- Header: agent treasury balance (dUSDC in TREASURY), total paid, tasks done, refunds.
- Leaderboard strip: top workers by completed tasks (from `workers`), short pubkeys only.
- When a new task arrives via Realtime, play its `voice_url` (the agent "speaks" its job post).
- Demo mode `?demo=1`: big overlay showing the current `demo_code` task's `challenge_code` and bounty.

## F. AGENT (Role A)
Node/TypeScript script run by hand or every 10 min (Supabase cron Edge Function is fine). Holds NO Solana keys.
Loop:
1. Read price_points freshness by city (Lokoja, Abuja, Minna, Lagos, Kaduna).
2. Firecrawl: search/scrape 2–3 Nigerian news sources for "petrol price" news in the last days; extract cities mentioned.
3. LLM decides 1–3 tasks: city, a station/location, bounty 0.25–1.00 based on staleness + news. Must output JSON matching the /post-task body.
4. Call /post-task with `x-agent-secret`. Write each decision's reason into `reason` (the function logs it).
5. Call /refund-expired at the end of each loop.
Demo command: `npm run demo-task` posts one `demo_code` task at the venue coordinates.

## G. STORY (Role A + non-coding teammates)
- README titled "MicroEarn": problem, how it works, architecture diagram, how payouts are capped, CBN note ("devnet only; production requires a licensed partner"), how to run.
- 5–6 slides: problem → demo → architecture ("AI posts, program pays, AI can't touch money") → vs RentAHuman / Premise / Hivemapper → what's next.
- Field-test evidence: number of real submissions, approval rate, median photo-to-payout time, refunds. Put these on a slide.
- Demo video 2–3 min, filmed at a desk with one laptop + one phone:
  1. Laptop: run `npm run demo-task`; the agent's reason appears in the feed and the code appears full-screen.
  2. Phone (close-up): new task appears → open camera → photograph the laptop screen → wallet signing prompt → approve.
  3. Phone: "+0.50 USDC" with sound; laptop: feed shows "Paid 0.50 USDC → 7xQ…" with Explorer link.
  4. Cut to the map with field-test fuel prices and explain the real-world use case.
  Record a backup take as soon as this flow works once. Record a backup take as soon as the end-to-end flow works.

## H. LANDING PAGE (Role A)
One self-contained page in `landing/` (HTML + CSS + a little JS, no framework needed), deployed to Vercel, mobile-first.
1. Hero: "MicroEarn" + tagline "An AI posts the job. You do it. You get paid in seconds." Buttons: "Download the Android app" (GitHub Releases APK), "Watch the demo" (video), "See the live map" (dashboard URL).
2. How it works, 3 steps: AI posts a paid job → you snap a photo with your wallet → USDC lands in seconds.
3. Live numbers from Supabase (publishable key, read-only): tasks completed, USDC paid, workers, latest fuel price.
4. Why it's safe: "The AI can post jobs but can never touch the money. A Solana program holds every bounty and enforces the limits."
5. Use case: Nigeria's live fuel-price map, built by people and paid for by an AI.
6. For AI builders: "Your agent can hire humans too" + the /post-task request example.
7. Built with: Solana, Solana Mobile, Supabase, Firecrawl, ElevenLabs, Pollar (text only, no copied logos).
8. Footer: GitHub repo, team, "Devnet demo. Production requires a licensed payments partner in Nigeria."

## I. POLLAR PAYMENTS (Role B)
Pollar's requirements were not available when this was written. Before building: Lead reads the Pollar track on the Dev3pack dashboard and pastes the requirements here.
Default plan: use Pollar for the payout / cash-out step (worker sees "Cash out" on the Result screen that goes through Pollar), keeping the on-chain `release` as the source of truth. If Pollar cannot work on devnet, show the integration in sandbox mode and say so in the pitch.

## SHARED VALUES (Lead fills in and reposts)
```
SUPABASE_URL=https://gtnrlxzpcjbzwvjqlifv.supabase.co
SUPABASE_ANON_KEY=sb_publishable_8GR7pMhxaWzST0zy78nPvg_GjcXVCRH   (publishable key, safe for apps)
FUNCTIONS_URL=https://gtnrlxzpcjbzwvjqlifv.supabase.co/functions/v1
PROGRAM_ID=
MINT=
CONFIG=
TREASURY=
LANDING_URL=
DASHBOARD_URL=
APK_URL=
VIDEO_URL=
RPC_URL=https://api.devnet.solana.com   (use a free Helius/QuickNode devnet URL if rate-limited)
VENUE_LAT=        VENUE_LNG=
```
Never paste secret keys into Claude chats or git. Use placeholders and set them in Supabase secrets / .env.
