import { chromium } from "playwright";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const BASE = process.env.BASE_URL || "http://127.0.0.1:4173";
const BASE_DIR = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.resolve(BASE_DIR, "..", "out");
const SAMPLE =
  process.env.SAMPLE ||
  path.resolve(BASE_DIR, "..", "..", "benchmark", "spike", "public", "samples", "portrait-woman.jpg");
const PROFILE = process.env.PROFILE || path.join(os.tmpdir(), "bgcut-chrome-profile");
const TIMEOUT = Number(process.env.TIMEOUT || 300_000);
const MOBILE = process.env.MOBILE === "1";

try {
  await fs.access(SAMPLE);
} catch {
  console.error(
    `Test image not found: ${SAMPLE}\n` +
      "Set SAMPLE to a JPG/PNG/WebP with a clear subject (the benchmark sample is not committed).",
  );
  process.exit(1);
}

await fs.mkdir(OUT, { recursive: true });

const problems = [];
const timings = [];
const externalRequests = new Set();
const context = await chromium.launchPersistentContext(PROFILE, {
  headless: process.env.HEADLESS !== "false",
  viewport: MOBILE ? { width: 390, height: 844 } : { width: 1280, height: 1000 },
  deviceScaleFactor: MOBILE ? 3 : 1,
  isMobile: MOBILE,
  hasTouch: MOBILE,
  userAgent: MOBILE
    ? "Mozilla/5.0 (iPhone; CPU iPhone OS 26_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Mobile/15E148 Safari/604.1"
    : undefined,
  args: ["--enable-unsafe-webgpu", "--enable-features=Vulkan", "--use-angle=metal"],
});
const page = context.pages()[0] ?? (await context.newPage());

page.on("request", (request) => {
  const url = new URL(request.url());
  if (url.protocol.startsWith("http") && url.hostname !== "127.0.0.1") {
    externalRequests.add(url.origin);
  }
});

page.on("console", (message) => {
  const text = message.text();
  if (text.includes("[Transformers]")) return;
  if (text.startsWith("[bgcut]")) timings.push(text);
  if (message.type() === "error") problems.push(`console: ${text}`);
  console.log(`[browser:${message.type()}] ${text}`);
});
page.on("pageerror", (error) => {
  problems.push(`pageerror: ${error.message}`);
  console.error("[pageerror]", error);
});

function check(condition, label) {
  if (!condition) throw new Error(`Check failed: ${label}`);
  console.log(`  ok — ${label}`);
}

async function waitForResult(label) {
  try {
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
  } catch (error) {
    const state = await page.evaluate(() => ({
      progress: document.getElementById("progressText")?.textContent,
      percent: document.getElementById("progressPct")?.textContent,
      meta: document.getElementById("resultMeta")?.textContent,
      error: document.getElementById("errorText")?.textContent,
      errorHidden: document.getElementById("error")?.classList.contains("hidden"),
    }));
    console.error(`Timed out waiting for ${label}. UI state:`, JSON.stringify(state, null, 2));
    await page.screenshot({ path: path.join(OUT, `smoke-timeout-${label}.png`), fullPage: true });
    throw error;
  }

  const errorMessage = await page.evaluate(() => {
    const box = document.getElementById("error");
    if (!box || box.classList.contains("hidden")) return null;
    return document.getElementById("errorText")?.textContent ?? "unknown error";
  });
  if (errorMessage) throw new Error(`UI error (${label}): ${errorMessage}`);
}

const started = Date.now();
console.log("Opening", BASE);
await page.goto(BASE, { waitUntil: "domcontentloaded" });
await page.waitForFunction(
  () => {
    const note = document.getElementById("deviceNote")?.textContent ?? "";
    return note.length > 0 && !note.includes("Checking");
  },
  null,
  { timeout: 30_000 },
);

const device = await page.evaluate(async () => {
  const gpu = navigator.gpu;
  if (!gpu) return { webgpu: false, note: document.getElementById("deviceNote")?.textContent };
  const adapter = await gpu.requestAdapter();
  return {
    webgpu: Boolean(adapter),
    note: document.getElementById("deviceNote")?.textContent,
  };
});
console.log("Device:", JSON.stringify(device));

await page.screenshot({ path: path.join(OUT, "smoke-01-landing.png"), fullPage: true });

// Invalid file types show a friendly error and do not start inference.
const badFile = path.join(OUT, "not-an-image.txt");
await fs.writeFile(badFile, "this is not an image");
await page.setInputFiles("#file", badFile);
await page.waitForFunction(
  () => {
    const box = document.getElementById("error");
    return box !== null && !box.classList.contains("hidden");
  },
  null,
  { timeout: 5_000 },
);
const invalidFileError = await page.locator("#errorText").textContent();
check(Boolean(invalidFileError?.includes("JPG")), "invalid file types show an error");

