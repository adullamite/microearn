import React, { useEffect, useRef, useState } from "react";
import { ActivityIndicator, Linking, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { StatusBar } from "expo-status-bar";
import { CameraView, useCameraPermissions } from "expo-camera";
import * as Location from "expo-location";
import { manipulateAsync, SaveFormat } from "expo-image-manipulator";
import * as Crypto from "expo-crypto";
import { createAudioPlayer } from "expo-audio";
import { transact } from "@solana-mobile/mobile-wallet-adapter-protocol-web3js";
import { Connection, PublicKey } from "@solana/web3.js";
import { createClient } from "@supabase/supabase-js";
import nacl from "tweetnacl";
import bs58 from "bs58";
import { Buffer } from "buffer";
import { APP_IDENTITY, FUNCTIONS_URL, MINT, PAID_SOUND_URL, RPC_URL, SUPABASE_KEY, SUPABASE_URL } from "./config";

const db = createClient(SUPABASE_URL, SUPABASE_KEY);
const conn = new Connection(RPC_URL, "confirmed");

type Task = { id: number; title: string; kind: string; lat: number; lng: number; bounty_usdc: number;
  expires_at: string; status: string; voice_url: string | null; reason: string | null };
type Result = { status: string; payout_sig: string | null; amount_usdc: number; reject_reason: string | null };
type Screen = "connect" | "tasks" | "camera" | "sending" | "result";

const G = "#F26B1D", DARK = "#FFFFFF", INK = "#1F1A17";
const km = (a: number, b: number, c: number, d: number) => {
  const r = (x: number) => (x * Math.PI) / 180;
  const h = Math.sin(r(c - a) / 2) ** 2 + Math.cos(r(a)) * Math.cos(r(c)) * Math.sin(r(d - b) / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(h));
};
const play = (url?: string | null) => { if (!url) return; try { createAudioPlayer({ uri: url }).play(); } catch {} };

export default function App() {
  const [screen, setScreen] = useState<Screen>("connect");
  const [wallet, setWallet] = useState<string | null>(null);
  const [manual, setManual] = useState("");
  const [tasks, setTasks] = useState<Task[]>([]);
  const [here, setHere] = useState<{ lat: number; lng: number } | null>(null);
  const [task, setTask] = useState<Task | null>(null);
  const [result, setResult] = useState<Result | null>(null);
  const [balance, setBalance] = useState<number | null>(null);
  const [stats, setStats] = useState<{ approved_count: number; tier: string } | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [perm, askPerm] = useCameraPermissions();
  const cam = useRef<CameraView>(null);

  async function loadTasks() {
    const { data } = await db.from("tasks").select("*").eq("status", "open")
      .gt("expires_at", new Date().toISOString()).order("created_at", { ascending: false }).limit(50);
    setTasks((data as Task[]) ?? []);
  }
  async function loadWallet(addr: string) {
    try {
      const r = await conn.getParsedTokenAccountsByOwner(new PublicKey(addr), { mint: new PublicKey(MINT) });
      setBalance(r.value.reduce((s, a) => s + (a.account.data.parsed.info.tokenAmount.uiAmount ?? 0), 0));
    } catch { setBalance(null); }
    const { data } = await db.from("workers").select("approved_count,tier").eq("pubkey", addr).maybeSingle();
    setStats(data as any);
  }

  useEffect(() => {
    loadTasks();
    (async () => {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status === "granted") {
        const p = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
        setHere({ lat: p.coords.latitude, lng: p.coords.longitude });
      }
    })();
    const ch = db.channel("tasks-live")
      .on("postgres_changes", { event: "*", schema: "public", table: "tasks" }, (p: any) => {
        loadTasks();
        if (p.eventType === "UPDATE" && p.new?.voice_url && !p.old?.voice_url) play(p.new.voice_url);
      })
      .subscribe();
    return () => { db.removeChannel(ch); };
  }, []);

  useEffect(() => { if (wallet) loadWallet(wallet); }, [wallet]);

  async function connect() {
    setErr(null);
    try {
      await transact(async (w) => {
        const auth = await w.authorize({ cluster: "devnet", chain: "solana:devnet", identity: APP_IDENTITY } as any);
        setWallet(new PublicKey(Buffer.from(auth.accounts[0].address, "base64")).toBase58());
      });
      setScreen("tasks");
    } catch (e: any) { setErr("Wallet connection failed: " + (e?.message ?? e)); }
  }

  async function signMessage(message: Uint8Array): Promise<string> {
    let out = "";
    await transact(async (w) => {
      const auth = await w.authorize({ cluster: "devnet", chain: "solana:devnet", identity: APP_IDENTITY } as any);
      const addr = auth.accounts[0].address;
      const pub = new PublicKey(Buffer.from(addr, "base64"));
      const [signed] = await w.signMessages({ addresses: [addr], payloads: [message] });
      const s = Uint8Array.from(signed);
      // Wallets return either the 64-byte signature or message+signature; keep the 64 bytes that verify.
      const options = [s.length === 64 ? s : null, s.slice(-64), s.slice(0, 64)].filter(Boolean) as Uint8Array[];
      const good = options.find((sig) => nacl.sign.detached.verify(message, sig, pub.toBytes()));
      if (!good) throw new Error("wallet returned an unexpected signature format");
      out = bs58.encode(good);
    });
    return out;
  }

  async function shoot() {
    if (!cam.current || !task || !wallet) return;
    setErr(null);
    try {
      const raw = await cam.current.takePictureAsync({ quality: 0.8 });
      const capturedAt = new Date().toISOString();
      const img = await manipulateAsync(raw!.uri, [{ resize: { width: 1280 } }], { compress: 0.7, format: SaveFormat.JPEG, base64: true });
      const bytes = Uint8Array.from(Buffer.from(img.base64!, "base64"));
      const hash = Buffer.from(await Crypto.digest(Crypto.CryptoDigestAlgorithm.SHA256, bytes)).toString("hex");
      let lat = "", lng = "";
      try {
        const p = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
        lat = String(p.coords.latitude); lng = String(p.coords.longitude);
      } catch {}
      const manualMode = manual.trim().length > 0 && wallet === manual.trim();
      const signature = manualMode ? "" : await signMessage(new TextEncoder().encode(`bounty-escrow|${task.id}|${hash}|${capturedAt}`));
      setScreen("sending");
      const form = new FormData();
      form.append("task_id", String(task.id));
      form.append("worker_pubkey", wallet);
      form.append("captured_at", capturedAt);
      form.append("image_hash", hash);
      if (signature) form.append("signature", signature);
      if (lat) { form.append("lat", lat); form.append("lng", lng); }
      form.append("photo", { uri: img.uri, name: "photo.jpg", type: "image/jpeg" } as any);
      const r = await fetch(`${FUNCTIONS_URL}/submit`, { method: "POST", body: form });
      const j = await r.json();
      setResult(j.status ? j : { status: "rejected", payout_sig: null, amount_usdc: 0, reject_reason: j.error ?? "Server error" });
      if (j.status === "approved") play(PAID_SOUND_URL);
      setScreen("result");
      loadWallet(wallet); loadTasks();
    } catch (e: any) { setErr(String(e?.message ?? e)); setScreen("camera"); }
  }

  if (screen === "connect") return (
    <View style={[s.page, s.center]}>
      <StatusBar style="dark" />
      <Text style={s.logo}>MicroEarn</Text>
      <Text style={s.tag}>An AI posts the job. You do it.{"\n"}You get paid in seconds.</Text>
      <Pressable style={s.btn} onPress={connect}><Text style={s.btnT}>Connect wallet</Text></Pressable>
      <Text style={s.small}>or paste a devnet address (only if signing is switched off)</Text>
      <TextInput style={s.input} value={manual} onChangeText={setManual} placeholder="Solana address" placeholderTextColor="#B8A79A" />
      <Pressable style={[s.btn, s.btn2]} onPress={() => { try { new PublicKey(manual.trim()); setWallet(manual.trim()); setScreen("tasks"); } catch { setErr("Not a valid address"); } }}>
        <Text style={[s.btnT, { color: G }]}>Use this address</Text></Pressable>
      {err && <Text style={s.err}>{err}</Text>}
    </View>
  );

  if (screen === "camera" && task) {
    if (!perm?.granted) return (
      <View style={[s.page, s.center]}><Text style={s.h}>Camera permission needed</Text>
        <Pressable style={s.btn} onPress={askPerm}><Text style={s.btnT}>Allow camera</Text></Pressable></View>);
    return (
      <View style={{ flex: 1, backgroundColor: "#000" }}>
        <CameraView ref={cam} style={{ flex: 1 }} facing="back" />
        <View style={s.camBar}>
          <Text style={s.camT}>{task.title} · {task.bounty_usdc} USDC</Text>
          {err && <Text style={s.err}>{err}</Text>}
          <View style={{ flexDirection: "row", gap: 12 }}>
            <Pressable style={[s.btn, s.btn2, { flex: 1 }]} onPress={() => setScreen("tasks")}><Text style={[s.btnT, { color: G }]}>Back</Text></Pressable>
            <Pressable style={[s.btn, { flex: 2 }]} onPress={shoot}><Text style={s.btnT}>Snap & sign</Text></Pressable>
          </View>
        </View>
      </View>
    );
  }

  if (screen === "sending") return (
    <View style={[s.page, s.center]}><ActivityIndicator size="large" color={G} />
      <Text style={s.h}>Checking your photo…</Text><Text style={s.small}>The AI is verifying it, then paying you on Solana.</Text></View>
  );

  if (screen === "result" && result) {
    const ok = result.status === "approved";
    return (
      <View style={[s.page, s.center, { backgroundColor: ok ? G : "#B42318" }]}>
        <Text style={s.big}>{ok ? `+${result.amount_usdc.toFixed(2)} USDC` : "Not approved"}</Text>
        <Text style={[s.h, { color: "#fff" }]}>{ok ? "Paid to your wallet" : result.reject_reason}</Text>
        {ok && result.payout_sig && (
          <Pressable onPress={() => Linking.openURL(`https://explorer.solana.com/tx/${result.payout_sig}?cluster=devnet`)}>
            <Text style={s.link}>View on Solana Explorer</Text></Pressable>)}
        {balance != null && <Text style={[s.small, { color: "#fff" }]}>Wallet balance: {balance.toFixed(2)} USDC</Text>}
        <Pressable style={[s.btn, { backgroundColor: "#fff" }]} onPress={() => setScreen("tasks")}><Text style={[s.btnT, { color: G }]}>More jobs</Text></Pressable>
      </View>
    );
  }

  const sorted = [...tasks].sort((a, b) => here ? km(here.lat, here.lng, a.lat, a.lng) - km(here.lat, here.lng, b.lat, b.lng) : 0);
  return (
    <View style={s.page}>
      <StatusBar style="dark" />
      <View style={s.head}>
        <Text style={s.logoS}>MicroEarn</Text>
        <Text style={s.small}>{wallet?.slice(0, 4)}…{wallet?.slice(-4)} · {balance != null ? `${balance.toFixed(2)} USDC` : "—"}
          {stats ? ` · ${stats.tier} · ${stats.approved_count} done` : ""}</Text>
      </View>
      <ScrollView contentContainerStyle={{ padding: 16, gap: 12 }}>
        {sorted.length === 0 && <Text style={s.small}>No open jobs right now. The AI posts new ones regularly.</Text>}
        {sorted.map((t) => {
          const mins = Math.max(0, Math.round((Date.parse(t.expires_at) - Date.now()) / 60000));
          return (
            <View key={t.id} style={s.card}>
              <Text style={s.cardT}>{t.title}</Text>
              <Text style={s.pay}>{Number(t.bounty_usdc).toFixed(2)} USDC</Text>
              <Text style={s.meta}>{here ? `${km(here.lat, here.lng, t.lat, t.lng).toFixed(1)} km away · ` : ""}{mins} min left</Text>
              {t.reason && <Text style={s.reason}>AI: {t.reason}</Text>}
              <View style={{ flexDirection: "row", gap: 10, marginTop: 8 }}>
                {t.voice_url && <Pressable style={[s.btn, s.btn2, { flex: 1, marginTop: 0 }]} onPress={() => play(t.voice_url)}><Text style={[s.btnT, { color: G }]}>🔊 Listen</Text></Pressable>}
                <Pressable style={[s.btn, { flex: 2, marginTop: 0 }]} onPress={() => { setTask(t); setErr(null); setScreen("camera"); }}><Text style={s.btnT}>Do this job</Text></Pressable>
              </View>
            </View>
          );
        })}
      </ScrollView>
    </View>
  );
}

