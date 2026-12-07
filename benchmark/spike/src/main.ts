import "./style.css";
import { AutoModel, AutoProcessor, RawImage } from "@huggingface/transformers";

// Same MIT BiRefNet-lite weights as onnx-community/BiRefNet_lite-ONNX, but with
// the graph rewritten so every WebGPU shader stays within the storage-buffer
// limit. See https://huggingface.co/wonfy/BiRefNet_lite-ONNX-webgpu
const MODEL_ID = "wonfy/BiRefNet_lite-ONNX-webgpu";
const MODEL_512_ID = "shozebDev/birefnet-lite-512-onnx";
const PROCESSOR_ID = "onnx-community/BiRefNet_lite-ONNX";

type Sample = {
  id: string;
  label: string;
  url: string;
  category: string;
};

const SAMPLES: Sample[] = [
  { id: "portrait-woman", label: "Portrait · woman", url: "/samples/portrait-woman.jpg", category: "hair-straight" },
  { id: "portrait-man", label: "Portrait · man", url: "/samples/portrait-man.jpg", category: "hair-straight" },
  { id: "dog-1", label: "Dog · fur", url: "/samples/dog-1.jpg", category: "fur" },
  { id: "dog-2", label: "Dog · curly", url: "/samples/dog-2.jpg", category: "fur" },
  { id: "headphones", label: "Product · headphones", url: "/samples/headphones.jpg", category: "product" },
  { id: "bicycle", label: "Bicycle · spokes", url: "/samples/bicycle.jpg", category: "thin-structure" },
];

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;

const statusEl = $("status");
const metaEl = $("meta");
const sampleRow = $("samples");
const dropzone = $("dropzone");
const fileInput = $<HTMLInputElement>("file");
const downloadBtn = $<HTMLButtonElement>("download");
const originalCanvas = $<HTMLCanvasElement>("original");
const outputCanvas = $<HTMLCanvasElement>("output");
const originalPlaceholder = $("original-placeholder");
const outputPlaceholder = $("output-placeholder");

let model: any = null;
let processor: any = null;
let modelPromise: Promise<void> | null = null;
let busy = false;
let currentName = "";
let currentCategory = "";
let currentDevice = "";
let currentDtype = "";
let currentVariant = "";
let lastRun: {
  name: string;
  category: string;
  ms: number;
  width: number;
  height: number;
  device: string;
  dtype: string;
  variant: string;
} | null = null;

function setStatus(text: string, isError = false) {
  statusEl.textContent = text;
  statusEl.classList.toggle("error", isError);
}

function setMeta(parts: Array<[string, string]>) {
  metaEl.innerHTML = parts.map(([k, v]) => `<span>${k}: <b>${v}</b></span>`).join("");
}

function showCanvas(which: "original" | "output") {
  if (which === "original") originalPlaceholder.style.display = "none";
  else outputPlaceholder.style.display = "none";
}

async function ensureModel(): Promise<void> {
  if (modelPromise) return modelPromise;

  modelPromise = (async () => {
    const params = new URLSearchParams(location.search);
    const forcedDevice = params.get("device");
    const variant = params.get("model") === "512" ? "512" : "1024";
    const modelId = variant === "512" ? MODEL_512_ID : MODEL_ID;
    const hasWebGPU = "gpu" in navigator;
    const device = (forcedDevice === "webgpu" || forcedDevice === "wasm"
      ? forcedDevice
      : hasWebGPU
        ? "webgpu"
        : "wasm") as "webgpu" | "wasm";
    // On WebGPU use the fp16-weight graph (fp32 I/O); on WASM use fp32 weights.
    const modelFile = device === "webgpu" ? "model_fp16" : "model";
    currentDevice = device;
    currentDtype = device === "webgpu" ? "fp16-weights" : "fp32";
    currentVariant = variant;

    const onProgress = (p: any) => {
      if (p.status === "progress" && p.file) {
        const pct = typeof p.progress === "number" ? Math.round(p.progress) : 0;
        setStatus(`Downloading ${String(p.file).split("/").pop()} — ${pct}%`);
      } else if (p.status === "done") {
        setStatus("Model downloaded. Loading runtime…");
      }
    };

    setStatus(`Loading BiRefNet-lite ${variant} (${device}/${currentDtype})…`);

    try {
      model = await AutoModel.from_pretrained(modelId, {
        device,
        dtype: "fp32",
        model_file_name: modelFile,
        progress_callback: onProgress,
      });
    } catch (err) {
      if (device === "webgpu") {
        console.warn("WebGPU load failed; retrying with WASM.", err);
        setStatus("WebGPU failed. Falling back to WASM — slower, but works.", true);
        currentDevice = "wasm";
        currentDtype = "fp32";
        model = await AutoModel.from_pretrained(modelId, {
          device: "wasm",
          dtype: "fp32",
          model_file_name: "model",
          progress_callback: onProgress,
        });
      } else {
        throw err;
      }
    }

    setStatus("Loading image processor…");
    processor = await AutoProcessor.from_pretrained(PROCESSOR_ID);
    if (variant === "512") {
      processor.image_processor.size = { height: 512, width: 512 };
    }
  })();

  try {
    await modelPromise;
  } catch (err) {
    modelPromise = null;
    throw err;
  }
}

function drawOriginal(image: RawImage) {
  originalCanvas.width = image.width;
  originalCanvas.height = image.height;
  const ctx = originalCanvas.getContext("2d")!;
  const data = new ImageData(new Uint8ClampedArray(image.data as Uint8Array), image.width, image.height);
  ctx.putImageData(data, 0, 0);
  showCanvas("original");
}

