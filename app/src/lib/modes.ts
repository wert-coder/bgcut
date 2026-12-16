import type { Mode } from "./model";

export type DeviceSignals = {
  /** The `?mode=` query parameter, if present. */
  requested?: string | null;
  userAgent: string;
  /** True when `navigator.gpu` exists. */
  hasGpu: boolean;
  /** True when `requestAdapter()` resolved to an adapter. */
  adapter: boolean;
  maxTouchPoints?: number;
  deviceMemory?: number;
};

/**
 * Ordered list of modes to try. WebGPU 1024 is the quality default; mobile and
 * low-memory devices start at 512, and CPU-only browsers use WASM 512.
 */
export function planModes(signals: DeviceSignals): Mode[] {
  const requested = signals.requested;
  if (requested === "cpu" || requested === "wasm") return ["512-wasm"];
  if (requested === "fast") return ["512-webgpu", "512-wasm"];

  // ONNX Runtime Web's WebGPU backend does not support Firefox yet. Both the
  // 1024 and 512 WebGPU models fail at inference there, so going through them
  // would first download two unusable models (221 MB) before the CPU fallback.
  // Firefox's explicit ?mode=fast still overrides this for future testing.
  if (/Firefox\//.test(signals.userAgent)) return ["512-wasm"];
  if (!signals.hasGpu || !signals.adapter) return ["512-wasm"];

  const iPadDesktopMode =
    /Macintosh/i.test(signals.userAgent) && (signals.maxTouchPoints ?? 0) > 1;
  const mobile = iPadDesktopMode || /Android|iPhone|iPad|iPod|Mobile/i.test(signals.userAgent);
  const memory = signals.deviceMemory;

  if (mobile || (typeof memory === "number" && memory <= 4)) {
    return ["512-webgpu", "512-wasm"];
  }

  return ["1024-webgpu", "512-webgpu", "512-wasm"];
}
