/*
  Batch benchmark runner for Gate 1.

  Drives the production app through Playwright: uploads each manifest image,
  waits for the cutout, and saves the full-resolution PNG plus timings. This is
  the same code path users get, not the throwaway spike harness.

  Usage:
    npm run preview   # separate terminal
    MANIFEST=../benchmark/manifest.json npm run bench

  Optional:
    MODE=fast|cpu      force the 512 WebGPU or 512 WASM path
    ONLY=id1,id2       process a subset
    OUT=...            output directory (default app/out/benchmark)
    PROFILE=...        persistent browser profile (default OS temp)
    TIMEOUT=180000     per-image timeout in ms
    SCREENSHOTS=1      save a page screenshot per image

  Manifest: { "images": [{ "id", "file", "category", "source", "author",
  "license" }] } where file is relative to the manifest. The spike's
  "samples" key with bare filenames also works.
*/

import { chromium } from "playwright";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const BASE_DIR = path.dirname(fileURLToPath(import.meta.url));
const BASE =
  process.env.BASE_URL ||
  (process.env.MODE
    ? `http://127.0.0.1:4173/?mode=${encodeURIComponent(process.env.MODE)}`
    : "http://127.0.0.1:4173");
const MANIFEST = process.env.MANIFEST
  ? path.resolve(process.env.MANIFEST)
  : path.resolve(BASE_DIR, "..", "..", "benchmark", "manifest.json");
const OUT = process.env.OUT || path.resolve(BASE_DIR, "..", "out", "benchmark");
const PROFILE = process.env.PROFILE || path.join(os.tmpdir(), "bgcut-benchmark-profile");
const TIMEOUT = Number(process.env.TIMEOUT || 300_000);
const ONLY = process.env.ONLY ? new Set(process.env.ONLY.split(",").map((s) => s.trim())) : null;
const SCREENSHOTS = process.env.SCREENSHOTS === "1";

async function readManifest() {
  let raw;
  try {
    raw = await fs.readFile(MANIFEST, "utf8");
  } catch {
    throw new Error(
      `Manifest not found: ${MANIFEST}\n` +
        "Create benchmark/manifest.json or set MANIFEST to an existing manifest.",
    );
  }
  const parsed = JSON.parse(raw);
  const entries = parsed.images ?? parsed.samples;
  if (!Array.isArray(entries) || entries.length === 0) {
    throw new Error(
      "Manifest has no images. Add licensed images to benchmark/manifest.json\n" +
        "(see benchmark/README.md), or start from benchmark/manifest.example.json.",
    );
  }
  const root = path.dirname(MANIFEST);
  return entries.map((entry) => ({
    ...entry,
    path: path.resolve(root, entry.file),
  }));
}

const manifest = await readManifest();
const entries = manifest.filter((entry) => !ONLY || ONLY.has(entry.id));
if (entries.length === 0) throw new Error("No manifest entries matched ONLY.");

for (const entry of entries) {
  try {
    await fs.access(entry.path);
  } catch {
    throw new Error(`Image missing for ${entry.id}: ${entry.path}`);
  }
}

await fs.mkdir(path.join(OUT, "cutouts"), { recursive: true });

const context = await chromium.launchPersistentContext(PROFILE, {
  headless: process.env.HEADLESS !== "false",
  viewport: { width: 1280, height: 1000 },
  args: ["--enable-unsafe-webgpu", "--enable-features=Vulkan", "--use-angle=metal"],
});
const page = context.pages()[0] ?? (await context.newPage());

const consoleProblems = [];
page.on("console", (message) => {
  const text = message.text();
  if (text.includes("[Transformers]")) return;
  console.log(`[browser:${message.type()}] ${text}`);
  if (message.type() === "error") consoleProblems.push(text);
});
page.on("pageerror", (error) => {
  consoleProblems.push(`pageerror: ${error.message}`);
  console.error("[pageerror]", error);
});

console.log("Opening", BASE);
await page.goto(BASE, { waitUntil: "domcontentloaded" });
async function waitForDevice() {
  await page.waitForFunction(
    () => {
      const note = document.getElementById("deviceNote")?.textContent ?? "";
      return note.length > 0 && !note.includes("Checking");
    },
    null,
    { timeout: 30_000 },
  );
}
await waitForDevice();
const device = await page.evaluate(async () => {
  const gpu = navigator.gpu;
  if (!gpu) return { webgpu: false, note: document.getElementById("deviceNote")?.textContent };
  const adapter = await gpu.requestAdapter();
  return { webgpu: Boolean(adapter), note: document.getElementById("deviceNote")?.textContent };
});
console.log("Device:", JSON.stringify(device));

async function resetIfNeeded() {
  const editor = page.locator("#editor");
  if (await editor.evaluate((el) => !el.classList.contains("hidden"))) {
    try {
      await page.locator("#reset").click({ timeout: 10_000 });
    } catch {
      // A timed-out inference can leave the editor visible with the reset
      // button disabled. Reload to get a clean page; the model cache survives.
      console.log("  reset unavailable; reloading page");
      await page.reload({ waitUntil: "domcontentloaded" });
      await waitForDevice();
    }
  }
}

