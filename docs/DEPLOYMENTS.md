# Deployments (devnet)

| Item | Value |
|---|---|
| Supabase project | `gtnrlxzpcjbzwvjqlifv` (eu-west-1) |
| post-task | https://gtnrlxzpcjbzwvjqlifv.supabase.co/functions/v1/post-task |
| submit | https://gtnrlxzpcjbzwvjqlifv.supabase.co/functions/v1/submit |
| Vision model | Gemini `gemini-3.8-flash` (set `GEMINI_MODEL` secret) |
| Voice | ElevenLabs, MP3s in Storage bucket `voice/tasks/{id}.mp3` |
| Payout mode | Backend transfer from relayer wallet, caps enforced in code (max 2 USDC/job, 50 USDC/day, per-worker daily limit) |
| dUSDC mint | _fill after `npm run setup`_ |
| Relayer wallet | _fill_ |
| Landing / map | _fill after Vercel deploy_ |
| Android APK | _fill after build_ |
