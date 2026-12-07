import "./style.css";
import { InferenceClient, chooseModes } from "./inference/client";
import {
  canvasToBlob,
  composeCutout,
  downloadBlob,
  loadImageFile,
  withBackground,
  type LoadedImage,
} from "./lib/image";
import { MODELS, type Mode } from "./lib/model";

const $ = <T extends HTMLElement = HTMLElement>(id: string): T =>
  document.getElementById(id) as T;

const dropzone = $<HTMLDivElement>("dropzone");
const fileInput = $<HTMLInputElement>("file");
const editor = $<HTMLDivElement>("editor");
const previewWrap = $<HTMLDivElement>("previewWrap");
const originalCanvas = $<HTMLCanvasElement>("originalCanvas");
const cutoutCanvas = $<HTMLCanvasElement>("cutoutCanvas");
const compare = $<HTMLInputElement>("compare");
const resultMeta = $<HTMLParagraphElement>("resultMeta");
const progress = $<HTMLDivElement>("progress");
const progressText = $<HTMLSpanElement>("progressText");
const progressPct = $<HTMLSpanElement>("progressPct");
const progressBar = $<HTMLDivElement>("progressBar");
const progressNote = $<HTMLParagraphElement>("progressNote");
const errorBox = $<HTMLDivElement>("error");
const errorText = $<HTMLParagraphElement>("errorText");
const retryButton = $<HTMLButtonElement>("retry");
const resetButton = $<HTMLButtonElement>("reset");
const downloadPng = $<HTMLButtonElement>("downloadPng");
const downloadWebp = $<HTMLButtonElement>("downloadWebp");
const bgColor = $<HTMLInputElement>("bgColor");
const deviceNote = $<HTMLDivElement>("deviceNote");
const customSwatch = document.querySelector<HTMLElement>(".swatch.custom");

type CurrentResult = {
  image: LoadedImage;
  cutout: HTMLCanvasElement;
  mode: Mode;
  ms: number;
};

let client: InferenceClient | null = null;
let modes: Mode[] | null = null;
let modesPromise: Promise<Mode[]> | null = null;
let activeImage: LoadedImage | null = null;
let current: CurrentResult | null = null;
let pendingFile: File | null = null;
let busy = false;
let background: string | null = null;

const MAX_BYTES = 20 * 1024 * 1024;
const ALLOWED_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);

function updateDeviceNote(plan: Mode[]) {
  deviceNote.classList.remove("good", "slow");

  const requested = new URLSearchParams(location.search).get("mode");
  if (requested === "cpu" || requested === "wasm") {
    deviceNote.classList.add("slow");
    deviceNote.textContent = "CPU mode selected. Slower, but works on any browser.";
    return;
  }
  if (requested === "fast") {
    deviceNote.classList.add("good");
    deviceNote.textContent = "Fast mode selected — the 512 px model.";
    return;
  }

  switch (plan[0]) {
    case "1024-webgpu":
      deviceNote.classList.add("good");
      deviceNote.textContent = "WebGPU found — full 1024 px model, best quality.";
      break;
    case "512-webgpu":
      deviceNote.classList.add("good");
      deviceNote.textContent = "WebGPU found — fast 512 px model for this device.";
      break;
    case "512-wasm":
      deviceNote.classList.add("slow");
      deviceNote.textContent =
        "No WebGPU — using the CPU fallback. It works, but it is slower and softer on fine edges.";
      break;
  }
}

async function getModes(): Promise<Mode[]> {
  if (modes) return modes;
  if (!modesPromise) {
    modesPromise = chooseModes().then((plan) => {
      modes = plan;
      updateDeviceNote(plan);
      return plan;
    });
  }
  return modesPromise;
}

function getClient(): InferenceClient {
  if (!client) {
    client = new InferenceClient((status) => {
      if (status.phase === "download") {
        showProgress(status.message, status.progress);
      } else {
        showProgress(status.message);
      }
    });
  }
  return client;
}

function showProgress(text: string, percent?: number, note?: string) {
  progress.classList.remove("hidden");
  progressText.textContent = text;
  progressPct.textContent = typeof percent === "number" ? `${Math.round(percent)}%` : "";
  progressBar.style.width = typeof percent === "number" ? `${percent}%` : "";
  progress.classList.toggle("indeterminate", typeof percent !== "number");
  if (note) progressNote.textContent = note;
}

function hideProgress() {
  progress.classList.add("hidden");
  progress.classList.remove("indeterminate");
  progressBar.style.width = "0";
}

function showError(message: string) {
  errorText.textContent = message;
  errorBox.classList.remove("hidden");
  hideProgress();
}

function hideError() {
  errorBox.classList.add("hidden");
}

