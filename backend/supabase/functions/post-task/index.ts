// MicroEarn: post-task. Called only by the agent (x-agent-secret). Creates a job + ElevenLabs voice briefing.
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-agent-secret",
};
const json = (b: unknown, s = 200) =>
  new Response(JSON.stringify(b), { status: s, headers: { ...cors, "Content-Type": "application/json" } });

const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
const MAX_BOUNTY = 2;

function code4() {
  const a = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const r = crypto.getRandomValues(new Uint8Array(4));
  return Array.from(r, (x) => a[x % a.length]).join("");
}

function briefing(kind: string, title: string, bounty: number) {
  const cents = Math.round(bounty * 100);
  const amount = cents % 100 === 0 ? `${cents / 100} dollar${cents === 100 ? "" : "s"}` : `${cents} cents`;
  return kind === "demo_code"
    ? `New MicroEarn job. ${title}. It pays ${amount}. Oya, snap am quick make you collect your money!`
    : `New MicroEarn job near you. ${title}. It pays ${amount}. Abeg snap the price board clear, money go land sharp sharp.`;
}

async function makeVoice(taskId: number, text: string) {
  const key = Deno.env.get("ELEVENLABS_API_KEY");
  const voice = Deno.env.get("ELEVENLABS_VOICE_ID");
  if (!key || !voice) return;
  try {
    const r = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${voice}?output_format=mp3_44100_64`, {
      method: "POST",
      headers: { "xi-api-key": key, "Content-Type": "application/json" },
      body: JSON.stringify({ text, model_id: "eleven_multilingual_v2" }),
    });
    if (!r.ok) { console.error("elevenlabs", r.status, await r.text()); return; }
    const mp3 = new Uint8Array(await r.arrayBuffer());
    const path = `tasks/${taskId}.mp3`;
    const up = await db.storage.from("voice").upload(path, mp3, { contentType: "audio/mpeg", upsert: true });
    if (up.error) { console.error(up.error); return; }
    const url = db.storage.from("voice").getPublicUrl(path).data.publicUrl;
    await db.from("tasks").update({ voice_url: url }).eq("id", taskId);
  } catch (e) { console.error("voice", e); }
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "POST only" }, 405);
  if (req.headers.get("x-agent-secret") !== Deno.env.get("AGENT_SECRET")) return json({ error: "unauthorized" }, 401);

  let b: any;
  try { b = await req.json(); } catch { return json({ error: "invalid JSON" }, 400); }
  const { title, kind, lat, lng } = b;
  const radius_m = Number(b.radius_m ?? 300);
  const bounty = Number(b.bounty_usdc);
  const ttl = Number(b.ttl_minutes ?? 120);
  if (!title || !["fuel_price", "demo_code"].includes(kind)) return json({ error: "title and kind (fuel_price|demo_code) required" }, 400);
  if (typeof lat !== "number" || typeof lng !== "number") return json({ error: "lat/lng must be numbers" }, 400);
  if (!(bounty > 0 && bounty <= MAX_BOUNTY)) return json({ error: `bounty_usdc must be > 0 and <= ${MAX_BOUNTY}` }, 400);
  if (!(ttl >= 1 && ttl <= 1440)) return json({ error: "ttl_minutes must be 1..1440" }, 400);

  const challenge_code = kind === "demo_code" ? code4() : null;
  const briefing_text = briefing(kind, title, bounty);
  const { data: task, error } = await db.from("tasks").insert({
    title, kind, lat, lng, radius_m, bounty_usdc: bounty, challenge_code,
    reason: b.reason ?? null, briefing_text,
    expires_at: new Date(Date.now() + ttl * 60_000).toISOString(),
  }).select().single();
  if (error) return json({ error: error.message }, 500);

  await db.from("agent_log").insert({
    message: `Posted job #${task.id}: "${title}" for ${bounty} USDC${b.reason ? ` because ${b.reason}` : ""}`,
    data: { task_id: task.id, kind, lat, lng, bounty },
  });

  // Voice runs after the response so posting stays fast.
  EdgeRuntime.waitUntil(makeVoice(task.id, briefing_text));

  return json({ task_id: task.id, post_sig: null, challenge_code, expires_at: task.expires_at });
});