async function waitForResult() {
  await page.waitForFunction(
    () => {
      const error = document.getElementById("error");
      if (error && !error.classList.contains("hidden")) return true;
      const meta = document.getElementById("resultMeta")?.textContent?.trim() ?? "";
      const button = document.getElementById("downloadPng");
      return meta.length > 0 && button instanceof HTMLButtonElement && !button.disabled;
    },
    null,
    { timeout: TIMEOUT, polling: 500 },
  );
  const error = await page.evaluate(() => {
    const box = document.getElementById("error");
    if (!box || box.classList.contains("hidden")) return null;
    return document.getElementById("errorText")?.textContent ?? "unknown error";
  });
  if (error) throw new Error(error);
}

const rows = [];
const scorecardPath = path.join(OUT, "scorecard.csv");
let scorecardExists = true;
try {
  await fs.access(scorecardPath);
} catch {
  scorecardExists = false;
}

for (const [index, entry] of entries.entries()) {
  console.log(`\n[${index + 1}/${entries.length}] ${entry.id} (${entry.category ?? "uncategorized"})`);
  const started = Date.now();
  const problemsBefore = consoleProblems.length;
  let row = {
    id: entry.id,
    category: entry.category ?? null,
    source: entry.source ?? null,
    author: entry.author ?? null,
    license: entry.license ?? null,
    ok: false,
  };

  try {
    await resetIfNeeded();
    await page.setInputFiles("#file", entry.path);
    await waitForResult();

    const meta = await page.locator("#resultMeta").textContent();
    const dataUrl = await page.evaluate(() => {
      const canvas = document.getElementById("cutoutCanvas");
      if (!(canvas instanceof HTMLCanvasElement)) return null;
      return canvas.toDataURL("image/png");
    });
    if (!dataUrl?.startsWith("data:image/png;base64,")) {
      throw new Error("Cutout canvas was not available.");
    }
    const cutoutPath = path.join(OUT, "cutouts", `${entry.id}.png`);
    const png = Buffer.from(dataUrl.split(",")[1], "base64");
    await fs.writeFile(cutoutPath, png);

    const seconds = meta?.match(/([\d.]+)\s*s\b/)?.[1];
    const dimensions = meta?.match(/(\d+×\d+)/)?.[1];
    row = {
      ...row,
      ok: true,
      meta,
      dimensions: dimensions ?? null,
      seconds: seconds ? Number(seconds) : null,
      wallMs: Date.now() - started,
      cutout: path.relative(OUT, cutoutPath),
      bytes: png.length,
      consoleErrors: consoleProblems.slice(problemsBefore),
    };
    console.log(`  ok — ${meta}, ${png.length} bytes, ${row.wallMs} ms wall`);
  } catch (error) {
    row = {
      ...row,
      wallMs: Date.now() - started,
      error: error instanceof Error ? error.message : String(error),
      consoleErrors: consoleProblems.slice(problemsBefore),
    };
    console.error(`  fail — ${row.error}`);
    await page
      .screenshot({ path: path.join(OUT, `fail-${entry.id}.png`), fullPage: true })
      .catch(() => {});
    await resetIfNeeded().catch(() => {});
  }

  if (SCREENSHOTS && row.ok) {
    await page.screenshot({ path: path.join(OUT, `page-${entry.id}.png`), fullPage: true });
  }

  rows.push(row);
  await fs.writeFile(path.join(OUT, "results.json"), JSON.stringify(rows, null, 2));
}

if (!scorecardExists) {
  const header = "id,category,model,reviewer,score,acceptable,failure_tags,notes\n";
  const body = rows
    .map((row) => {
      const model = row.meta?.match(/BiRefNet-lite[^·]*/)?.[0]?.trim() ?? "";
      return `${row.id},${row.category ?? ""},${model},,,,,\n`;
    })
    .join("");
  await fs.writeFile(scorecardPath, header + body);
}

const ok = rows.filter((row) => row.ok).length;
const failed = rows.length - ok;
const times = rows.filter((row) => row.ok && row.seconds).map((row) => row.seconds);
const summary = {
  base: BASE,
  webgpu: device.webgpu,
  deviceNote: device.note,
  manifest: path.relative(OUT, MANIFEST),
  total: rows.length,
  ok,
  failed,
  medianSeconds: times.length
    ? [...times].sort((a, b) => a - b)[Math.floor(times.length / 2)]
    : null,
  results: "results.json",
  scorecard: "scorecard.csv",
};
await fs.writeFile(path.join(OUT, "summary.json"), JSON.stringify(summary, null, 2));
console.log("\n" + JSON.stringify(summary, null, 2));

await context.close();
if (failed > 0) process.exit(1);
