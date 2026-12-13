import { AutoModel, AutoProcessor, RawImage } from "@huggingface/transformers";
import { MODELS, PROCESSOR, type Mode } from "../lib/model";
import type { WorkerRequest, WorkerResponse, WorkerStatus } from "./protocol";

type Model = Awaited<ReturnType<typeof AutoModel.from_pretrained>>;
type Processor = Awaited<ReturnType<typeof AutoProcessor.from_pretrained>>;

let model: Model | null = null;
let processor: Processor | null = null;
let currentMode: Mode | null = null;

function post(message: WorkerResponse, transfer: Transferable[] = []) {
  self.postMessage(message, transfer);
}

function status(update: WorkerStatus) {
  post({ type: "status", status: update });
}

function messageOf(error: unknown): string {
  if (error instanceof Error) return error.message;
  return String(error);
}

async function dispose() {
  try {
    await model?.dispose();
  } catch {
    // ignore; the worker may be terminated anyway
  }
  model = null;
  processor = null;
  currentMode = null;
}

function onProgress(info: {
  status?: string;
  file?: string;
  progress?: number;
  loaded?: number;
  total?: number;
}) {
  if (info.status === "progress") {
    const pct =
      typeof info.progress === "number"
        ? Math.max(0, Math.min(100, Math.round(info.progress)))
        : 0;
    status({
      phase: "download",
      progress: pct,
      message: `Downloading the model — ${pct}%`,
    });
  } else if (info.status === "done") {
    status({ phase: "load", message: "Preparing the model…" });
  }
}

async function init(mode: Mode) {
  if (model && currentMode === mode) {
    post({ type: "ready", mode });
    return;
  }

  await dispose();
  const spec = MODELS[mode];
  status({ phase: "load", message: `Loading ${spec.label}…` });

  try {
    model = await AutoModel.from_pretrained(spec.repo, {
      device: spec.device,
      // The fp16 files keep fp32 inputs/outputs; telling Transformers.js "fp32"
      // loads the requested file unchanged.
      dtype: "fp32",
      model_file_name: spec.file,
      revision: spec.revision,
      progress_callback: onProgress,
    });

    processor = await AutoProcessor.from_pretrained(PROCESSOR.repo, {
      revision: PROCESSOR.revision,
    });

    if (!processor.image_processor) {
      throw new Error("The image processor failed to load.");
    }

    if (spec.size === 512) {
      processor.image_processor.size = { height: 512, width: 512 };
    }

    currentMode = mode;
    post({ type: "ready", mode });
  } catch (error) {
    await dispose();
    post({
      type: "error",
      code: "model-load",
      message: messageOf(error),
    });
  }
}

async function run(id: number, width: number, height: number, buffer: ArrayBuffer) {
  if (!model || !processor || !currentMode) {
    post({
      type: "error",
      id,
      code: "inference",
      message: "The model is not ready yet.",
    });
    return;
  }

  const started = performance.now();
  status({ phase: "inference", message: "Removing the background…" });

  try {
    const image = new RawImage(new Uint8ClampedArray(buffer), width, height, 4);
    const preprocessStart = performance.now();
    const { pixel_values } = await processor(image);
    try {
      const preprocessMs = Math.round(performance.now() - preprocessStart);
      const modelStart = performance.now();
      const output = await model({ input_image: pixel_values });
      const modelMs = Math.round(performance.now() - modelStart);

      const logitsTensor = output.output_image;
      if (!logitsTensor) throw new Error("The model did not return a mask.");
      try {
        const dims = logitsTensor.dims as number[];
        const maskHeight = dims[dims.length - 2];
        const maskWidth = dims[dims.length - 1];
        if (
          !Number.isInteger(maskHeight) ||
          !Number.isInteger(maskWidth) ||
          maskWidth <= 0 ||
          maskHeight <= 0
        ) {
          throw new Error(`The model returned an invalid mask shape: ${dims.join("×")}.`);
        }

        const logits = logitsTensor.data;
        if (!(logits instanceof Float32Array) || logits.length < maskWidth * maskHeight) {
          throw new Error("The model returned an unexpected mask tensor.");
        }

        const mask = new Uint8Array(maskWidth * maskHeight);
        for (let i = 0; i < mask.length; i++) {
          const probability = 1 / (1 + Math.exp(-logits[i]));
          mask[i] = Math.max(0, Math.min(255, Math.round(probability * 255)));
        }

        post(
          {
            type: "result",
            id,
            mask: mask.buffer,
            width: maskWidth,
            height: maskHeight,
            ms: Math.round(performance.now() - started),
            preprocessMs,
            modelMs,
            mode: currentMode,
          },
          [mask.buffer],
        );
      } finally {
        logitsTensor.dispose();
      }
    } finally {
      pixel_values?.dispose();
    }
  } catch (error) {
    post({
      type: "error",
      id,
      code: "inference",
      message: messageOf(error),
    });
  }
}

self.onmessage = async (event: MessageEvent<WorkerRequest>) => {
  const message = event.data;

  switch (message.type) {
    case "init":
      await init(message.mode);
      break;
    case "process":
      await run(message.id, message.width, message.height, message.data);
      break;
    case "dispose":
      await dispose();
      self.close();
      break;
  }
};
