// Posts one "code on screen" job. Usage: AGENT_SECRET=... npm run demo-task
const r = await fetch("https://gtnrlxzpcjbzwvjqlifv.supabase.co/functions/v1/post-task", {
  method: "POST",
  headers: { "content-type": "application/json", "x-agent-secret": process.env.AGENT_SECRET },
  body: JSON.stringify({
    title: "Photograph the code on this screen", kind: "demo_code",
    lat: Number(process.env.VENUE_LAT || 7.8023), lng: Number(process.env.VENUE_LNG || 6.7333),
    radius_m: 300, bounty_usdc: 0.5, ttl_minutes: 30, reason: "Live demo: proving a human is here right now",
  }),
});
console.log(r.status, await r.json());
