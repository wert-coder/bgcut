import { defineConfig, type Plugin } from "vite";

/**
 * Cloudflare Pages rejects files over 25 MiB. ONNX Runtime's WebGPU build
 * emits a 25.6 MiB wasm file that we do not serve anyway: Transformers.js
 * loads the version-pinned runtime from jsDelivr. Drop the local copy so the
 * static deploy stays inside the free limit.
 */
function dropOrtWasm(): Plugin {
  return {
    name: "bgcut-drop-ort-wasm",
    generateBundle(_options, bundle) {
      for (const fileName of Object.keys(bundle)) {
        if (fileName.endsWith(".wasm")) delete bundle[fileName];
      }
    },
  };
}

export default defineConfig({
  plugins: [dropOrtWasm()],
  build: {
    target: "es2022",
    // The ORT WASM binary is not part of the bundle; the worker chunk is ~550 kB.
    chunkSizeWarningLimit: 800,
  },
  worker: {
    format: "es",
  },
});