function friendlyError(error: unknown): string {
  const message = error instanceof Error ? error.message : String(error);
  const lower = message.toLowerCase();

  if (lower.includes("bad_alloc") || lower.includes("out of memory") || lower.includes("memory")) {
    return "This device ran out of memory while removing the background. Try a smaller image, close other tabs, and retry.";
  }
  if (lower.includes("device lost") || lower.includes("webgpu") || lower.includes("storage buffer")) {
    return "The browser GPU stopped unexpectedly. Retry to use the CPU fallback.";
  }
  if (lower.includes("fetch") || lower.includes("network") || lower.includes("load failed")) {
    return "The model could not be downloaded. Check your connection and try again.";
  }
  return message || "Something went wrong. Your image was not uploaded.";
}

function syncBusy() {
  downloadPng.disabled = busy || !current;
  downloadWebp.disabled = busy || !current;
  resetButton.disabled = busy;
  fileInput.disabled = busy;
  dropzone.setAttribute("aria-disabled", String(busy));
  dropzone.classList.toggle("busy", busy);
}

function releaseCanvases() {
  for (const canvas of [originalCanvas, cutoutCanvas]) {
    canvas.width = 0;
    canvas.height = 0;
  }
  if (activeImage) {
    activeImage.canvas.width = 0;
    activeImage.canvas.height = 0;
  }
  if (current) {
    current.cutout.width = 0;
    current.cutout.height = 0;
  }
}

function setActiveImage(image: LoadedImage) {
  releaseCanvases();
  activeImage = image;
  current = null;

  originalCanvas.width = image.canvas.width;
  originalCanvas.height = image.canvas.height;
  const originalCtx = originalCanvas.getContext("2d");
  originalCtx?.drawImage(image.canvas, 0, 0);

  cutoutCanvas.width = image.canvas.width;
  cutoutCanvas.height = image.canvas.height;
  cutoutCanvas.getContext("2d")?.clearRect(0, 0, cutoutCanvas.width, cutoutCanvas.height);

  previewWrap.style.setProperty("--aspect", `${image.canvas.width} / ${image.canvas.height}`);
  previewWrap.style.setProperty("--ratio", String(image.canvas.width / image.canvas.height));
  updateSplit(50);
  setBackground(null);
  resultMeta.textContent = "";

  editor.classList.remove("hidden");
  dropzone.classList.add("hidden");
  syncBusy();
}

function updateSplit(value: number) {
  const percent = Math.max(0, Math.min(100, value));
  previewWrap.style.setProperty("--split", `${percent}%`);
  compare.value = String(percent);
}

function setBackground(value: string | null) {
  background = value;
  previewWrap.style.backgroundColor = value ?? "";
  previewWrap.classList.toggle("checker", value === null);

  for (const button of document.querySelectorAll<HTMLButtonElement>("[data-bg]")) {
    const preset = button.dataset.bg;
    const active = preset === "transparent" ? value === null : preset === value;
    button.classList.toggle("active", active);
  }

  customSwatch?.classList.toggle(
    "active",
    value !== null && value !== "#ffffff" && value !== "#111111",
  );
}

async function runInference(image: LoadedImage) {
  hideError();
  showProgress("Preparing the model…");

  const plan = await getModes();
  const result = await getClient().run(image.imageData, plan, (failed, error, next) => {
    console.warn(`[bgcut] ${failed} failed, retrying with ${next}`, error);
    showProgress(
      `Switching to ${MODELS[next].label}…`,
      undefined,
      "The first model could not run here. The fallback is smaller and slower, but still runs on your device.",
    );
  });

  const cutout = composeCutout(image.canvas, result.mask, result.width, result.height);
  cutoutCanvas.width = cutout.width;
  cutoutCanvas.height = cutout.height;
  cutoutCanvas.getContext("2d")?.drawImage(cutout, 0, 0);

  current = { image, cutout, mode: result.mode, ms: result.ms };
  const runtime = result.mode.endsWith("wasm") ? "CPU" : "WebGPU";
  console.info(
    `[bgcut] ${MODELS[result.mode].label}: preprocess ${result.preprocessMs} ms, model ${result.modelMs} ms, total ${result.ms} ms`,
  );
  resultMeta.textContent = `${image.canvas.width}×${image.canvas.height} · ${(
    result.ms / 1000
  ).toFixed(1)} s · ${MODELS[result.mode].label} · ${runtime}`;

  hideProgress();
}

async function handleFile(file: File) {
  if (busy) return;

  if (!ALLOWED_TYPES.has(file.type)) {
    showError("Choose a JPG, PNG, or WebP image.");
    return;
  }
  if (file.size > MAX_BYTES) {
    showError("That image is larger than 20 MB. Try a smaller one.");
    return;
  }

  pendingFile = file;
  busy = true;
  syncBusy();
  hideError();
  showProgress("Reading the image…");

  try {
    const image = await loadImageFile(file);
    setActiveImage(image);
    await runInference(image);
    editor.scrollIntoView({ behavior: "smooth", block: "nearest" });
  } catch (error) {
    console.error(error);
    showError(friendlyError(error));
  } finally {
    busy = false;
    syncBusy();
  }
}

