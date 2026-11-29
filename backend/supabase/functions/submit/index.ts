// MicroEarn: submit. Worker uploads a signed photo; checks -> Gemini vision -> USDC payout on devnet.
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";
import { Connection, Keypair, PublicKey, Transaction } from "npm:@solana/web3.js@1.98.0";
import {
  createAssociatedTokenAccountIdempotentInstruction, createTransferCheckedInstruction, getAssociatedTokenAddressSync,
} from "npm:@solana/spl-token@0.4.9";
import nacl from "npm:tweetnacl@1.0.3";
import bs58 from "npm:bs58@6.0.0";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};
const json = (b: unknown, s = 200) =>
  new Response(JSON.stringify(b), { status: s, headers: { ...cors, "Content-Type": "application/json" } });

const env = (k: string, d?: string) => Deno.env.get(k) ?? d;
const db = createClient(env("SUPABASE_URL")!, env("SUPABASE_SERVICE_ROLE_KEY")!);
const DAILY_CAP_USDC = Number(env("DAILY_CAP_USDC", "50"));
const LIMITS: Record<string, number> = {
  new: Number(env("DAILY_LIMIT_NEW", "10")), trusted: Number(env("DAILY_LIMIT_TRUSTED", "30")), blocked: 0,
};
const DECIMALS = 6;

function loadKeypair(raw: string) {
  const t = raw.trim();
  return Keypair.fromSecretKey(t.startsWith("[") ? Uint8Array.from(JSON.parse(t)) : bs58.decode(t));
}
function distM(a: number, b: number, c: number, d: number) {
  const R = 6371000, r = (x: number) => (x * Math.PI) / 180;
  const h = Math.sin(r(c - a) / 2) ** 2 + Math.cos(r(a)) * Math.cos(r(c)) * Math.sin(r(d - b) / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}
const hex = (buf: ArrayBuffer) => Array.from(new Uint8Array(buf), (x) => x.toString(16).padStart(2, "0")).join("");
function b64(bytes: Uint8Array) {
  let s = ""; for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s);
}
function tierOf(a: number, r: number) {
  if (r >= 5 && r > a) return "blocked";
  if (a >= 5 && r * 3 < a) return "trusted";
  return "new";
}

