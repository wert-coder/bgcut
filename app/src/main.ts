import "./style.css";
import { InferenceClient, chooseModes } from "./inference/client";
import {
  canvasToBlob,
  cloneCanvas,
  composeCutoutFromMask,
  downloadBlob,
  loadImageFile,
  maskToCanvas,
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
const progressNoteDefault = progressNote.textContent?.trim() ?? "";
const errorBox = $<HTMLDivElement>("error");
const errorText = $<HTMLParagraphElement>("errorText");
const reloadNotice = $<HTMLDivElement>("reloadNotice");
const reloadText = $<HTMLParagraphElement>("reloadText");
const dismissReload = $<HTMLButtonElement>("dismissReload");
const retryButton = $<HTMLButtonElement>("retry");
const resetButton = $<HTMLButtonElement>("reset");
const downloadPng = $<HTMLButtonElement>("downloadPng");
const downloadWebp = $<HTMLButtonElement>("downloadWebp");
const bgColor = $<HTMLInputElement>("bgColor");
const deviceNote = $<HTMLDivElement>("deviceNote");
const customSwatch = document.querySelector<HTMLElement>(".swatch.custom");
const refineButton = $<HTMLButtonElement>("refine");
const refineModal = $<HTMLDivElement>("refineEditor");
const refineStage = $<HTMLDivElement>("refineStage");
const refineFrame = $<HTMLDivElement>("refineFrame");
const refineCanvas = $<HTMLCanvasElement>("refineCanvas");
const brushCursor = $<HTMLDivElement>("brushCursor");
const loupe = $<HTMLCanvasElement>("loupe");
const brushKeep = $<HTMLButtonElement>("brushKeep");
const brushErase = $<HTMLButtonElement>("brushErase");
const brushSize = $<HTMLInputElement>("brushSize");
const undoButton = $<HTMLButtonElement>("undo");
const redoButton = $<HTMLButtonElement>("redo");
const resetMaskButton = $<HTMLButtonElement>("resetMask");
const refineDone = $<HTMLButtonElement>("refineDone");
const refineCancel = $<HTMLButtonElement>("refineCancel");

type CurrentResult = {
  image: LoadedImage;
  cutout: HTMLCanvasElement;
  mask: HTMLCanvasElement;
  baseMask: HTMLCanvasElement;
  refined: boolean;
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
let preloadState: "idle" | "loading" | "ready" | "failed" = "idle";
let deviceNoteBase = "";
// Set when the last file was rejected before decoding, so "Try again" opens
// the picker instead of re-running inference on the image already on screen.
let retryPickFile = false;

type BrushMode = "keep" | "erase";
type BrushPoint = { x: number; y: number };
type BrushStroke = {
  mode: BrushMode;
  radius: number;
  points: BrushPoint[];
};

let refineOpen = false;
let refineImage: LoadedImage | null = null;
let refineBase: HTMLCanvasElement | null = null;
let refineStart: HTMLCanvasElement | null = null;
let refineMask: HTMLCanvasElement | null = null;
let refineStrokes: BrushStroke[] = [];
let refineHistory = -1;
let refineActive: BrushStroke | null = null;
let refineWasRefined = false;
let refineResetToBase = false;
let refinePointerId: number | null = null;
let refineLastPoint: BrushPoint | null = null;
let refineLastPointer: { clientX: number; clientY: number; pointerType: string } | null = null;
let refineBrushMode: BrushMode = "keep";
let refineBrushRadius = 44;
let refineRenderQueued = false;
let refineDirty = false;
let refineReturnFocus: HTMLElement | null = null;

const MAX_BYTES = 20 * 1024 * 1024;
// `image/jpg` is non-standard but some Android file managers still report it.
const ALLOWED_TYPES = new Set(["image/jpeg", "image/jpg", "image/png", "image/webp"]);
const ALLOWED_EXTENSIONS = new Set(["jpg", "jpeg", "png", "webp"]);

/**
 * Some apps and file managers hand over a file with an empty MIME type even
 * though it is a normal JPEG or PNG. Accept those when the extension is known;
 * the decoder still validates the actual bytes.
 */
function isAllowedImage(file: File): boolean {
  if (ALLOWED_TYPES.has(file.type)) return true;
  if (file.type) return false;
  const extension = file.name.split(".").pop()?.toLowerCase() ?? "";
  return ALLOWED_EXTENSIONS.has(extension);
}

/**
 * A tab killed during model loading reloads as a fresh page, so the UI cannot
 * report it. Leave a marker that survives the reload and clear it only when the
 * load finishes or fails in a handled way.
 */
const LOAD_MARKER = "bgcut:model-load";

type LoadMarker = { at: number; mode: Mode };

function markModelLoad(mode: Mode) {
  try {
    sessionStorage.setItem(LOAD_MARKER, JSON.stringify({ at: Date.now(), mode }));
  } catch {
    // Storage can be unavailable in private mode; the notice is best-effort.
  }
}

function clearModelLoad() {
  try {
    sessionStorage.removeItem(LOAD_MARKER);
  } catch {
    // Ignore.
  }
}

function takeInterruptedLoad(): LoadMarker | null {
  try {
    const raw = sessionStorage.getItem(LOAD_MARKER);
    if (!raw) return null;
    sessionStorage.removeItem(LOAD_MARKER);

    const parsed = JSON.parse(raw) as Partial<LoadMarker>;
    if (typeof parsed.at !== "number" || typeof parsed.mode !== "string") return null;
    if (!Object.prototype.hasOwnProperty.call(MODELS, parsed.mode)) return null;
    if (Date.now() - parsed.at > 5 * 60_000) return null;
    return { at: parsed.at, mode: parsed.mode as Mode };
  } catch {
    return null;
  }
}

function showInterruptedLoadNotice() {
  const marker = takeInterruptedLoad();
  if (!marker) return;

  reloadText.textContent =
    `The browser reloaded while preparing the ${MODELS[marker.mode].label}. ` +
    "On phones this usually means the page ran low on memory. Try again, close other tabs, " +
    "and use a smaller image. If it keeps happening, reload with ?mode=fast.";
  reloadNotice.classList.remove("hidden");
}

function updateDeviceNote(plan: Mode[]) {
  deviceNote.classList.remove("good", "slow", "loading");

  const requested = new URLSearchParams(location.search).get("mode");
  let text: string;
  let tone: "good" | "slow" | null = null;

  if (requested === "cpu" || requested === "wasm") {
    tone = "slow";
    text = "CPU mode selected. Slower, but works on any browser.";
  } else if (requested === "fast") {
    tone = "good";
    text = "Fast mode selected — the 512 px model.";
  } else {
    switch (plan[0]) {
      case "1024-webgpu":
        tone = "good";
        text = "WebGPU found — full 1024 px model, best quality.";
        break;
      case "512-webgpu":
        tone = "good";
        text = "WebGPU found — fast 512 px model for this device.";
        break;
      case "512-wasm":
        tone = "slow";
        text = /Firefox\//.test(navigator.userAgent)
          ? "Firefox WebGPU isn't supported by the model runtime yet — using the CPU fallback. It is slower and softer on fine edges."
          : "No WebGPU — using the CPU fallback. It works, but it is slower and softer on fine edges.";
        break;
      default:
        text = "Checking what this browser can do…";
    }
  }

  deviceNote.textContent = text;
  if (tone) deviceNote.classList.add(tone);
  deviceNoteBase = text;
}

function setDeviceNoteSuffix(suffix: string) {
  deviceNote.textContent = deviceNoteBase ? `${deviceNoteBase} · ${suffix}` : suffix;
}

function startPreload(plan: Mode[]) {
  if (preloadState !== "idle") return;
  preloadState = "loading";
  markModelLoad(plan[0]);
  deviceNote.classList.add("loading");
  setDeviceNoteSuffix("Preparing model…");

  getClient()
    .prepare(plan, (failed, error, next) => {
      console.warn(`[bgcut] preload: ${failed} failed, retrying with ${next}`, error);
      markModelLoad(next);
      setDeviceNoteSuffix(`Switching to ${MODELS[next].label}…`);
    })
    .then((mode) => {
      preloadState = "ready";
      clearModelLoad();
      deviceNote.classList.remove("loading");
      setDeviceNoteSuffix("Model ready.");
      console.info(`[bgcut] preloaded ${MODELS[mode].label}`);
    })
    .catch((error) => {
      preloadState = "failed";
      clearModelLoad();
      deviceNote.classList.remove("loading");
      if (!busy) setDeviceNoteSuffix("Model will load when you add an image.");
      console.warn("[bgcut] model preload failed", error);
    });
}

function preloadOnIntent() {
  if (preloadState !== "idle") return;
  void getModes()
    .then((plan) => startPreload(plan))
    .catch(() => {});
}

/**
 * Auto-preload only on a desktop-sized device with a usable connection. Mobile
 * and slow/save-data connections wait until a photo is chosen so we do not spend
 * 98–192 MB of someone's data — or start a download while the phone's file picker
 * is open — before they pick an image.
 */
function canAutoPreload(plan: Mode[]): boolean {
  if (plan[0].endsWith("wasm")) return false;

  const connection = (
    navigator as Navigator & {
      connection?: { saveData?: boolean; effectiveType?: string };
    }
  ).connection;
  if (connection?.saveData) return false;
  if (connection?.effectiveType && ["slow-2g", "2g", "3g"].includes(connection.effectiveType)) {
    return false;
  }

  const ua = navigator.userAgent;
  const iPadDesktopMode = /Macintosh/i.test(ua) && navigator.maxTouchPoints > 1;
  const mobile = iPadDesktopMode || /Android|iPhone|iPad|iPod|Mobile/i.test(ua);
  return !mobile;
}

function schedulePreload(plan: Mode[]) {
  const forced = new URLSearchParams(location.search).get("preload") === "1";
  if (!forced && !canAutoPreload(plan)) return;

  const start = () => {
    if (document.visibilityState === "visible") startPreload(plan);
    else {
      document.addEventListener(
        "visibilitychange",
        () => {
          if (document.visibilityState === "visible") startPreload(plan);
        },
        { once: true },
      );
    }
  };

  const idle = (
    window as Window & {
      requestIdleCallback?: (callback: () => void, options?: { timeout: number }) => number;
    }
  ).requestIdleCallback;

  if (idle) idle(start, { timeout: 1_200 });
  else setTimeout(start, 600);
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
      if (busy) {
        if (status.phase === "download") {
          showProgress(status.message, status.progress);
        } else {
          showProgress(status.message);
        }
        return;
      }
      if (preloadState === "loading") {
        setDeviceNoteSuffix(status.message);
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
  // Status updates must not erase an explanation set during this run (for
  // example, why a fallback model was chosen). The note is reset explicitly
  // when a new run starts.
  if (typeof note === "string") progressNote.textContent = note;
}

function resetProgressNote() {
  progressNote.textContent = preloadState === "ready" ? "" : progressNoteDefault;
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
  refineButton.disabled = busy || !current;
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
    current.mask.width = 0;
    current.mask.height = 0;
    current.baseMask.width = 0;
    current.baseMask.height = 0;
  }
}

function setActiveImage(image: LoadedImage) {
  releaseCanvases();
  activeImage = image;
  current = null;

  const source = image.canvas;
  const width = source.width;
  const height = source.height;

  originalCanvas.width = width;
  originalCanvas.height = height;
  originalCanvas.getContext("2d")?.drawImage(source, 0, 0);

  // The visible original becomes the only full-resolution copy. Inference,
  // the refine editor, and exports all read from it, so there is no reason to
  // keep both the decoded canvas and the display canvas alive.
  if (source !== originalCanvas) {
    source.width = 0;
    source.height = 0;
    image.canvas = originalCanvas;
  }

  cutoutCanvas.width = width;
  cutoutCanvas.height = height;

  previewWrap.style.setProperty("--aspect", `${width} / ${height}`);
  previewWrap.style.setProperty("--ratio", String(width / height));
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

function updateResultMeta() {
  if (!current) {
    resultMeta.textContent = "";
    return;
  }

  const runtime = current.mode.endsWith("wasm") ? "CPU" : "WebGPU";
  const refined = current.refined ? " · refined" : "";
  resultMeta.textContent =
    `${current.image.canvas.width}×${current.image.canvas.height} · ` +
    `${(current.ms / 1000).toFixed(1)} s · ${MODELS[current.mode].label} · ${runtime}${refined}`;
}

function setBrushMode(mode: BrushMode) {
  refineBrushMode = mode;
  brushKeep.classList.toggle("primary", mode === "keep");
  brushKeep.classList.toggle("secondary", mode !== "keep");
  brushKeep.setAttribute("aria-pressed", String(mode === "keep"));
  brushErase.classList.toggle("primary", mode === "erase");
  brushErase.classList.toggle("secondary", mode !== "erase");
  brushErase.setAttribute("aria-pressed", String(mode === "erase"));
}

function updateRefineHistoryButtons() {
  undoButton.disabled = refineHistory < 0;
  redoButton.disabled = refineHistory >= refineStrokes.length - 1;
}

function stampBrush(
  mask: HTMLCanvasElement,
  mode: BrushMode,
  radius: number,
  x: number,
  y: number,
) {
  const ctx = mask.getContext("2d");
  if (!ctx) return;

  const r = Math.max(1, radius);
  ctx.globalCompositeOperation = mode === "keep" ? "source-over" : "destination-out";

  if (r < 2) {
    ctx.fillStyle = "rgba(255, 255, 255, 1)";
  } else {
    const gradient = ctx.createRadialGradient(x, y, r * 0.6, x, y, r);
    gradient.addColorStop(0, "rgba(255, 255, 255, 1)");
    gradient.addColorStop(1, "rgba(255, 255, 255, 0)");
    ctx.fillStyle = gradient;
  }

  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalCompositeOperation = "source-over";
}

function paintBrushSegment(
  mask: HTMLCanvasElement,
  stroke: BrushStroke,
  from: BrushPoint,
  to: BrushPoint,
) {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const distance = Math.hypot(dx, dy);
  const spacing = Math.max(1, stroke.radius * 0.18);
  const steps = Math.max(1, Math.ceil(distance / spacing));

  for (let i = 1; i <= steps; i++) {
    const t = i / steps;
    stampBrush(mask, stroke.mode, stroke.radius, from.x + dx * t, from.y + dy * t);
  }
}

function queueRefineRender() {
  if (refineRenderQueued) return;
  refineRenderQueued = true;
  requestAnimationFrame(() => {
    refineRenderQueued = false;
    renderRefinePreview();
    if (refineLastPointer) updateLoupe(refineLastPointer);
  });
}

function renderRefinePreview() {
  if (!refineMask || !refineImage) return;

  const width = refineMask.width;
  const height = refineMask.height;
  if (refineCanvas.width !== width || refineCanvas.height !== height) {
    refineCanvas.width = width;
    refineCanvas.height = height;
  }

  const ctx = refineCanvas.getContext("2d");
  if (!ctx) return;

  ctx.globalCompositeOperation = "source-over";
  ctx.clearRect(0, 0, width, height);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(refineImage.canvas, 0, 0, width, height);
  ctx.globalCompositeOperation = "destination-in";
  ctx.drawImage(refineMask, 0, 0);
  ctx.globalCompositeOperation = "source-over";
}

function replayRefine() {
  if (!refineMask || !refineStart) return;

  const ctx = refineMask.getContext("2d");
  if (!ctx) return;

  ctx.globalCompositeOperation = "source-over";
  ctx.clearRect(0, 0, refineMask.width, refineMask.height);
  ctx.drawImage(refineStart, 0, 0);

  for (let i = 0; i <= refineHistory; i++) {
    const stroke = refineStrokes[i];
    if (!stroke || stroke.points.length === 0) continue;

    stampBrush(refineMask, stroke.mode, stroke.radius, stroke.points[0].x, stroke.points[0].y);
    for (let j = 1; j < stroke.points.length; j++) {
      paintBrushSegment(refineMask, stroke, stroke.points[j - 1], stroke.points[j]);
    }
  }

  updateRefineHistoryButtons();
  queueRefineRender();
}

function refinePoint(event: PointerEvent): BrushPoint {
  const rect = refineCanvas.getBoundingClientRect();
  const width = refineMask?.width ?? 1;
  const height = refineMask?.height ?? 1;
  const x = ((event.clientX - rect.left) / Math.max(1, rect.width)) * width;
  const y = ((event.clientY - rect.top) / Math.max(1, rect.height)) * height;
  return {
    x: Math.max(0, Math.min(width, x)),
    y: Math.max(0, Math.min(height, y)),
  };
}

function updateBrushCursor(position: { clientX: number; clientY: number; pointerType: string }) {
  if (!refineOpen || position.pointerType === "touch") {
    brushCursor.classList.add("hidden");
    return;
  }

  const rect = refineCanvas.getBoundingClientRect();
  const diameterX =
    refineBrushRadius * 2 * (rect.width / Math.max(1, refineCanvas.width));
  const diameterY =
    refineBrushRadius * 2 * (rect.height / Math.max(1, refineCanvas.height));
  brushCursor.style.width = `${diameterX}px`;
  brushCursor.style.height = `${diameterY}px`;
  brushCursor.style.left = `${position.clientX - rect.left}px`;
  brushCursor.style.top = `${position.clientY - rect.top}px`;
  brushCursor.classList.remove("hidden");
}

function updateLoupe(position: { clientX: number; clientY: number; pointerType: string }) {
  if (
    !refineOpen ||
    !refineMask ||
    position.pointerType !== "touch" ||
    !refineActive
  ) {
    loupe.classList.add("hidden");
    return;
  }

  const rect = refineCanvas.getBoundingClientRect();
  if (rect.width === 0 || rect.height === 0) return;

  const canvasWidth = Math.max(1, refineCanvas.width);
  const canvasHeight = Math.max(1, refineCanvas.height);
  const scaleX = rect.width / canvasWidth;
  const scaleY = rect.height / canvasHeight;

  // The mask canvas is square but the photo can have any aspect, so the
  // loupe works in screen space: show a square region as displayed, with the
  // point under the finger at its centre. Both axis scales are needed so the
  // magnified image and the brush shape stay true at every aspect ratio.
  const brushScreenX = refineBrushRadius * 2 * scaleX;
  const brushScreenY = refineBrushRadius * 2 * scaleY;
  const screenSize = Math.max(96, Math.max(brushScreenX, brushScreenY) * 2.2);
  const loupeScale = loupe.width / screenSize;
  const offsetX = (position.clientX - rect.left - screenSize / 2) * loupeScale;
  const offsetY = (position.clientY - rect.top - screenSize / 2) * loupeScale;

  const ctx = loupe.getContext("2d");
  if (!ctx) return;

  ctx.clearRect(0, 0, loupe.width, loupe.height);
  ctx.imageSmoothingEnabled = true;

  // Draw the whole canvas, offset so the finger is centred. The destination
  // may extend past the loupe near an edge; the browser clips that correctly,
  // while an out-of-bounds source rectangle would be clamped and shift.
  ctx.drawImage(
    refineCanvas,
    0,
    0,
    canvasWidth,
    canvasHeight,
    -offsetX,
    -offsetY,
    rect.width * loupeScale,
    rect.height * loupeScale,
  );

  const brushRx = refineBrushRadius * scaleX * loupeScale;
  const brushRy = refineBrushRadius * scaleY * loupeScale;
  ctx.lineWidth = 4;
  ctx.strokeStyle = "rgba(20, 21, 15, 0.9)";
  ctx.beginPath();
  ctx.ellipse(loupe.width / 2, loupe.height / 2, brushRx, brushRy, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.lineWidth = 2;
  ctx.strokeStyle = "rgba(255, 255, 255, 0.95)";
  ctx.beginPath();
  ctx.ellipse(loupe.width / 2, loupe.height / 2, brushRx, brushRy, 0, 0, Math.PI * 2);
  ctx.stroke();

  loupe.classList.remove("hidden");
  const size = 140;
  const margin = 10;
  let left = position.clientX - size / 2;
  let top = position.clientY - size - 44;
  if (top < margin) top = position.clientY + 44;
  left = Math.max(margin, Math.min(window.innerWidth - size - margin, left));
  top = Math.max(margin, Math.min(window.innerHeight - size - margin, top));
  loupe.style.left = `${left}px`;
  loupe.style.top = `${top}px`;
}

function fitRefineFrame() {
  if (!refineOpen || !refineImage) return;

  const rect = refineStage.getBoundingClientRect();
  const ratio = refineImage.canvas.width / refineImage.canvas.height;
  const availableWidth = Math.max(1, rect.width - 16);
  const availableHeight = Math.max(1, rect.height - 16);
  const width = Math.min(availableWidth, availableHeight * ratio);
  const height = width / ratio;

  refineFrame.style.width = `${Math.floor(width)}px`;
  refineFrame.style.height = `${Math.floor(height)}px`;
}

function setPageInert(value: boolean) {
  for (const region of document.querySelectorAll<HTMLElement>(
    ".skip-link, .site-header, main, .site-footer",
  )) {
    region.inert = value;
  }
}

function openRefine() {
  if (!current || busy || refineOpen) return;

  refineImage = current.image;
  refineBase = current.baseMask;
  refineStart = cloneCanvas(current.mask);
  refineMask = cloneCanvas(current.mask);
  refineStrokes = [];
  refineHistory = -1;
  refineActive = null;
  refinePointerId = null;
  refineLastPoint = null;
  refineLastPointer = null;
  refineDirty = false;
  refineWasRefined = current.refined;
  refineResetToBase = false;
  refineReturnFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;

  refineCanvas.width = refineMask.width;
  refineCanvas.height = refineMask.height;
  refineBrushRadius = Math.max(
    18,
    Math.round(Math.min(refineMask.width, refineMask.height) * 0.06),
  );
  brushSize.value = String(refineBrushRadius);

  setBrushMode("keep");
  updateRefineHistoryButtons();
  refineModal.classList.remove("hidden");
  setPageInert(true);
  document.body.classList.add("refining");
  refineOpen = true;

  requestAnimationFrame(() => {
    fitRefineFrame();
    renderRefinePreview();
    brushKeep.focus();
  });
}

function closeRefine() {
  if (!refineOpen) return;

  refineOpen = false;
  refineModal.classList.add("hidden");
  setPageInert(false);
  document.body.classList.remove("refining");
  refineActive = null;
  refinePointerId = null;
  refineLastPoint = null;
  refineLastPointer = null;
  brushCursor.classList.add("hidden");
  loupe.classList.add("hidden");

  // Release the working canvases instead of waiting for GC; each 1024 px
  // canvas is 4 MB, which matters on memory-constrained phones.
  for (const canvas of [refineMask, refineStart, refineCanvas]) {
    if (canvas) {
      canvas.width = 0;
      canvas.height = 0;
    }
  }

  refineMask = null;
  refineStart = null;
  refineBase = null;
  refineImage = null;
  refineStrokes = [];
  refineHistory = -1;

  refineReturnFocus?.focus();
  refineReturnFocus = null;
}

function applyRefine() {
  if (!current || !refineMask) return;

  if (!refineDirty) {
    closeRefine();
    return;
  }

  const mask = cloneCanvas(refineMask);
  const cutout = composeCutoutFromMask(current.image.canvas, mask, cutoutCanvas);

  current.mask.width = 0;
  current.mask.height = 0;
  if (current.cutout !== cutout) {
    current.cutout.width = 0;
    current.cutout.height = 0;
  }

  current.mask = mask;
  current.cutout = cutout;
  current.refined = refineResetToBase
    ? false
    : refineHistory >= 0
      ? true
      : refineWasRefined;

  updateResultMeta();
  closeRefine();
}

function resetRefineMask() {
  if (!refineMask || !refineBase) return;

  if (refineStart) {
    refineStart.width = 0;
    refineStart.height = 0;
  }
  refineStart = cloneCanvas(refineBase);
  refineStrokes = [];
  refineHistory = -1;
  refineActive = null;
  refineDirty = true;
  refineResetToBase = true;

  const ctx = refineMask.getContext("2d");
  if (ctx) {
    ctx.globalCompositeOperation = "source-over";
    ctx.clearRect(0, 0, refineMask.width, refineMask.height);
    ctx.drawImage(refineStart, 0, 0);
  }

  updateRefineHistoryButtons();
  queueRefineRender();
}

function undoRefine() {
  if (!refineOpen || refineActive || refineHistory < 0) return;
  refineHistory -= 1;
  refineDirty = true;
  replayRefine();
}

function redoRefine() {
  if (!refineOpen || refineActive || refineHistory >= refineStrokes.length - 1) return;
  refineHistory += 1;
  refineDirty = true;
  replayRefine();
}

function handleRefinePointerDown(event: PointerEvent) {
  if (!refineOpen || !refineMask || refinePointerId !== null) return;
  if (event.pointerType === "mouse" && event.button !== 0) return;

  event.preventDefault();
  refinePointerId = event.pointerId;
  try {
    refineCanvas.setPointerCapture(event.pointerId);
  } catch {
    // Some browsers reject capture if the pointer ended before this handler.
  }

  const position = {
    clientX: event.clientX,
    clientY: event.clientY,
    pointerType: event.pointerType,
  };
  refineLastPointer = position;
  const point = refinePoint(event);
  const stroke: BrushStroke = {
    mode: refineBrushMode,
    radius: refineBrushRadius,
    points: [point],
  };

  refineStrokes = refineStrokes.slice(0, refineHistory + 1);
  refineStrokes.push(stroke);
  refineHistory = refineStrokes.length - 1;
  refineActive = stroke;
  refineLastPoint = point;
  refineDirty = true;
  refineResetToBase = false;

  stampBrush(refineMask, stroke.mode, stroke.radius, point.x, point.y);
  updateBrushCursor(position);
  updateLoupe(position);
  updateRefineHistoryButtons();
  queueRefineRender();
}

function handleRefinePointerMove(event: PointerEvent) {
  if (!refineOpen || !refineMask) return;

  const position = {
    clientX: event.clientX,
    clientY: event.clientY,
    pointerType: event.pointerType,
  };
  refineLastPointer = position;
  updateBrushCursor(position);
  updateLoupe(position);

  if (event.pointerId !== refinePointerId || !refineActive) return;

  const point = refinePoint(event);
  if (
    refineLastPoint &&
    Math.hypot(point.x - refineLastPoint.x, point.y - refineLastPoint.y) <
      Math.max(0.75, refineBrushRadius * 0.08)
  ) {
    return;
  }

  if (refineLastPoint) {
    paintBrushSegment(refineMask, refineActive, refineLastPoint, point);
  }
  refineActive.points.push(point);
  refineLastPoint = point;
  queueRefineRender();
}

function endRefineStroke(event: PointerEvent) {
  if (event.pointerId !== refinePointerId) return;

  if (refineCanvas.hasPointerCapture(event.pointerId)) {
    refineCanvas.releasePointerCapture(event.pointerId);
  }
  refinePointerId = null;
  refineActive = null;
  refineLastPoint = null;

  if (event.pointerType !== "mouse") {
    brushCursor.classList.add("hidden");
    loupe.classList.add("hidden");
  }
}

async function runInference(image: LoadedImage) {
  hideError();
  resetProgressNote();
  showProgress("Preparing the model…");

  const plan = await getModes();
  markModelLoad(plan[0]);
  try {
    const result = await getClient().run(image.imageData, plan, (failed, error, next) => {
      console.warn(`[bgcut] ${failed} failed, retrying with ${next}`, error);
      markModelLoad(next);
      showProgress(
        `Switching to ${MODELS[next].label}…`,
        undefined,
        "The first model could not run here. The fallback is smaller and slower, but still runs on your device.",
      );
    });

    const mask = maskToCanvas(result.mask, result.width, result.height);
    // Composite straight into the visible canvas; `current.cutout` is that
    // canvas, not a second full-resolution copy.
    const cutout = composeCutoutFromMask(image.canvas, mask, cutoutCanvas);

    current = {
      image,
      cutout,
      mask,
      baseMask: cloneCanvas(mask),
      refined: false,
      mode: result.mode,
      ms: result.ms,
    };

    console.info(
      `[bgcut] ${MODELS[result.mode].label}: preprocess ${result.preprocessMs} ms, model ${result.modelMs} ms, total ${result.ms} ms`,
    );
    updateResultMeta();

    if (preloadState !== "ready") {
      preloadState = "ready";
      deviceNote.classList.remove("loading");
      setDeviceNoteSuffix("Model ready.");
    }

    hideProgress();
  } finally {
    clearModelLoad();
  }
}

async function handleFile(file: File) {
  // Dropping or pasting while the refine editor is open would replace the
  // image behind it and lose the strokes. Ignore the file instead.
  if (busy || refineOpen) return;

  if (!isAllowedImage(file)) {
    retryPickFile = true;
    showError("Choose a JPG, PNG, or WebP image.");
    return;
  }
  if (file.size > MAX_BYTES) {
    retryPickFile = true;
    showError("That image is larger than 20 MB. Try a smaller one.");
    return;
  }

  retryPickFile = false;
  pendingFile = file;
  busy = true;
  syncBusy();
  hideError();
  resetProgressNote();
  showProgress("Reading the image…");

  try {
    const image = await loadImageFile(file);
    setActiveImage(image);
    await runInference(image);
    pendingFile = null;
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

  if (retryPickFile) {
    retryPickFile = false;
    fileInput.click();
    return;
  }

  if (pendingFile) {
    await handleFile(pendingFile);
    return;
  }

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

  fileInput.click();
}

function reset() {
  if (busy) return;
  if (refineOpen) closeRefine();

  releaseCanvases();
  activeImage = null;
  current = null;
  pendingFile = null;
  retryPickFile = false;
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

  const result = current;
  // Hold the UI busy while the encoder runs. Without this, Reset could zero
  // the canvases mid-encode and the filename step would read a null result.
  busy = true;
  syncBusy();

  try {
    const source = background
      ? withBackground(result.cutout, background)
      : result.cutout;
    const type = format === "png" ? "image/png" : "image/webp";
    const blob = await canvasToBlob(source, type);
    // Browsers without a WebP encoder silently return PNG bytes. Do not hand
    // the user a PNG named .webp; point them at the PNG button instead.
    if (format === "webp" && blob.type !== "image/webp") {
      showError("This browser cannot encode WebP. Use Download PNG instead.");
      return;
    }
    const extension = blob.type === "image/webp" ? "webp" : "png";
    downloadBlob(blob, `${result.image.name}-bgcut.${extension}`);
  } catch (error) {
    showError(friendlyError(error));
  } finally {
    busy = false;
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

// A touch that opens the file picker must not start the download: phones may
// discard a tab fetching 98–192 MB in the background, then reload it when the
// picker closes and lose the selected photo. Preload early only for a mouse,
// trackpad, or keyboard focus; touch sessions start in handleFile().
const finePointer = window.matchMedia("(pointer: fine)");

dropzone.addEventListener("pointerenter", (event) => {
  if (finePointer.matches && event.pointerType !== "touch") preloadOnIntent();
});

dropzone.addEventListener("focus", () => {
  if (finePointer.matches && dropzone.matches(":focus-visible")) preloadOnIntent();
});

window.addEventListener("dragenter", preloadOnIntent, { once: true });
window.addEventListener("paste", preloadOnIntent, { once: true });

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
dismissReload.addEventListener("click", () => reloadNotice.classList.add("hidden"));
downloadPng.addEventListener("click", () => void download("png"));
downloadWebp.addEventListener("click", () => void download("webp"));

refineButton.addEventListener("click", openRefine);
refineCancel.addEventListener("click", closeRefine);
refineDone.addEventListener("click", applyRefine);
resetMaskButton.addEventListener("click", resetRefineMask);
brushKeep.addEventListener("click", () => setBrushMode("keep"));
brushErase.addEventListener("click", () => setBrushMode("erase"));
undoButton.addEventListener("click", undoRefine);
redoButton.addEventListener("click", redoRefine);
brushSize.addEventListener("input", () => {
  refineBrushRadius = Number(brushSize.value);
  if (refineLastPointer) updateBrushCursor(refineLastPointer);
});

refineCanvas.addEventListener("pointerdown", handleRefinePointerDown);
refineCanvas.addEventListener("pointermove", handleRefinePointerMove);
refineCanvas.addEventListener("pointerup", endRefineStroke);
refineCanvas.addEventListener("pointercancel", endRefineStroke);
refineCanvas.addEventListener("lostpointercapture", (event) => {
  if (event.pointerId === refinePointerId) {
    refinePointerId = null;
    refineActive = null;
    refineLastPoint = null;
    if (event.pointerType !== "mouse") {
      brushCursor.classList.add("hidden");
      loupe.classList.add("hidden");
    }
  }
});
refineCanvas.addEventListener("pointerleave", () => {
  if (refinePointerId !== null) return;
  brushCursor.classList.add("hidden");
  loupe.classList.add("hidden");
  refineLastPointer = null;
});

window.addEventListener("resize", () => {
  if (refineOpen) fitRefineFrame();
});

document.addEventListener("keydown", (event) => {
  if (!refineOpen) return;

  if (event.key === "Escape") {
    event.preventDefault();
    closeRefine();
    return;
  }

  if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "z") {
    event.preventDefault();
    if (event.shiftKey) redoRefine();
    else undoRefine();
  }
});

syncBusy();
showInterruptedLoadNotice();
void getModes()
  .then((plan) => schedulePreload(plan))
  .catch((error) => {
    console.error(error);
    deviceNote.classList.add("slow");
    deviceNote.textContent = "Could not inspect this browser. The CPU fallback will still work.";
    deviceNoteBase = deviceNote.textContent;
  });
