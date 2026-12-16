import test from "node:test";
import assert from "node:assert/strict";

import { planModes, type DeviceSignals } from "../src/lib/modes.ts";

const chromeDesktop: DeviceSignals = {
  userAgent:
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
  hasGpu: true,
  adapter: true,
  maxTouchPoints: 0,
  deviceMemory: 8,
};

test("desktop browsers with WebGPU get the full plan", () => {
  assert.deepEqual(planModes(chromeDesktop), ["1024-webgpu", "512-webgpu", "512-wasm"]);
});

test("?mode=cpu and ?mode=wasm force the CPU model", () => {
  assert.deepEqual(planModes({ ...chromeDesktop, requested: "cpu" }), ["512-wasm"]);
  assert.deepEqual(planModes({ ...chromeDesktop, requested: "wasm" }), ["512-wasm"]);
});

test("?mode=fast skips the 1024 model", () => {
  assert.deepEqual(planModes({ ...chromeDesktop, requested: "fast" }), [
    "512-webgpu",
    "512-wasm",
  ]);
});

test("Firefox goes straight to the CPU model", () => {
  const firefox = {
    ...chromeDesktop,
    userAgent:
      "Mozilla/5.0 (Macintosh; Intel Mac OS X 10.15; rv:133.0) Gecko/20100101 Firefox/133.0",
  };
  assert.deepEqual(planModes(firefox), ["512-wasm"]);
});

test("?mode=fast still overrides the Firefox fallback", () => {
  assert.deepEqual(
    planModes({
      ...chromeDesktop,
      requested: "fast",
      userAgent: "Mozilla/5.0 (X11; Linux x86_64; rv:133.0) Gecko/20100101 Firefox/133.0",
    }),
    ["512-webgpu", "512-wasm"],
  );
});

test("browsers without WebGPU or an adapter use the CPU model", () => {
  assert.deepEqual(planModes({ ...chromeDesktop, hasGpu: false }), ["512-wasm"]);
  assert.deepEqual(planModes({ ...chromeDesktop, adapter: false }), ["512-wasm"]);
});

test("phones start at the 512 model", () => {
  const android = {
    ...chromeDesktop,
    userAgent:
      "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36",
  };
  const iphone = {
    ...chromeDesktop,
    userAgent:
      "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1",
  };
  assert.deepEqual(planModes(android), ["512-webgpu", "512-wasm"]);
  assert.deepEqual(planModes(iphone), ["512-webgpu", "512-wasm"]);
});

test("iPad desktop-mode user agents are treated as mobile", () => {
  assert.deepEqual(
    planModes({
      ...chromeDesktop,
      maxTouchPoints: 5,
    }),
    ["512-webgpu", "512-wasm"],
  );
});

test("low-memory devices start at the 512 model", () => {
  assert.deepEqual(planModes({ ...chromeDesktop, deviceMemory: 4 }), [
    "512-webgpu",
    "512-wasm",
  ]);
  assert.deepEqual(planModes({ ...chromeDesktop, deviceMemory: 2 }), [
    "512-webgpu",
    "512-wasm",
  ]);
  assert.deepEqual(planModes({ ...chromeDesktop, deviceMemory: 8 }), [
    "1024-webgpu",
    "512-webgpu",
    "512-wasm",
  ]);
});