async function vision(kind: string, jpeg: Uint8Array) {
  const prompt = kind === "demo_code"
    ? `This photo should show a screen displaying a short code of 4 characters (letters A-Z, digits 2-9). Read the code exactly.`
    : `This photo should show a Nigerian petrol station price board or pump display showing the petrol (PMS) price per litre in naira.`;
  const body = {
    contents: [{ parts: [
      { text: prompt + ` Reply ONLY with JSON: {"is_relevant":bool,"price_ngn_per_litre":number|null,"station_name":string|null,"brand":string|null,"code_read":string|null,"looks_like_screen_or_print":bool,"confidence":number,"notes":string}` },
      { inline_data: { mime_type: "image/jpeg", data: b64(jpeg) } },
    ] }],
    generationConfig: { responseMimeType: "application/json", temperature: 0 },
  };
  const model = env("GEMINI_MODEL", "gemini-3.8-flash");
  const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${env("GEMINI_API_KEY")}`, {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
  });
  if (!r.ok) throw new Error(`vision ${r.status}: ${(await r.text()).slice(0, 200)}`);
  const j = await r.json();
  const text = j.candidates?.[0]?.content?.parts?.[0]?.text ?? "{}";
  return JSON.parse(text.replace(/^```json\s*|```$/g, ""));
}

async function payout(worker: string, amountUsdc: number) {
  const conn = new Connection(env("RPC_URL", "https://api.devnet.solana.com")!, "confirmed");
  const relayer = loadKeypair(env("RELAYER_SECRET_KEY")!);
  const mint = new PublicKey(env("MINT")!);
  const owner = new PublicKey(worker);
  const from = getAssociatedTokenAddressSync(mint, relayer.publicKey);
  const to = getAssociatedTokenAddressSync(mint, owner);
  const tx = new Transaction().add(
    createAssociatedTokenAccountIdempotentInstruction(relayer.publicKey, to, owner, mint),
    createTransferCheckedInstruction(from, mint, to, relayer.publicKey, BigInt(Math.round(amountUsdc * 10 ** DECIMALS)), DECIMALS),
  );
  const { blockhash, lastValidBlockHeight } = await conn.getLatestBlockhash("confirmed");
  tx.recentBlockhash = blockhash; tx.feePayer = relayer.publicKey; tx.sign(relayer);
  const sig = await conn.sendRawTransaction(tx.serialize());
  const res = await conn.confirmTransaction({ signature: sig, blockhash, lastValidBlockHeight }, "confirmed");
  if (res.value.err) throw new Error("transfer failed: " + JSON.stringify(res.value.err));
  return sig;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "POST only" }, 405);

  let f: FormData;
  try { f = await req.formData(); } catch { return json({ error: "send multipart/form-data" }, 400); }
  const taskId = Number(f.get("task_id"));
  const worker = String(f.get("worker_pubkey") ?? "").trim();
  const capturedAt = String(f.get("captured_at") ?? "");
  const sentHash = String(f.get("image_hash") ?? "").toLowerCase();
  const signature = f.get("signature") ? String(f.get("signature")) : null;
  const lat = f.get("lat") ? Number(f.get("lat")) : null;
  const lng = f.get("lng") ? Number(f.get("lng")) : null;
  const photo = f.get("photo");
  if (!(photo instanceof File)) return json({ error: "photo file required" }, 400);
  const bytes = new Uint8Array(await photo.arrayBuffer());
  if (bytes.length > 5_000_000) return json({ error: "photo too large (max 5 MB)" }, 400);

  const reject = (reason: string, extra: Record<string, unknown> = {}) =>
    json({ submission_id: null, status: "rejected", payout_sig: null, amount_usdc: 0, reject_reason: reason, ...extra });

  // 1. task
  const { data: task } = await db.from("tasks").select("*").eq("id", taskId).single();
  if (!task) return reject("Task not found");
  if (task.status !== "open") return reject("This job has already been done");
  if (new Date(task.expires_at).getTime() < Date.now()) return reject("This job has expired");

  // 2. wallet, hash, signature
  let ownerKey: PublicKey;
  try { ownerKey = new PublicKey(worker); } catch { return reject("Invalid wallet address"); }
  const hash = hex(await crypto.subtle.digest("SHA-256", bytes));
  if (sentHash && sentHash !== hash) return reject("Photo hash does not match");
  const mustSign = env("REQUIRE_SIGNATURE", "true") !== "false";
  if (mustSign || signature) {
    if (!signature) return reject("Missing wallet signature");
    const msg = new TextEncoder().encode(`bounty-escrow|${taskId}|${hash}|${capturedAt}`);
    let ok = false;
    try { ok = nacl.sign.detached.verify(msg, bs58.decode(signature), ownerKey.toBytes()); } catch { ok = false; }
    if (!ok) return reject("Wallet signature is not valid");
  }

  // 3. location (skipped for demo_code)
  if (task.kind === "fuel_price") {
    if (lat == null || lng == null) return reject("Location is required for this job");
    const d = distM(lat, lng, task.lat, task.lng);
    if (d > task.radius_m) return reject(`You are ${Math.round(d)} m away; go within ${task.radius_m} m`);
  }
  // 4. freshness
  const t = Date.parse(capturedAt);
  if (!t || Math.abs(Date.now() - t) > 10 * 60_000) return reject("Photo must be taken in the app within the last 10 minutes");
  // 5. duplicate
  const { count: dup } = await db.from("submissions").select("id", { count: "exact", head: true }).eq("image_hash", hash);
  if (dup) return reject("This photo was already submitted");
  // 6. worker limits
  await db.from("workers").upsert({ pubkey: worker }, { onConflict: "pubkey", ignoreDuplicates: true });
  const { data: w } = await db.from("workers").select("*").eq("pubkey", worker).single();
  const since = new Date(Date.now() - 86_400_000).toISOString();
  const { count: today } = await db.from("submissions").select("id", { count: "exact", head: true })
    .eq("worker_pubkey", worker).eq("status", "approved").gte("created_at", since);
  if ((today ?? 0) >= (LIMITS[w?.tier ?? "new"] ?? 0)) return reject(`Daily limit reached for ${w?.tier ?? "new"} workers`);

  // 7. store
  const id = crypto.randomUUID();
  const path = `${taskId}/${id}.jpg`;
  const up = await db.storage.from("photos").upload(path, bytes, { contentType: "image/jpeg" });
  if (up.error) return json({ error: "upload failed: " + up.error.message }, 500);
  await db.from("submissions").insert({
    id, task_id: taskId, worker_pubkey: worker, photo_path: path, lat, lng,
    captured_at: new Date(t).toISOString(), image_hash: hash, signature, status: "pending",
  });

  const fail = async (reason: string, v: unknown = null, countReject = true) => {
    await db.from("submissions").update({ status: "rejected", reject_reason: reason, vision: v }).eq("id", id);
    if (countReject && w) {
      const r = w.rejected_count + 1;
      await db.from("workers").update({ rejected_count: r, tier: tierOf(w.approved_count, r) }).eq("pubkey", worker);
    }
    return json({ submission_id: id, status: "rejected", payout_sig: null, amount_usdc: 0, reject_reason: reason });
  };

  // 8. vision
  let v: any;
  try { v = await vision(task.kind, bytes); } catch (e) { return fail("Could not check the photo, try again", String(e), false); }
  let pass = false;
  if (task.kind === "demo_code") {
    pass = String(v.code_read ?? "").toUpperCase().replace(/[^A-Z0-9]/g, "") === task.challenge_code;
  } else {
    const p = Number(v.price_ngn_per_litre);
    pass = !!v.is_relevant && p >= 900 && p <= 2500 && !v.looks_like_screen_or_print && Number(v.confidence) >= 0.6;
  }
  if (!pass) return fail(task.kind === "demo_code" ? "The code in the photo does not match" : "Could not read a valid petrol price", v);

  // 9. daily cap + claim the task atomically, then pay
  const dayStart = new Date(); dayStart.setUTCHours(0, 0, 0, 0);
  const { data: paidToday } = await db.from("tasks").select("bounty_usdc").eq("status", "paid").gte("created_at", dayStart.toISOString());
  const spent = (paidToday ?? []).reduce((s, x) => s + Number(x.bounty_usdc), 0);
  if (spent + Number(task.bounty_usdc) > DAILY_CAP_USDC) return fail("Daily payout cap reached, try tomorrow", v, false);
  const { data: claimed } = await db.from("tasks").update({ status: "paid" }).eq("id", taskId).eq("status", "open").select().maybeSingle();
  if (!claimed) return fail("Someone else just completed this job", v, false);

  let sig: string;
  try { sig = await payout(worker, Number(task.bounty_usdc)); }
  catch (e) {
    await db.from("tasks").update({ status: "open" }).eq("id", taskId);
    console.error(e);
    return fail("Payout failed, please try again", { ...v, payout_error: String(e) }, false);
  }

  await db.from("submissions").update({ status: "approved", vision: v, payout_sig: sig }).eq("id", id);
  if (task.kind === "fuel_price") {
    await db.from("price_points").insert({
      submission_id: id, lat: lat ?? task.lat, lng: lng ?? task.lng,
      station_name: v.station_name, brand: v.brand, price_ngn_per_litre: v.price_ngn_per_litre,
    });
  }
  const a = (w?.approved_count ?? 0) + 1;
  await db.from("workers").update({
    approved_count: a, total_earned_usdc: Number(w?.total_earned_usdc ?? 0) + Number(task.bounty_usdc),
    tier: tierOf(a, w?.rejected_count ?? 0),
  }).eq("pubkey", worker);
  await db.from("agent_log").insert({
    message: `Paid ${task.bounty_usdc} USDC to ${worker.slice(0, 4)}…${worker.slice(-4)} for job #${taskId}`,
    data: { task_id: taskId, sig },
  });

  return json({
    submission_id: id, status: "approved", payout_sig: sig, amount_usdc: Number(task.bounty_usdc),
    reject_reason: null, price_ngn_per_litre: v.price_ngn_per_litre ?? null,
  });
});