const s = StyleSheet.create({
  page: { flex: 1, backgroundColor: DARK, paddingTop: 48 },
  center: { alignItems: "center", justifyContent: "center", padding: 24 },
  logo: { color: G, fontSize: 44, fontWeight: "800" },
  logoS: { color: G, fontSize: 26, fontWeight: "800" },
  tag: { color: "#6B5E55", fontSize: 18, textAlign: "center", marginVertical: 24, lineHeight: 26 },
  head: { paddingHorizontal: 16, paddingBottom: 8, borderBottomWidth: 1, borderBottomColor: "#F7D9C4" },
  btn: { backgroundColor: G, paddingVertical: 16, paddingHorizontal: 24, borderRadius: 14, marginTop: 12, alignItems: "center", minWidth: 200 },
  btn2: { backgroundColor: "#FFE8D6" },
  btnT: { color: "#fff", fontSize: 18, fontWeight: "700" },
  small: { color: "#6B5E55", fontSize: 14, marginTop: 8, textAlign: "center" },
  input: { backgroundColor: "#FFF4EC", color: INK, width: "100%", padding: 14, borderRadius: 12, marginTop: 8, fontSize: 16, borderWidth: 1, borderColor: "#F7D9C4" },
  err: { color: "#B42318", marginTop: 12, fontSize: 15, textAlign: "center" },
  h: { color: INK, fontSize: 20, fontWeight: "600", marginTop: 16, textAlign: "center" },
  big: { color: "#fff", fontSize: 52, fontWeight: "900" },
  link: { color: "#fff", textDecorationLine: "underline", fontSize: 16, marginTop: 16 },
  card: { backgroundColor: "#FFF4EC", borderRadius: 16, padding: 16, borderWidth: 1, borderColor: "#F7D9C4" },
  cardT: { color: INK, fontSize: 18, fontWeight: "700" },
  pay: { color: G, fontSize: 26, fontWeight: "900", marginTop: 6 },
  meta: { color: "#6B5E55", fontSize: 14, marginTop: 4 },
  reason: { color: "#8A4B1F", fontSize: 13, fontStyle: "italic", marginTop: 6 },
  camBar: { position: "absolute", left: 0, right: 0, bottom: 0, padding: 16, backgroundColor: "rgba(255,255,255,0.92)" },
  camT: { color: INK, fontSize: 16, fontWeight: "600", textAlign: "center" },
});
