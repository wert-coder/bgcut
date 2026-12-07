import type { Mode } from "../lib/model";

export type WorkerRequest =
  | { type: "init"; mode: Mode }
  | { type: "process"; id: number; width: number; height: number; data: ArrayBuffer }
  | { type: "dispose" };

export type WorkerStatus = {
  phase: "download" | "load" | "inference";
  message: string;
  progress?: number;
};

export type WorkerResponse =
  | { type: "status"; status: WorkerStatus }
  | { type: "ready"; mode: Mode }
  | {
      type: "result";
      id: number;
      mask: ArrayBuffer;
      width: number;
      height: number;
      ms: number;
      preprocessMs: number;
      modelMs: number;
      mode: Mode;
    }
  | {
      type: "error";
      id?: number;
      message: string;
      code: "model-load" | "inference" | "unsupported";
    };
