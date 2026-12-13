export type LoadedImage = {
  canvas: HTMLCanvasElement;
  imageData: ImageData;
  name: string;
};

const MAX_EDGE = 4096;
// The model input is 512 or 1024; sending more than 2048 wastes memory and
// worker transfer time without improving the mask.
const MASK_EDGE = 2048;

export async function loadImageFile(file: File): Promise<LoadedImage> {
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  } catch {
    bitmap = await createImageBitmap(file);
  }

  try {
    const scale = Math.min(1, MAX_EDGE / Math.max(bitmap.width, bitmap.height));
    const width = Math.max(1, Math.round(bitmap.width * scale));
    const height = Math.max(1, Math.round(bitmap.height * scale));

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) throw new Error("Canvas 2D is not available in this browser.");

    ctx.drawImage(bitmap, 0, 0, width, height);

    let imageData: ImageData;
    const maskScale = Math.min(1, MASK_EDGE / Math.max(width, height));
    if (maskScale === 1) {
      imageData = ctx.getImageData(0, 0, width, height);
    } else {
      const maskCanvas = document.createElement("canvas");
      maskCanvas.width = Math.max(1, Math.round(width * maskScale));
      maskCanvas.height = Math.max(1, Math.round(height * maskScale));
      const maskCtx = maskCanvas.getContext("2d", { willReadFrequently: true });
      if (!maskCtx) throw new Error("Canvas 2D is not available in this browser.");
      maskCtx.imageSmoothingEnabled = true;
      maskCtx.imageSmoothingQuality = "high";
      maskCtx.drawImage(canvas, 0, 0, maskCanvas.width, maskCanvas.height);
      imageData = maskCtx.getImageData(0, 0, maskCanvas.width, maskCanvas.height);
    }

    return {
      canvas,
      imageData,
      name: file.name.replace(/\.[^.]+$/, "") || "cutout",
    };
  } finally {
    bitmap.close();
  }
}

/**
 * Turn a single-channel mask into a canvas whose alpha is the mask. The RGB
 * channels stay black; only alpha matters when the mask is composited.
 */
export function maskToCanvas(
  mask: Uint8Array,
  width: number,
  height: number,
): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;

  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas 2D is not available in this browser.");

  const image = ctx.createImageData(width, height);
  for (let i = 0; i < mask.length; i++) {
    image.data[i * 4 + 3] = mask[i];
  }
  ctx.putImageData(image, 0, 0);
  return canvas;
}

export function cloneCanvas(source: HTMLCanvasElement): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = source.width;
  canvas.height = source.height;
  canvas.getContext("2d")?.drawImage(source, 0, 0);
  return canvas;
}

/**
 * Composite the original image through an editable alpha mask. The mask
 * canvas is reused by both the initial cutout and the refine editor.
 *
 * `target` lets the caller composite into the visible cutout canvas. Keeping a
 * separate result canvas doubled the largest allocation for every image; on a
 * 12 MP phone photo that was roughly 50 MB of avoidable canvas memory.
 */
export function composeCutoutFromMask(
  original: HTMLCanvasElement,
  mask: HTMLCanvasElement,
  target?: HTMLCanvasElement,
): HTMLCanvasElement {
  const width = original.width;
  const height = original.height;

  const output = target ?? document.createElement("canvas");
  // Assigning the size also clears the canvas, including when it is unchanged.
  output.width = width;
  output.height = height;
  const ctx = output.getContext("2d");
  if (!ctx) throw new Error("Canvas 2D is not available in this browser.");

  ctx.drawImage(original, 0, 0);
  ctx.globalCompositeOperation = "destination-in";
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(mask, 0, 0, width, height);
  ctx.globalCompositeOperation = "source-over";

  return output;
}

export function withBackground(
  cutout: HTMLCanvasElement,
  background: string,
): HTMLCanvasElement {
  const output = document.createElement("canvas");
  output.width = cutout.width;
  output.height = cutout.height;
  const ctx = output.getContext("2d");
  if (!ctx) throw new Error("Canvas 2D is not available in this browser.");

  ctx.fillStyle = background;
  ctx.fillRect(0, 0, output.width, output.height);
  ctx.drawImage(cutout, 0, 0);
  return output;
}

export function canvasToBlob(
  canvas: HTMLCanvasElement,
  type: "image/png" | "image/webp",
): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) resolve(blob);
        else reject(new Error("This browser could not encode the image."));
      },
      type,
      type === "image/webp" ? 0.95 : undefined,
    );
  });
}

export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.rel = "noopener";
  link.hidden = true;
  // Safari and Firefox are more reliable when the anchor is in the document.
  document.body.append(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