console.log("Uploading", SAMPLE);
await page.setInputFiles("#file", SAMPLE);
await waitForResult("first");

const meta = await page.locator("#resultMeta").textContent();
const finalDeviceNote = await page.locator("#deviceNote").textContent();
const requestedMode = new URL(BASE).searchParams.get("mode");
const expectCpu = requestedMode === "cpu" || requestedMode === "wasm" || !device.webgpu;
const progressHidden = await page.locator("#progress").evaluate((el) => el.classList.contains("hidden"));
const errorHidden = await page.locator("#error").evaluate((el) => el.classList.contains("hidden"));
const downloadEnabled = await page.locator("#downloadPng").isEnabled();
const alpha = await page.evaluate(() => {
  const canvas = document.getElementById("cutoutCanvas");
  if (!(canvas instanceof HTMLCanvasElement)) return null;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  const { width, height } = canvas;
  const data = ctx.getImageData(0, 0, width, height).data;
  let transparent = 0;
  let opaque = 0;
  let partial = 0;
  const step = Math.max(1, Math.floor((width * height) / 40_000));
  let sampled = 0;
  for (let i = 0; i < data.length; i += 4 * step) {
    const a = data[i + 3];
    sampled++;
    if (a < 8) transparent++;
    else if (a > 247) opaque++;
    else partial++;
  }
  const cornerAlpha = [
    data[3],
    data[(width - 1) * 4 + 3],
    data[((height - 1) * width) * 4 + 3],
    data[(height * width - 1) * 4 + 3],
  ];
  return { width, height, transparent, opaque, partial, sampled, cornerAlpha };
});

console.log("Meta:", meta);
check(Boolean(meta && /\d+×\d+/.test(meta)), "result metadata shows dimensions and runtime");
check(meta.includes(expectCpu ? "CPU" : "WebGPU"), "result reports the expected runtime");
check(Boolean(finalDeviceNote?.includes("Model ready")), "device note reports the model is ready");
check(progressHidden, "progress panel is hidden after inference");
check(errorHidden, "the invalid-file error is cleared after a valid image");
check(downloadEnabled, "download is enabled after inference");
check(Boolean(alpha && alpha.width > 0), "cutout canvas has pixels");
await page.screenshot({ path: path.join(OUT, "smoke-02-result.png"), fullPage: true });

if (alpha) {
  console.log("Alpha:", JSON.stringify(alpha));
  check(alpha.transparent > alpha.sampled * 0.05, "cutout has transparent background pixels");
  check(alpha.opaque > alpha.sampled * 0.05, "cutout keeps opaque subject pixels");
  const transparentCorners = alpha.cornerAlpha.filter((value) => value < 8).length;
  check(transparentCorners >= 2, "at least two image corners are transparent");
}

await page.screenshot({ path: path.join(OUT, "smoke-02b-result.png"), fullPage: true });

// Compare slider and background controls.
await page.locator("#compare").fill("30");
const split = await page.locator("#previewWrap").evaluate((el) => el.style.getPropertyValue("--split"));
check(split === "30%", "compare slider updates the split");

await page.locator('[data-bg="#ffffff"]').click();
const whiteBg = await page
  .locator("#previewWrap")
  .evaluate((el) => getComputedStyle(el).backgroundColor);
check(whiteBg === "rgb(255, 255, 255)", "white background swatch applies");
await page.screenshot({ path: path.join(OUT, "smoke-03-white.png") });

await page.locator('[data-bg="transparent"]').click();
const transparentBg = await page
  .locator("#previewWrap")
  .evaluate((el) => el.classList.contains("checker"));
check(transparentBg, "transparent swatch restores the checkerboard");

// Download a transparent PNG.
const [download] = await Promise.all([
  page.waitForEvent("download", { timeout: 30_000 }),
  page.locator("#downloadPng").click(),
]);
const downloadPath = path.join(OUT, "smoke-cutout.png");
await download.saveAs(downloadPath);
const bytes = (await fs.stat(downloadPath)).size;
const suggested = download.suggestedFilename();
console.log("Download:", suggested, bytes, "bytes");
check(bytes > 10_000, "downloaded PNG is non-trivial");
check(suggested.endsWith("-bgcut.png"), "download filename looks right");