async function retry() {
  if (busy) return;

  client?.dispose();
  client = null;

  if (activeImage) {
    busy = true;
    syncBusy();
    hideError();
    try {
      await runInference(activeImage);
    } catch (error) {
      console.error(error);
      showError(friendlyError(error));
    } finally {
      busy = false;
      syncBusy();
    }
    return;
  }

  if (pendingFile) await handleFile(pendingFile);
}

function reset() {
  if (busy) return;

  releaseCanvases();
  activeImage = null;
  current = null;
  pendingFile = null;
  background = null;

  editor.classList.add("hidden");
  dropzone.classList.remove("hidden");
  hideProgress();
  hideError();
  resultMeta.textContent = "";
  fileInput.value = "";
  setBackground(null);
  updateSplit(50);
  syncBusy();
  dropzone.focus();
}

async function download(format: "png" | "webp") {
  if (!current || busy) return;

  downloadPng.disabled = true;
  downloadWebp.disabled = true;

  try {
    const source = background
      ? withBackground(current.cutout, background)
      : current.cutout;
    const type = format === "png" ? "image/png" : "image/webp";
    const blob = await canvasToBlob(source, type);
    downloadBlob(blob, `${current.image.name}-bgcut.${format}`);
  } catch (error) {
    showError(friendlyError(error));
  } finally {
    syncBusy();
  }
}

function hasFiles(event: DragEvent): boolean {
  return Array.from(event.dataTransfer?.types ?? []).includes("Files");
}

let dragDepth = 0;

window.addEventListener("dragenter", (event) => {
  if (!hasFiles(event)) return;
  event.preventDefault();
  dragDepth++;
  document.body.classList.add("dragging");
});

window.addEventListener("dragover", (event) => {
  if (!hasFiles(event)) return;
  event.preventDefault();
});

window.addEventListener("dragleave", (event) => {
  if (!hasFiles(event)) return;
  dragDepth = Math.max(0, dragDepth - 1);
  if (dragDepth === 0) document.body.classList.remove("dragging");
});

window.addEventListener("drop", (event) => {
  if (!hasFiles(event)) return;
  event.preventDefault();
  dragDepth = 0;
  document.body.classList.remove("dragging");
  const file = event.dataTransfer?.files?.[0];
  if (file) void handleFile(file);
});

window.addEventListener("paste", (event) => {
  const item = Array.from(event.clipboardData?.items ?? []).find(
    (entry) => entry.kind === "file" && entry.type.startsWith("image/"),
  );
  const file = item?.getAsFile() ?? event.clipboardData?.files?.[0];
  if (file) {
    event.preventDefault();
    void handleFile(file);
  }
});

dropzone.addEventListener("click", () => {
  if (!busy) fileInput.click();
});

dropzone.addEventListener("keydown", (event) => {
  if (event.key === "Enter" || event.key === " ") {
    event.preventDefault();
    if (!busy) fileInput.click();
  }
});

fileInput.addEventListener("change", () => {
  const file = fileInput.files?.[0];
  fileInput.value = "";
  if (file) void handleFile(file);
});

for (const button of document.querySelectorAll<HTMLButtonElement>("[data-bg]")) {
  button.addEventListener("click", () => {
    const preset = button.dataset.bg;
    setBackground(preset === "transparent" ? null : (preset ?? null));
  });
}

bgColor.addEventListener("input", () => setBackground(bgColor.value));

compare.addEventListener("input", () => updateSplit(Number(compare.value)));

previewWrap.addEventListener("pointerdown", (event) => {
  if ((event.target as HTMLElement).closest("input")) return;
  previewWrap.setPointerCapture(event.pointerId);
  moveSplitToPointer(event);
});

previewWrap.addEventListener("pointermove", (event) => {
  if (!previewWrap.hasPointerCapture(event.pointerId)) return;
  moveSplitToPointer(event);
});

previewWrap.addEventListener("pointerup", (event) => {
  if (previewWrap.hasPointerCapture(event.pointerId)) {
    previewWrap.releasePointerCapture(event.pointerId);
  }
});

function moveSplitToPointer(event: PointerEvent) {
  const rect = previewWrap.getBoundingClientRect();
  if (rect.width === 0) return;
  updateSplit(((event.clientX - rect.left) / rect.width) * 100);
}

resetButton.addEventListener("click", reset);
retryButton.addEventListener("click", () => void retry());
downloadPng.addEventListener("click", () => void download("png"));
downloadWebp.addEventListener("click", () => void download("webp"));

syncBusy();
void getModes().catch((error) => {
  console.error(error);
  deviceNote.classList.add("slow");
  deviceNote.textContent = "Could not inspect this browser. The CPU fallback will still work.";
});
