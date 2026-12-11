// Video demo ±100 dtk (spec 08 §3 + segmen Ruang Kendali spec 09). Pemakaian:
//   node scripts/demo-video.mjs            # build + preview :4173 + rekam
//   node scripts/demo-video.mjs --no-build
// Hasil: docs/shots/final/demo_final.webm (+ demo_final.mp4 bila konversi berhasil)
import { spawn, execSync } from "node:child_process";
import { mkdirSync, renameSync, readFileSync, writeFileSync, existsSync, rmSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "@playwright/test";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const OUT = resolve(ROOT, "docs/shots/final");
const TMP = resolve(ROOT, "node_modules/.cache/demo-video");
const PORT = 4173;
const BASE = `http://localhost:${PORT}`;
mkdirSync(OUT, { recursive: true });
mkdirSync(TMP, { recursive: true });

if (!process.argv.includes("--no-build")) execSync("npm run build", { cwd: ROOT, stdio: "inherit" });
const preview = spawn("npx", ["vite", "preview", "--port", String(PORT), "--strictPort"], { cwd: ROOT, stdio: "ignore" });
process.on("exit", () => preview.kill("SIGTERM"));
for (let i = 0; i < 60; i++) {
  try {
    if ((await fetch(BASE)).ok) break;
  } catch {
    /* tunggu */
  }
  await new Promise((r) => setTimeout(r, 500));
}

const browser = await chromium.launch({
  channel: process.env.PW_CHANNEL ?? "chrome",
  headless: !process.env.HEADED,
  args: ["--use-angle=metal", "--enable-gpu", "--ignore-gpu-blocklist", "--autoplay-policy=no-user-gesture-required"],
});
const ctx = await browser.newContext({
  viewport: { width: 1920, height: 1080 },
  recordVideo: { dir: TMP, size: { width: 1920, height: 1080 } },
});
await ctx.addInitScript(() => {
  localStorage.setItem("themis-tour-done", "1");
  localStorage.setItem("themis-view", "2d");
});
const page = await ctx.newPage();
const wait = (ms) => page.waitForTimeout(ms);
const hash = async (h, ms = 600) => {
  await page.evaluate((x) => (window.location.hash = x), h);
  await wait(ms);
};

// 1 · landing (5 dtk)
await page.goto(`${BASE}/#/?shot=1`);
await wait(2600);
await page.mouse.wheel(0, 500);
await wait(2400);

// 2 · dasbor 2D Jam Sibuk, saran aktif (10 dtk)
await page.goto(`${BASE}/#/dashboard?shot=1&scenario=peak_hour&phase=RUNNING&view=2d`);
await page.waitForSelector('#root[data-ready="true"]', { timeout: 20000 }).catch(() => {});
await wait(10000);

// 3 · mendekati stasiun → "Saran ditahan" (8 dtk), lalu pintu terbuka (5 dtk)
await page.evaluate(() => window.__themis?.jumpTo("APPROACH"));
await wait(8000);
await page.evaluate(() => window.__themis?.jumpTo("DWELL"));
await wait(5000);

// 4 · 3D Twin, preset Peron: papan + LED (12 dtk)
await page.evaluate(() => window.__themis?.jumpTo("RUNNING"));
await page.getByRole("button", { name: /3D Twin/ }).click();
await wait(3500);
await page.getByRole("button", { name: "Peron", exact: true }).click();
await wait(8500);

// 5 · layar peron (12 dtk)
await hash("#/peron?shot=1&phase=RUNNING", 12000);

// 6 · simulasi tanpa vs dengan (10 dtk)
await page.getByRole("tab", { name: "Simulasi tanpa vs dengan" }).click();
await wait(10000);

// 7 · Ruang Kendali (10 dtk)
await hash("#/kendali?shot=1&role=operator", 6000);
await page.getByRole("tab", { name: /Petugas di kereta/ }).click();
await wait(4000);

// 8 · Lab Kamera, demo otomatis (20 dtk)
await hash("#/dashboard?shot=1&scenario=peak_hour&lab=3", 6000);
await page.getByRole("button", { name: /Demo otomatis/ }).click();
await wait(20000);

// 9 · kembali ke dasbor (5 dtk)
await page.getByRole("button", { name: /Hentikan demo/ }).click().catch(() => {});
await page.getByRole("button", { name: /Dasbor/ }).first().click().catch(() => {});
await wait(5000);

const video = page.video();
await ctx.close();
const src = await video.path();
const webm = resolve(OUT, "demo_final.webm");
renameSync(src, webm);
console.log("✓ demo_final.webm");

// Konversi MP4: ffmpeg sistem bila ada; jika tidak, MediaRecorder Chrome (H.264) secara real-time.
const mp4 = resolve(OUT, "demo_final.mp4");
let ok = false;
try {
  execSync(`ffmpeg -y -i "${webm}" -c:v libx264 -crf 18 -pix_fmt yuv420p "${mp4}"`, { stdio: "ignore" });
  ok = true;
} catch {
  /* ffmpeg tidak ada */
}
if (!ok) {
  const conv = await (await browser.newContext()).newPage();
  await conv.goto(`${BASE}/`); // asal yang sama untuk fetch blob
  const b64 = readFileSync(webm).toString("base64");
  const out = await conv.evaluate(async (data) => {
    const mime = ["video/mp4;codecs=avc1.640033", "video/mp4;codecs=avc1.640028", "video/mp4;codecs=avc1", "video/mp4"].find((m) =>
      MediaRecorder.isTypeSupported(m),
    );
    if (!mime) return null;
    const bin = Uint8Array.from(atob(data), (c) => c.charCodeAt(0));
    const v = document.createElement("video");
    v.src = URL.createObjectURL(new Blob([bin], { type: "video/webm" }));
    v.muted = true;
    await v.play();
    const stream = v.captureStream();
    const rec = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 12_000_000 });
    const chunks = [];
    rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
    const done = new Promise((r) => (rec.onstop = r));
    rec.start(1000);
    await new Promise((r) => (v.onended = r));
    rec.stop();
    await done;
    const buf = new Uint8Array(await new Blob(chunks, { type: mime }).arrayBuffer());
    let s = "";
    for (let i = 0; i < buf.length; i += 0x8000) s += String.fromCharCode(...buf.subarray(i, i + 0x8000));
    return btoa(s);
  }, b64);
  if (out) {
    writeFileSync(mp4, Buffer.from(out, "base64"));
    ok = true;
  }
}
console.log(ok ? "✓ demo_final.mp4" : "MP4 dilewati (tidak ada encoder H.264)");
await browser.close();
if (existsSync(TMP)) rmSync(TMP, { recursive: true, force: true });
preview.kill("SIGTERM");
