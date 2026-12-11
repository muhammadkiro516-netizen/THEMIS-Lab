// Screenshot otomatis THEMIS (spec 08). Pemakaian:
//   node scripts/shots.mjs            # build + preview :4173 + semua screenshot
//   node scripts/shots.mjs --no-build # pakai dist/ yang sudah ada
//   SHOTS=03,06 node scripts/shots.mjs --no-build   # sebagian saja
// Hasil: docs/shots/final/*.png
import { spawn, execSync } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync, existsSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "@playwright/test";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const OUT = resolve(ROOT, "docs/shots/final");
const GEN = resolve(ROOT, "docs/generalization");
const PORT = 4173;
const BASE = `http://localhost:${PORT}`;
const ONLY = process.env.SHOTS ? new Set(process.env.SHOTS.split(",")) : null;
mkdirSync(OUT, { recursive: true });
mkdirSync(GEN, { recursive: true });

if (!process.argv.includes("--no-build")) execSync("npm run build", { cwd: ROOT, stdio: "inherit" });
const preview = spawn("npx", ["vite", "preview", "--port", String(PORT), "--strictPort"], { cwd: ROOT, stdio: "ignore" });
const stop = () => preview.kill("SIGTERM");
process.on("exit", stop);

async function waitServer() {
  for (let i = 0; i < 60; i++) {
    try {
      const r = await fetch(BASE);
      if (r.ok) return;
    } catch {
      /* belum siap */
    }
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error("preview tidak menyala");
}
await waitServer();

const browser = await chromium.launch({
  channel: process.env.PW_CHANNEL ?? "chrome",
  headless: !process.env.HEADED,
  args: ["--use-angle=metal", "--enable-gpu", "--ignore-gpu-blocklist"],
});
const errors = [];
async function newPage(w = 1920, h = 1080) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2 });
  await ctx.addInitScript(() => {
    try {
      localStorage.setItem("themis-tour-done", "1");
      localStorage.setItem("themis-view", "2d");
    } catch {
      /* about:blank */
    }
  });
  const page = await ctx.newPage();
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(`[${page.url()}] ${m.text().slice(0, 240)}`);
  });
  page.on("pageerror", (e) => errors.push(`[${page.url()}] pageerror ${e.message}`));
  return page;
}
async function open(page, hash, extraWait = 1200) {
  // Muat ulang penuh: perubahan hash di rute yang sama tidak memasang ulang halaman.
  await page.goto("about:blank");
  await page.goto(`${BASE}/${hash}`);
  await page.waitForSelector('#root[data-ready="true"]', { timeout: 30000 }).catch(() => {});
  await page.waitForTimeout(extraWait);
}
const want = (id) => !ONLY || ONLY.has(id);
const shot = async (page, name, opts = {}) => {
  await page.screenshot({ path: resolve(OUT, name), ...opts });
  console.log("✓", name);
};

let page = await newPage();

// 01–02 landing
if (want("01") || want("02")) {
  await open(page, "#/?shot=1", 2800);
  if (want("01")) await shot(page, "01_landing_hero.png");
  if (want("02")) {
    await page.evaluate(() => document.getElementById("isyarat-peron")?.scrollIntoView());
    await page.waitForTimeout(1000);
    await shot(page, "02_landing_isyarat_peron.png");
  }
}

// 19–20 landing: privasi & integrasi
for (const [id, sec, name] of [
  ["19", "privasi", "19_privasi.png"],
  ["20", "integrasi", "20_integrasi.png"],
]) {
  if (!want(id)) continue;
  await open(page, "#/?shot=1", 2000);
  await page.evaluate((s) => document.getElementById(s)?.scrollIntoView({ block: "start" }), sec);
  await page.waitForTimeout(1200);
  await shot(page, name);
}

// 03–05 dasbor
if (want("03")) {
  await open(page, "#/dashboard?shot=1&scenario=peak_hour&phase=RUNNING&view=2d", 1800);
  await shot(page, "03_dasbor_2d_saran_aktif.png");
}
if (want("04")) {
  await open(page, "#/dashboard?shot=1&scenario=peak_hour&phase=APPROACH&view=2d", 1500);
  await shot(page, "04_dasbor_zona_diam.png");
}
if (want("05")) {
  await open(page, "#/dashboard?shot=1&scenario=peak_hour&phase=RUNNING&view=3d&focus=peron&ok=1", 6500);
  await shot(page, "05_dasbor_3d_preset_peron.png");
}
// 23 pratinjau kamera realtime (dasbor 3D, tampak kereta) + potongan panel
if (want("23")) {
  await open(page, "#/dashboard?shot=1&scenario=peak_hour&phase=RUNNING&view=3d", 7000);
  await shot(page, "23_pratinjau_kamera.png");
  await page.locator('[data-preview="cabin"]').screenshot({ path: `${OUT}/23b_pratinjau_kamera_panel.png` });
}

// 18 mode pengumuman (panel saran dengan kedua mode)
if (want("18")) {
  await open(page, "#/dashboard?shot=1&scenario=peak_hour&phase=RUNNING&view=2d", 1500);
  const el = page.locator('[data-tour="announce"]');
  await el.scrollIntoViewIfNeeded();
  await page.waitForTimeout(400);
  await shot(page, "18_mode_pengumuman.png");
}

// 06–08 layar peron
if (want("06")) {
  await open(page, "#/peron?shot=1&scenario=imbalanced&phase=RUNNING&pos=5&ok=1", 1500);
  await shot(page, "06_peron_layar.png");
}
if (want("07")) {
  await open(page, "#/peron?shot=1&scenario=imbalanced&phase=RUNNING&pos=5&cvd=deutan&ok=1", 1500);
  await shot(page, "07_peron_deuteranopia.png");
}
if (want("08")) {
  await open(page, "#/peron?shot=1&tab=sim", 1800);
  await shot(page, "08_peron_simulasi_tanpa_dengan.png");
}

