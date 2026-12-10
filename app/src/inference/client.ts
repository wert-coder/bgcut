import type { Mode } from "../lib/model";
import type { WorkerRequest, WorkerResponse, WorkerStatus } from "./protocol";

export type InferenceResult = {
  mask: Uint8Array;
  width: number;
  height: number;
  ms: number;
  preprocessMs: number;
  modelMs: number;
  mode: Mode;
};

type InitWaiter = {
  resolve: (mode: Mode) => void;
  reject: (error: Error) => void;
};

type Pending = {
  resolve: (result: InferenceResult) => void;
  reject: (error: Error) => void;
};

function toError(value: unknown): Error {
  return value instanceof Error ? value : new Error(String(value));
}

/**
 * Keep one worker alive so the model is reused across images. If a mode fails
 * (typically WebGPU OOM), the caller retries with the next mode in the plan.
 */
export class InferenceClient {
  private worker: Worker | null = null;
  private readyMode: Mode | null = null;
  private initWaiter: InitWaiter | null = null;
  private preparePromise: Promise<Mode> | null = null;
  private pending = new Map<number, Pending>();
  private nextId = 1;

  constructor(private readonly onStatus: (status: WorkerStatus) => void) {}

  async prepare(
    modes: Mode[],
    onRetry?: (failed: Mode, error: Error, next: Mode) => void,
  ): Promise<Mode> {
    if (this.readyMode) return this.readyMode;
    if (this.preparePromise) return this.preparePromise;

    this.preparePromise = this.doPrepare(modes, onRetry).finally(() => {
      this.preparePromise = null;
    });
    return this.preparePromise;
  }

  private async doPrepare(
    modes: Mode[],
    onRetry?: (failed: Mode, error: Error, next: Mode) => void,
  ): Promise<Mode> {
    let lastError: Error | null = null;

    for (let i = 0; i < modes.length; i++) {
      const mode = modes[i];
      if (this.readyMode === mode) return mode;

      try {
        await this.load(mode);
        return mode;
      } catch (error) {
        lastError = toError(error);
        this.terminate();
        if (i < modes.length - 1) {
          onRetry?.(mode, lastError, modes[i + 1]);
        }
      }
    }

    throw lastError ?? new Error("No inference mode is available.");
  }

  async process(image: ImageData): Promise<InferenceResult> {
    if (!this.worker || !this.readyMode) {
      throw new Error("The model is not ready yet.");
    }

    const id = this.nextId++;
    // Keep the original buffer intact so a retry can send it again.
    const copy = new Uint8ClampedArray(image.data);
    const worker = this.worker;

    return new Promise<InferenceResult>((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      const message: WorkerRequest = {
        type: "process",
        id,
        width: image.width,
        height: image.height,
        data: copy.buffer,
      };
      worker.postMessage(message, [copy.buffer]);
    });
  }

  /**
   * Prepare a mode, run inference, and retry down the fallback list on any
   * failure (model load or inference/OOM). Each retry starts a fresh worker so
   * GPU and WASM memory are released.
   */
  async run(
    image: ImageData,
    modes: Mode[],
    onRetry?: (failed: Mode, error: Error, next: Mode) => void,
  ): Promise<InferenceResult> {
    let lastError: Error | null = null;

    // If a smaller/CPU model is already loaded, it became ready because a
    // larger one failed (or the device is mobile). Do not make every later
    // image retry the failed model: that wastes time and memory, and a phone
    // that ran out of GPU memory once will usually do it again.
    const readyIndex = this.readyMode ? modes.indexOf(this.readyMode) : -1;
    const start = readyIndex >= 0 ? readyIndex : 0;

    for (let i = start; i < modes.length; i++) {
      const mode = modes[i];
      try {
        await this.prepare([mode]);
        return await this.process(image);
      } catch (error) {
        lastError = toError(error);
        this.terminate();
        if (i < modes.length - 1) {
          onRetry?.(mode, lastError, modes[i + 1]);
        }
      }
    }

    throw lastError ?? new Error("No inference mode is available.");
  }

