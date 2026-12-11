// Jalankan pipeline visi Lab Kamera pada seed KALIBRASI dan seed UJI, simpan data mentah.
//   node scripts/gen-run.mjs [--no-build]
// Hasil: docs/generalization/raw_calib.json (seed 0–199, hanya untuk ambang)
//        docs/generalization/raw_test.json  (seed 10000–10199, sama dengan uji awal)
// docs/generalization/result.json (hasil awal, "sebelum") TIDAK ditimpa.
import { spawn, execSync } from "node:child_process";
import { writeFileSync, mkdirSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "@playwright/test";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const GEN = resolve(ROOT, "docs/generalization");
const PORT = 4176;
const BASE = `http://localhost:${PORT}`;
const N = Number(process.env.GEN_N ?? 200);
// GEN_CAMS=cli125_2 → hanya seed uji dengan preset "Armada CLI-125 · 2 CCTV" → raw_test_cli125_2.json
const CAMS = process.env.GEN_CAMS ?? "";
mkdirSync(GEN, { recursive: true });

if (!process.argv.includes("--no-build")) execSync("npm run build", { cwd: ROOT, stdio: "inherit" });
const preview = spawn("npx", ["vite", "preview", "--port", String(PORT), "--strictPort"], { cwd: ROOT, stdio: "ignore" });
process.on("exit", () => preview.kill("SIGTERM"));
for (let i = 0; i < 60; i++) {
  try {
    if ((await fetch(BASE)).ok) break;
  } catch {
    /* belum siap */
  }
  await new Promise((r) => setTimeout(r, 500));
}

const browser = await chromium.launch({
  channel: process.env.PW_CHANNEL ?? "chrome",
  headless: !process.env.HEADED,
  args: ["--use-angle=metal", "--enable-gpu", "--ignore-gpu-blocklist"],
});
const ctx = await browser.newContext({ viewport: { width: 1920, height: 1080 } });
await ctx.addInitScript(() => {
  try {
    localStorage.setItem("themis-tour-done", "1");
  } catch {
    /* */
  }
});
const page = await ctx.newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
await page.goto(`${BASE}/#/dashboard?shot=1&scenario=peak_hour&lab=3${CAMS ? `&cams=${CAMS}` : ""}`);
await page.waitForFunction(() => typeof window.__themisGen === "function", null, { timeout: 60000 });
await page.waitForTimeout(4000);

const RUNS = CAMS
  ? [[`raw_test_${CAMS}.json`, 10000]]
  : [
      ["raw_calib.json", 0],
      ["raw_test.json", 10000],
    ];
for (const [name, seed0] of RUNS) {
  const t0 = Date.now();
  await page.evaluate(([n, s]) => window.__themisGen(n, s), [N, seed0]);
  const res = await page.evaluate(() => window.__genResult);
  if (!res || res.rows.length !== N) throw new Error(`run ${name} tidak lengkap: ${res?.rows?.length}`);
  res.rows.sort((a, b) => a.seed - b.seed);
  writeFileSync(resolve(GEN, name), JSON.stringify(res, null, 1));
  console.log(`✓ ${name}: ${res.rows.length} skenario, ${((Date.now() - t0) / 1000).toFixed(0)} dtk`);
  await page.waitForTimeout(1500);
}
await browser.close();
console.log(errors.length ? `Galat konsol:\n  ${errors.join("\n  ")}` : "Konsol: 0 galat");
process.exit(0);