// 13 bantuan: 3 permintaan dibuat lewat UI layar peron, lalu pindah ke dasbor tanpa memuat ulang
if (want("13")) {
  await open(page, "#/peron?shot=1&phase=RUNNING", 1200);
  const reqs = [
    ["Kursi roda", 4],
    ["Netra / low vision", 7],
    ["Lansia / ibu hamil", 2],
  ];
  for (const [need, car] of reqs) {
    await page.getByRole("button", { name: "Saya butuh bantuan pindah gerbong" }).click();
    await page.getByRole("button", { name: need, exact: true }).click();
    await page.getByRole("button", { name: `Posisi gerbong ${car}`, exact: true }).click();
    await page.getByRole("button", { name: "Kirim ke petugas peron" }).click();
    await page.waitForTimeout(300);
    await page.getByRole("button", { name: "Selesai" }).click();
    await page.waitForTimeout(200);
  }
  await page.evaluate(() => (window.location.hash = "#/dashboard?shot=1"));
  await page.waitForTimeout(2500);
  await page.getByRole("tab", { name: /Bantuan/ }).click();
  await page.waitForTimeout(600);
  await shot(page, "13_bantuan_petugas.png");
}

// 14–17 Ruang Kendali
for (const [id, role, name] of [
  ["14", "operator", "14_kendali_operator.png"],
  ["15", "peron", "15_kendali_petugas_peron.png"],
  ["17", "teknisi", "17_kendali_teknisi.png"],
]) {
  if (!want(id)) continue;
  await open(page, `#/kendali?shot=1&role=${role}`, 1500);
  await shot(page, name);
}
if (want("16")) {
  const p = await newPage(390, 844);
  await open(p, "#/kendali?shot=1&role=pkd", 1500);
  await shot(p, "16_kendali_pkd_hp.png");
  await p.context().close();
}

// 12 uji 2D/3D: layar soal 3D (latihan ke-2)
if (want("12")) {
  await open(page, "#/uji?shot=1", 1000);
  await page.getByRole("button", { name: "Mulai" }).click();
  await page.waitForTimeout(1500);
  await page.locator('[aria-label^="Gerbong 5"]').first().click();
  await page.waitForTimeout(4500);
  await shot(page, "12_uji_2d3d_layar_soal.png");
}

// 09–11 Lab Kamera
// 11 Uji generalisasi: sebelum vs sesudah pengaman saturasi (data: src/data/genCompare.json).
// Hasil uji awal (docs/generalization/result.json) TIDAK ditimpa; data baru dibuat scripts/gen-run.mjs.
if (want("11")) {
  await open(page, "#/uji?bagian=generalisasi", 1200);
  await shot(page, "11_uji_generalisasi.png", { fullPage: true });
}

// 21 Lab Kamera dengan preset Armada CLI-125 · 2 CCTV
if (want("21")) {
  await open(page, "#/dashboard?shot=1&scenario=peak_hour&lab=3&labn=120&cams=cli125_2", 9000);
  await shot(page, "21_lab_2cctv.png");
}

// 22 Uji generalisasi: kolom fusi beban (simulasi)
if (want("22")) {
  await open(page, "#/uji?bagian=generalisasi", 1200);
  await page.evaluate(() => document.querySelector('[data-shot="gen-compare"] table')?.scrollIntoView({ block: "start" }));
  await page.evaluate(() => window.scrollBy(0, -90));
  await page.waitForTimeout(500);
  await shot(page, "22_uji_fusi.png");
}

if (want("09") || want("10") || want("lab")) {
  await open(page, "#/dashboard?shot=1&scenario=peak_hour&lab=3&labn=120", 9000);
  if (want("09")) await shot(page, "09_lab_120_penumpang.png");
  if (want("10")) await shot(page, "10_lab_denah_lantai.png", { clip: await page.locator('[data-shot="denah"]').boundingBox() });
  if (want("lab")) {
    // berdampingan: design/lab_sebelum.png (1440×900, 200 penumpang) vs Lab sekarang pada kondisi yang sama
    const lp = await newPage(1440, 900);
    await open(lp, "#/dashboard?shot=1&scenario=peak_hour&lab=3&labn=200", 9000);
    const after = (await lp.screenshot()).toString("base64");
    await lp.context().close();
    const beforePath = resolve(ROOT, "themis-final-pack/design/lab_sebelum.png");
    if (existsSync(beforePath)) {
      const before = readFileSync(beforePath).toString("base64");
      const cmp = await newPage(1920, 640);
      await cmp.setContent(`<html><body style="margin:0;background:#0b1020;font:600 22px Barlow, system-ui, sans-serif;color:#fff">
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:16px;padding:16px">
          <figure style="margin:0"><figcaption style="margin-bottom:8px">Sebelum</figcaption><img style="width:100%;border-radius:10px" src="data:image/png;base64,${before}"></figure>
          <figure style="margin:0"><figcaption style="margin-bottom:8px">Sesudah</figcaption><img style="width:100%;border-radius:10px" src="data:image/png;base64,${after}"></figure>
        </div></body></html>`);
      await cmp.waitForTimeout(500);
      await cmp.screenshot({ path: resolve(OUT, "lab_sebelum_sesudah.png"), fullPage: true });
      console.log("✓ lab_sebelum_sesudah.png");
      await cmp.context().close();
    }
  }
}

await browser.close();
stop();
if (errors.length) {
  console.log("\nGalat konsol:");
  for (const e of errors) console.log(" ", e);
} else console.log("\nKonsol: 0 galat");
