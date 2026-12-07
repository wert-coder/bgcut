# Third-party notices

bgcut's own code is [MIT](LICENSE). The project depends on the following
third-party components. Their licenses apply to those components, not to
bgcut's code.

## Model weights

The weights are downloaded from the Hugging Face CDN at runtime. They are not
distributed in this repository.

| Component | License | Source |
|---|---|---|
| BiRefNet-lite 1024 (`model_fp16.onnx`) | MIT | [wonfy/BiRefNet_lite-ONNX-webgpu](https://huggingface.co/wonfy/BiRefNet_lite-ONNX-webgpu) |
| BiRefNet-lite 512 WebGPU (`model_fp16.onnx`) | MIT | [shozebDev/birefnet-lite-512-onnx](https://huggingface.co/shozebDev/birefnet-lite-512-onnx) |
| BiRefNet-lite 512 WASM (`model.onnx`) | MIT | [shozebDev/birefnet-lite-512-onnx](https://huggingface.co/shozebDev/birefnet-lite-512-onnx) |
| BiRefNet processor/config | MIT | [onnx-community/BiRefNet_lite-ONNX](https://huggingface.co/onnx-community/BiRefNet_lite-ONNX) |

BiRefNet: <https://github.com/ZhengPeng7/BiRefNet>. Exact revisions and SHA-256
hashes are pinned in [`app/src/lib/model.ts`](app/src/lib/model.ts).

## Runtime

| Component | Version | License |
|---|---|---|
| [Transformers.js](https://github.com/huggingface/transformers.js) | 4.3.2 | Apache-2.0 |
| [ONNX Runtime Web](https://github.com/microsoft/onnxruntime) | pinned by Transformers.js | MIT |

ONNX Runtime's WASM binary is loaded from jsDelivr because it exceeds the
Cloudflare Pages per-file limit.

## Build and test

| Component | Version | License |
|---|---|---|
| [Vite](https://vite.dev) | 8.4.1 | MIT |
| [TypeScript](https://www.typescriptlang.org) | 5.9.3 | Apache-2.0 |
| [Playwright](https://playwright.dev) | 1.65.2 | Apache-2.0 |

Full license texts are available from each upstream project and in the installed
npm packages. See [`docs/05-licensing.md`](docs/05-licensing.md) for the
project's licensing rules.