function drawCutout(image: RawImage, maskValues: Uint8Array, maskWidth: number, maskHeight: number) {
  const w = image.width;
  const h = image.height;

  const maskCanvas = document.createElement("canvas");
  maskCanvas.width = maskWidth;
  maskCanvas.height = maskHeight;
  const mctx = maskCanvas.getContext("2d")!;
  const maskImage = mctx.createImageData(maskWidth, maskHeight);
  for (let i = 0; i < maskWidth * maskHeight; i++) {
    const v = maskValues[i];
    maskImage.data[i * 4] = v;
    maskImage.data[i * 4 + 1] = v;
    maskImage.data[i * 4 + 2] = v;
    maskImage.data[i * 4 + 3] = 255;
  }
  mctx.putImageData(maskImage, 0, 0);

  outputCanvas.width = w;
  outputCanvas.height = h;
  const octx = outputCanvas.getContext("2d")!;
  octx.clearRect(0, 0, w, h);
  octx.drawImage(originalCanvas, 0, 0);

  const alphaCanvas = document.createElement("canvas");
  alphaCanvas.width = w;
  alphaCanvas.height = h;
  const actx = alphaCanvas.getContext("2d")!;
  actx.drawImage(maskCanvas, 0, 0, w, h);
  const alpha = actx.getImageData(0, 0, w, h).data;

  const out = octx.getImageData(0, 0, w, h);
  for (let i = 0; i < w * h; i++) {
    out.data[i * 4 + 3] = alpha[i * 4];
  }
  octx.putImageData(out, 0, 0);
  showCanvas("output");
}

async function runImage(image: RawImage, name: string, category: string) {
  if (busy) return;
  busy = true;
  downloadBtn.disabled = true;
  lastRun = null;
  currentName = name;
  currentCategory = category;

  try {
    drawOriginal(image);
    setStatus(`Running ${name} (${image.width}×${image.height})…`);
    await ensureModel();

    const t0 = performance.now();
    const { pixel_values } = await processor(image);
    const output = await model({ input_image: pixel_values });

    let mask = output.output_image;
    if (mask.dims.length === 4) mask = mask[0][0];
    else if (mask.dims.length === 3) mask = mask[0];

    const probs = mask.sigmoid().mul(255).to("uint8");
    const [maskHeight, maskWidth] = probs.dims as [number, number];
    const ms = Math.round(performance.now() - t0);

    drawCutout(image, probs.data as Uint8Array, maskWidth, maskHeight);
    downloadBtn.disabled = false;
    lastRun = {
      name,
      category,
      ms,
      width: image.width,
      height: image.height,
      device: currentDevice,
      dtype: currentDtype,
      variant: currentVariant,
    };

    setStatus(`Done in ${(ms / 1000).toFixed(2)}s.`);
    setMeta([
      ["Model", `BiRefNet-lite ${currentVariant}`],
      ["Runtime", `${currentDevice}/${currentDtype}`],
      ["Image", `${image.width}×${image.height}`],
      ["Inference", `${(ms / 1000).toFixed(2)}s`],
      ["Category", currentCategory],
    ]);
  } catch (err) {
    console.error(err);
    setStatus(`Failed: ${err instanceof Error ? err.message : String(err)}`, true);
    throw err;
  } finally {
    busy = false;
  }
}

async function runSample(sample: Sample) {
  const image = await RawImage.fromURL(sample.url);
  await runImage(image, sample.id, sample.category);
}

async function runFile(file: File) {
  const image = await RawImage.fromBlob(file);
  await runImage(image, file.name.replace(/\.[^.]+$/, "") || "upload", "upload");
}

for (const sample of SAMPLES) {
  const btn = document.createElement("button");
  btn.type = "button";
  btn.textContent = sample.label;
  btn.addEventListener("click", () => {
    runSample(sample).catch((err) => setStatus(String(err), true));
  });
  sampleRow.appendChild(btn);
}

dropzone.addEventListener("click", () => fileInput.click());
fileInput.addEventListener("change", () => {
  const file = fileInput.files?.[0];
  if (file) runFile(file).catch((err) => setStatus(String(err), true));
});

for (const eventName of ["dragenter", "dragover"]) {
  dropzone.addEventListener(eventName, (event) => {
    event.preventDefault();
    dropzone.classList.add("dragover");
  });
}
for (const eventName of ["dragleave", "drop"]) {
  dropzone.addEventListener(eventName, (event) => {
    event.preventDefault();
    dropzone.classList.remove("dragover");
  });
}
dropzone.addEventListener("drop", (event) => {
  const file = (event as DragEvent).dataTransfer?.files?.[0];
  if (file) runFile(file).catch((err) => setStatus(String(err), true));
});

downloadBtn.addEventListener("click", () => {
  outputCanvas.toBlob((blob) => {
    if (!blob) return;
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${currentName || "cutout"}.png`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }, "image/png");
});

// Automation hooks for the Phase 1 benchmark script.
(window as any).bgcut = {
  samples: SAMPLES,
  runSample: async (id: string) => {
    const sample = SAMPLES.find((s) => s.id === id);
    if (!sample) throw new Error(`Unknown sample: ${id}`);
    await runSample(sample);
  },
  runUrl: async (url: string) => {
    const image = await RawImage.fromURL(url);
    await runImage(image, "url", "url");
  },
  status: () => statusEl.textContent,
  lastRun: () => lastRun,
  resultDataUrl: () => outputCanvas.toDataURL("image/png"),
  dimensions: () => ({ width: outputCanvas.width, height: outputCanvas.height }),
};

const initialSample = new URLSearchParams(location.search).get("sample");
if (initialSample) {
  const sample = SAMPLES.find((s) => s.id === initialSample);
  if (sample) {
    setTimeout(() => runSample(sample).catch((err) => setStatus(String(err), true)), 0);
  }
}
