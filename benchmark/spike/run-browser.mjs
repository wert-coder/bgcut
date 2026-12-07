import { chromium } from "playwright";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";

const BASE = process.env.BASE_URL || "http://127.0.0.1:5174";
const ONLY = process.env.ONLY ? process.env.ONLY.split(",").map((s) => s.trim()) : null;
const DEVICE = process.env.DEVICE || "wasm";
const MODEL = process.env.MODEL || "1024";
const OUT = path.resolve("out", `web-${MODEL}-${DEVICE}`);
const HEADLESS = process.env.HEADLESS !== "false";
const PROFILE =
  process.env.PROFILE ||
  path.join(os.tmpdir(), "bgcut-spike-chrome-profile");

await fs.mkdir(OUT, { recursive: true });

const context = await chromium.launchPersistentContext(PROFILE, {
  headless: HEADLESS,
  viewport: { width: 1280, height: 1000 },
  args: ["--enable-unsafe-webgpu", "--enable-features=Vulkan", "--use-angle=metal"],
});
const page = context.pages()[0] ?? (await context.newPage());

page.on("console", (msg) => {
  const text = msg.text();
  if (!text.includes("[Transformers]")) console.log(`[browser:${msg.type()}] ${text}`);
});
page.on("pageerror", (err) => console.error("[pageerror]", err));

const url = `${BASE}/?device=${DEVICE}&model=${MODEL}`;
console.log("Opening", url);
await page.goto(url, { waitUntil: "domcontentloaded" });
await page.waitForFunction(() => window.bgcut, null, { timeout: 30_000 });

const gpu = await page.evaluate(async () => {
  if (!navigator.gpu) return { available: false, reason: "navigator.gpu missing" };
  const adapter = await navigator.gpu.requestAdapter();
  return {
    available: Boolean(adapter),
    reason: adapter ? "ok" : "requestAdapter returned null",
    info: adapter?.info ?? null,
  };
});
console.log("WebGPU:", JSON.stringify(gpu));
if (DEVICE === "webgpu" && !gpu.available) {
  console.error("WebGPU requested but unavailable; aborting.");
  await context.close();
  process.exit(2);
}

const sampleIds = await page.evaluate(() => window.bgcut.samples.map((s) => s.id));
const ids = ONLY ?? sampleIds;
const results = [];

for (const id of ids) {
  console.log(`\n=== ${id} ===`);
  const wallStart = Date.now();
  try {
    await page.evaluate((sampleId) => window.bgcut.runSample(sampleId), id);
    const last = await page.evaluate(() => window.bgcut.lastRun());
    if (!last) throw new Error("Run did not produce a result");
    const status = await page.evaluate(() => window.bgcut.status());
    const dataUrl = await page.evaluate(() => window.bgcut.resultDataUrl());
    const base64 = dataUrl.split(",")[1];
    await fs.writeFile(path.join(OUT, `${id}.png`), Buffer.from(base64, "base64"));
    await page.screenshot({ path: path.join(OUT, `${id}-page.png`), fullPage: true });

    const row = { id, ok: true, status, wallMs: Date.now() - wallStart, ...last };
    results.push(row);
    console.log(JSON.stringify(row, null, 2));
  } catch (err) {
    const status = await page.evaluate(() => window.bgcut?.status?.()).catch(() => "");
    const row = {
      id,
      ok: false,
      status,
      wallMs: Date.now() - wallStart,
      error: err instanceof Error ? err.message : String(err),
    };
    results.push(row);
    console.error(JSON.stringify(row, null, 2));
  }
}

await fs.writeFile(path.join(OUT, "results.json"), JSON.stringify(results, null, 2));
console.log("\nWrote", path.join(OUT, "results.json"));
await context.close();
