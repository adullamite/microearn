// MicroEarn agent: decides which fuel-price jobs are worth paying for, then posts them.
// It holds NO wallet keys. It can only call post-task, which enforces the limits.
// Run: FIRECRAWL_API_KEY=... GEMINI_API_KEY=... AGENT_SECRET=... npm run agent
const SB = "https://gtnrlxzpcjbzwvjqlifv.supabase.co";
const PUB = "sb_publishable_8GR7pMhxaWzST0zy78nPvg_GjcXVCRH";
const { FIRECRAWL_API_KEY, GEMINI_API_KEY, AGENT_SECRET } = process.env;
if (!AGENT_SECRET) { console.error("Set AGENT_SECRET first: export AGENT_SECRET=..."); process.exit(1); }
if (!GEMINI_API_KEY) console.error("GEMINI_API_KEY is not set in this terminal; the fallback rule will decide.");
const MODEL = process.env.GEMINI_MODEL || "gemini-3.8-flash";

// Candidate spots (approximate coordinates; replace with exact station pins when known).
const SPOTS = [
  { city: "Lokoja", name: "NNPC station, Lokoja–Abuja road", lat: 7.8023, lng: 6.7333 },
  { city: "Abuja", name: "NNPC mega station, Wuse", lat: 9.0765, lng: 7.4710 },
  { city: "Lagos", name: "Filling station, Ikorodu Road", lat: 6.5568, lng: 3.3667 },
  { city: "Minna", name: "Filling station, Minna city centre", lat: 9.6139, lng: 6.5569 },
  { city: "Kaduna", name: "Filling station, Kaduna Central", lat: 10.5105, lng: 7.4165 },
];

async function freshness() {
  const r = await fetch(`${SB}/rest/v1/price_points?select=lat,lng,observed_at,price_ngn_per_litre&order=observed_at.desc&limit=500`,
    { headers: { apikey: PUB, Authorization: `Bearer ${PUB}` } });
  const pts = await r.json();
  return SPOTS.map((s) => {
    const near = pts.filter((p) => Math.abs(p.lat - s.lat) < 0.3 && Math.abs(p.lng - s.lng) < 0.3);
    const last = near[0];
    return { ...s, hours_since_last_price: last ? Math.round((Date.now() - Date.parse(last.observed_at)) / 3.6e6) : null,
      last_price: last?.price_ngn_per_litre ?? null };
  });
}

async function news() {
  if (!FIRECRAWL_API_KEY) return [];
  const r = await fetch("https://api.firecrawl.dev/v1/search", {
    method: "POST", headers: { Authorization: `Bearer ${FIRECRAWL_API_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({ query: "Nigeria petrol pump price per litre this week", limit: 6, tbs: "qdr:w" }),
  });
  if (!r.ok) { console.error("firecrawl", r.status, await r.text()); return []; }
  const j = await r.json();
  const items = Array.isArray(j.data) ? j.data : (j.data?.web ?? []);
  return items.map((x) => ({ title: x.title, url: x.url, snippet: (x.description || x.markdown || "").slice(0, 300) }));
}

async function decide(spots, headlines) {
  const prompt = `You are MicroEarn's agent. You have a budget and pay people in Nigeria to photograph petrol price boards.
Choose 1 to 3 spots where a fresh price is most valuable (stale or missing data, or news suggesting prices just changed).
Bounty 0.25 to 1.00 USDC: pay more when data is older or news is urgent. Never exceed 1.00.
Spots: ${JSON.stringify(spots)}
Recent news (from Firecrawl): ${JSON.stringify(headlines)}
Reply ONLY JSON: {"jobs":[{"spot_name":string,"bounty_usdc":number,"reason":string (one sentence, cite a headline if used)}]}`;
  const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent?key=${GEMINI_API_KEY}`, {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }], generationConfig: { responseMimeType: "application/json", temperature: 0.3 } }),
  });
  const j = await r.json();
  const text = j?.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!text) {
    console.error("Gemini did not answer:", JSON.stringify(j?.error ?? j).slice(0, 300));
    console.error("Using the fallback rule: pay for the spots with the oldest data.");
    return fallback(spots, headlines);
  }
  return JSON.parse(text.replace(/^```json\s*|```$/g, "")).jobs ?? [];
}

function fallback(spots, headlines) {
  const age = (s) => (s.hours_since_last_price ?? 999);
  const news = headlines[0]?.title ? `; news: "${headlines[0].title.slice(0, 80)}"` : "";
  return [...spots].sort((a, b) => age(b) - age(a)).slice(0, 2).map((s) => ({
    spot_name: s.name,
    bounty_usdc: age(s) > 48 ? 0.75 : 0.5,
    reason: `${s.hours_since_last_price == null ? "No price on record" : `Last price ${s.hours_since_last_price} h old`} in ${s.city}${news}`,
  }));
}

async function openJobs() {
  const r = await fetch(`${SB}/rest/v1/tasks?select=lat,lng&status=eq.open&kind=eq.fuel_price&expires_at=gt.${new Date().toISOString()}`,
    { headers: { apikey: PUB, Authorization: `Bearer ${PUB}` } });
  return r.ok ? await r.json() : [];
}

const busy = await openJobs();
const spots = (await freshness()).filter((s) => !busy.some((t) => Math.abs(t.lat - s.lat) < 0.01 && Math.abs(t.lng - s.lng) < 0.01));
if (!spots.length) { console.log("Every spot already has an open job. Nothing to post."); process.exit(0); }
console.log(`${spots.length} spots without an open job`);
const headlines = await news();
console.log(`Read ${headlines.length} headlines via Firecrawl`);
const jobs = await decide(spots, headlines);
for (const job of jobs.slice(0, 3)) {
  const s = spots.find((x) => x.name === job.spot_name);
  if (!s) continue;
  const bounty = Math.min(1, Math.max(0.25, Number(job.bounty_usdc) || 0.5));
  const r = await fetch(`${SB}/functions/v1/post-task`, {
    method: "POST", headers: { "Content-Type": "application/json", "x-agent-secret": AGENT_SECRET },
    body: JSON.stringify({ title: `Photograph the petrol price board at ${s.name}`, kind: "fuel_price",
      lat: s.lat, lng: s.lng, radius_m: 400, bounty_usdc: bounty, ttl_minutes: 180, reason: job.reason }),
  });
  console.log(s.city, bounty, "USDC →", r.status, await r.text());
}
