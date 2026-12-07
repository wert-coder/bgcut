import * as ort from "onnxruntime-node";
import sharp from "sharp";
import fs from "node:fs/promises";
import path from "node:path";

const MODEL = process.env.MODEL || "./models/model_fp32.onnx";
const SAMPLES_DIR = "./public/samples";
const OUT_DIR = process.env.OUT_DIR || "./out/node";
const SIZE = Number(process.env.SIZE || 1024);
const MEAN = [0.485, 0.456, 0.406];
const STD = [0.229, 0.224, 0.225];

const only = process.env.ONLY ? process.env.ONLY.split(",").map((s) => s.trim()) : null;
const results = [];

await fs.mkdir(OUT_DIR, { recursive: true });

console.log("Loading model…");
const session = await ort.InferenceSession.create(MODEL, { executionProviders: ["cpu"] });
console.log("Model loaded:", session.inputNames, "->", session.outputNames);

const files = (await fs.readdir(SAMPLES_DIR))
  .filter((f) => f.endsWith(".jpg"))
  .filter((f) => !only || only.includes(path.basename(f, ".jpg")));

for (const file of files) {
  const id = path.basename(file, ".jpg");
  const inputPath = path.join(SAMPLES_DIR, file);
  console.log(`\n=== ${id} ===`);

  const { data, info } = await sharp(inputPath)
    .rotate()
    .resize(SIZE, SIZE, { fit: "fill" })
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });

  const f32 = new Float32Array(3 * SIZE * SIZE);
  for (let c = 0; c < 3; c++) {
    const offset = c * SIZE * SIZE;
    for (let i = 0; i < SIZE * SIZE; i++) {
      f32[offset + i] = (data[i * 3 + c] / 255 - MEAN[c]) / STD[c];
    }
  }

  const t0 = Date.now();
  const out = await session.run({
    input_image: new ort.Tensor("float32", f32, [1, 3, SIZE, SIZE]),
  });
  const ms = Date.now() - t0;
  const logits = out.output_image.data;

  const mask = new Uint8Array(SIZE * SIZE);
  for (let i = 0; i < mask.length; i++) {
    const p = 1 / (1 + Math.exp(-logits[i]));
    mask[i] = Math.max(0, Math.min(255, Math.round(p * 255)));
  }

  // Original at full resolution, with alpha from the resized mask.
  const orig = await sharp(inputPath).rotate().ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const w = orig.info.width;
  const h = orig.info.height;

  const maskFull = await sharp(Buffer.from(mask), {
    raw: { width: SIZE, height: SIZE, channels: 1 },
  })
    .resize(w, h, { fit: "fill" })
    .extractChannel(0)
    .raw()
    .toBuffer();

  const rgba = Buffer.alloc(w * h * 4);
  for (let i = 0; i < w * h; i++) {
    rgba[i * 4] = orig.data[i * 4];
    rgba[i * 4 + 1] = orig.data[i * 4 + 1];
    rgba[i * 4 + 2] = orig.data[i * 4 + 2];
    rgba[i * 4 + 3] = maskFull[i];
  }

  const outPath = path.join(OUT_DIR, `${id}.png`);
  await sharp(rgba, { raw: { width: w, height: h, channels: 4 } }).png().toFile(outPath);

  await sharp(Buffer.from(mask), { raw: { width: SIZE, height: SIZE, channels: 1 } })
    .png()
    .toFile(path.join(OUT_DIR, `${id}-mask.png`));

  console.log(`  ${w}x${h}, inference ${(ms / 1000).toFixed(2)}s -> ${outPath}`);
  results.push({ id, width: w, height: h, inferenceMs: ms });
}

await fs.writeFile(path.join(OUT_DIR, "results.json"), JSON.stringify({ model: MODEL, size: SIZE, results }, null, 2));
console.log("All done.");
process.exit(0);