  dispose() {
    this.terminate();
  }

  private load(mode: Mode): Promise<Mode> {
    this.terminate();

    const worker = new Worker(new URL("./worker.ts", import.meta.url), {
      type: "module",
    });
    this.worker = worker;

    return new Promise<Mode>((resolve, reject) => {
      this.initWaiter = { resolve, reject };

      worker.onmessage = (event: MessageEvent<WorkerResponse>) => {
        this.handle(event.data);
      };

      worker.onerror = (event) => {
        // Drop the worker reference and ready state so the next prepare starts
        // a fresh worker. Keeping readyMode after an idle crash made the next
        // process() post to a dead worker and wait forever.
        const error = new Error(event.message || "The inference worker crashed.");
        worker.terminate();
        this.worker = null;
        this.readyMode = null;
        this.failAll(error);
      };

      const message: WorkerRequest = { type: "init", mode };
      worker.postMessage(message);
    });
  }

  private handle(message: WorkerResponse) {
    switch (message.type) {
      case "status":
        this.onStatus(message.status);
        break;

      case "ready":
        this.readyMode = message.mode;
        this.initWaiter?.resolve(message.mode);
        this.initWaiter = null;
        break;

      case "result": {
        const pending = this.pending.get(message.id);
        if (!pending) return;
        this.pending.delete(message.id);
        pending.resolve({
          mask: new Uint8Array(message.mask),
          width: message.width,
          height: message.height,
          ms: message.ms,
          preprocessMs: message.preprocessMs,
          modelMs: message.modelMs,
          mode: message.mode,
        });
        break;
      }

      case "error": {
        const error = new Error(message.message);
        if (typeof message.id === "number") {
          const pending = this.pending.get(message.id);
          if (!pending) return;
          this.pending.delete(message.id);
          pending.reject(error);
        } else {
          this.initWaiter?.reject(error);
          this.initWaiter = null;
        }
        break;
      }
    }
  }

  private failAll(error: Error) {
    this.initWaiter?.reject(error);
    this.initWaiter = null;
    for (const pending of this.pending.values()) {
      pending.reject(error);
    }
    this.pending.clear();
  }

  private terminate() {
    this.worker?.terminate();
    this.worker = null;
    this.readyMode = null;
    this.failAll(new Error("The inference worker was stopped."));
  }
}

/**
 * Ordered list of modes to try. WebGPU 1024 is the quality default; mobile and
 * low-memory devices start at 512, and CPU-only browsers use WASM 512.
 */
export async function chooseModes(): Promise<Mode[]> {
  const requested = new URLSearchParams(location.search).get("mode");
  if (requested === "cpu" || requested === "wasm") return ["512-wasm"];
  if (requested === "fast") return ["512-webgpu", "512-wasm"];

  // ONNX Runtime Web's WebGPU backend does not support Firefox yet. Both the
  // 1024 and 512 WebGPU models fail at inference there, so going through them
  // would first download two unusable models (221 MB) before the CPU fallback.
  // Firefox's explicit ?mode=fast still overrides this for future testing.
  if (/Firefox\//.test(navigator.userAgent)) return ["512-wasm"];

  const gpu = (navigator as Navigator & {
    gpu?: { requestAdapter(): Promise<unknown | null> };
  }).gpu;

  if (!gpu) return ["512-wasm"];

  try {
    const adapter = await gpu.requestAdapter();
    if (!adapter) return ["512-wasm"];
  } catch {
    return ["512-wasm"];
  }

  const ua = navigator.userAgent;
  const iPadDesktopMode = /Macintosh/i.test(ua) && navigator.maxTouchPoints > 1;
  const mobile = iPadDesktopMode || /Android|iPhone|iPad|iPod|Mobile/i.test(ua);
  const memory = (navigator as Navigator & { deviceMemory?: number }).deviceMemory;

  if (mobile || (typeof memory === "number" && memory <= 4)) {
    return ["512-webgpu", "512-wasm"];
  }

  return ["1024-webgpu", "512-webgpu", "512-wasm"];
}