// Refine editor: erase a patch, undo it, then erase again and apply.
console.log("Checking the refine editor…");
await page.locator("#refine").click();
await page.waitForFunction(
  () => !document.getElementById("refineEditor")?.classList.contains("hidden"),
  null,
  { timeout: 5_000 },
);
// The preview is painted on the next animation frame; wait for real pixels
// before looking for an opaque point.
await page.waitForFunction(
  () => {
    const canvas = document.getElementById("refineCanvas");
    if (!(canvas instanceof HTMLCanvasElement) || canvas.width === 0) return false;
    const data = canvas.getContext("2d").getImageData(0, 0, canvas.width, canvas.height).data;
    for (let i = 3; i < data.length; i += 64) {
      if (data[i] > 245) return true;
    }
    return false;
  },
  null,
  { timeout: 5_000, polling: 100 },
);
const refinePoint = await page.evaluate(() => {
  const canvas = document.getElementById("refineCanvas");
  if (!(canvas instanceof HTMLCanvasElement)) return null;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  const data = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
  const rect = canvas.getBoundingClientRect();
  const cx = canvas.width / 2;
  const cy = canvas.height / 2;
  for (let radius = 0; radius < Math.min(canvas.width, canvas.height) / 2; radius += 6) {
    for (let angle = 0; angle < Math.PI * 2; angle += Math.PI / 16) {
      const x = Math.round(cx + Math.cos(angle) * radius);
      const y = Math.round(cy + Math.sin(angle) * radius);
      if (x < 2 || y < 2 || x >= canvas.width - 2 || y >= canvas.height - 2) continue;
      if (data[(y * canvas.width + x) * 4 + 3] > 245) {
        return {
          maskX: x,
          maskY: y,
          width: canvas.width,
          height: canvas.height,
          clientX: rect.left + (x / canvas.width) * rect.width,
          clientY: rect.top + (y / canvas.height) * rect.height,
        };
      }
    }
  }
  return null;
});
check(Boolean(refinePoint), "refine editor opens on an opaque cutout");

await page.locator("#brushErase").click();
await page.mouse.move(refinePoint.clientX, refinePoint.clientY);
await page.mouse.down();
await page.mouse.move(refinePoint.clientX + 24, refinePoint.clientY, { steps: 6 });
await page.mouse.up();
await page.waitForTimeout(250);
const refineAlpha = () =>
  page.evaluate(([x, y]) => {
    const canvas = document.getElementById("refineCanvas");
    return canvas.getContext("2d").getImageData(x, y, 1, 1).data[3];
  }, [refinePoint.maskX, refinePoint.maskY]);
check((await refineAlpha()) < 5, "erase brush clears the mask");

await page.locator("#undo").click();
await page.waitForTimeout(250);
check((await refineAlpha()) > 200, "undo restores the mask");

await page.mouse.move(refinePoint.clientX, refinePoint.clientY);
await page.mouse.down();
await page.mouse.move(refinePoint.clientX + 24, refinePoint.clientY, { steps: 6 });
await page.mouse.up();
await page.waitForTimeout(250);
await page.locator("#refineDone").click();
await page.waitForTimeout(400);
const refinedMeta = await page.locator("#resultMeta").textContent();
const refinedCutoutAlpha = await page.evaluate(([mx, my, mw, mh]) => {
  const canvas = document.getElementById("cutoutCanvas");
  const x = Math.round((mx / mw) * canvas.width);
  const y = Math.round((my / mh) * canvas.height);
  return canvas.getContext("2d").getImageData(x, y, 1, 1).data[3];
}, [refinePoint.maskX, refinePoint.maskY, refinePoint.width, refinePoint.height]);
check(Boolean(refinedMeta?.includes("refined")), "applying the edit marks the result as refined");
check(refinedCutoutAlpha < 5, "the applied mask is used by the cutout");
await page.screenshot({ path: path.join(OUT, "smoke-03b-refined.png"), fullPage: true });

// Optional warm second run: the model stays loaded across images.
let warmMeta = null;
if (process.env.REPEAT !== "1") {
  console.log("Running a warm second pass…");
  await page.locator("#reset").click();
  await page.setInputFiles("#file", SAMPLE);
  await waitForResult("warm");
  warmMeta = await page.locator("#resultMeta").textContent();
  console.log("Warm meta:", warmMeta);
  check(Boolean(warmMeta && /\d+×\d+/.test(warmMeta)), "warm second run produces a result");
  await page.screenshot({ path: path.join(OUT, "smoke-04-warm.png"), fullPage: true });
}

// Reset returns to the dropzone.
await page.locator("#reset").click();
const dropzoneVisible = await page.locator("#dropzone").isVisible();
const editorHidden = await page.locator("#editor").evaluate((el) => el.classList.contains("hidden"));
check(dropzoneVisible && editorHidden, "reset returns to the dropzone");

const summary = {
  ok: problems.length === 0,
  base: BASE,
  webgpu: device.webgpu,
  deviceNote: device.note,
  meta,
  warmMeta,
  finalDeviceNote,
  timings,
  invalidFileError,
  alpha,
  download: { suggested, bytes, path: downloadPath },
  externalOrigins: [...externalRequests].sort(),
  wallSeconds: ((Date.now() - started) / 1000).toFixed(1),
  problems,
};
await fs.writeFile(path.join(OUT, "smoke.json"), JSON.stringify(summary, null, 2));
console.log("\n" + JSON.stringify(summary, null, 2));

await context.close();
if (problems.length > 0) process.exit(1);
