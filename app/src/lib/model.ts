export type Mode = "1024-webgpu" | "512-webgpu" | "512-wasm";

export type ModelSpec = {
  label: string;
  repo: string;
  revision: string;
  file: "model_fp16" | "model";
  device: "webgpu" | "wasm";
  size: 1024 | 512;
  bytes: number;
  sha256: string;
};

export const MODELS: Record<Mode, ModelSpec> = {
  "1024-webgpu": {
    label: "BiRefNet-lite 1024",
    repo: "wonfy/BiRefNet_lite-ONNX-webgpu",
    revision: "c40eaa22fb1af9edcf75c7b79d25ed8a8e901140",
    file: "model_fp16",
    device: "webgpu",
    size: 1024,
    bytes: 123210389,
    sha256: "2290313b335cfdb867eefac47b46aa2b225793fc3deb4da8dbc86e71e9cff2d7",
  },
  "512-webgpu": {
    label: "BiRefNet-lite 512",
    repo: "shozebDev/birefnet-lite-512-onnx",
    revision: "a1ef059c89d8982b4b5f801915024d8e2d55ea87",
    file: "model_fp16",
    device: "webgpu",
    size: 512,
    bytes: 98451949,
    sha256: "cdcc278ab17011c8507c83f368935527a7cde826dec4dff7f3dc6e18474f4a81",
  },
  "512-wasm": {
    label: "BiRefNet-lite 512 (CPU)",
    repo: "shozebDev/birefnet-lite-512-onnx",
    revision: "a1ef059c89d8982b4b5f801915024d8e2d55ea87",
    file: "model",
    device: "wasm",
    size: 512,
    bytes: 191856366,
    sha256: "23215a457640f57e4852f6fc9fd1f21761b29793b9970d09cd9f0d8e15309bcd",
  },
};

export const PROCESSOR = {
  repo: "onnx-community/BiRefNet_lite-ONNX",
  revision: "de15b22ba131738a16dff04aab8bdf8dc32e3ac1",
};
