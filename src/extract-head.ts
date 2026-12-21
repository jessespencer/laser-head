import type { ImageSegmenter } from "@mediapipe/tasks-vision";
import loader from "@mediapipe/tasks-vision/vision_wasm_internal.js?url";
import binary from "@mediapipe/tasks-vision/vision_wasm_internal.wasm?url";
import { maskPortrait } from "./head-mask";

const modelUrl = "https://storage.googleapis.com/mediapipe-models/image_segmenter/selfie_multiclass_256x256/float32/1/selfie_multiclass_256x256.tflite";
let pending: Promise<ImageSegmenter> | undefined;

async function loadSegmenter() {
  const [vision, response] = await Promise.all([
    import("@mediapipe/tasks-vision"),
    fetch(modelUrl, {
      credentials: "omit",
      referrerPolicy: "no-referrer",
      integrity: "sha256-xnSLElOpkGfvcffibKcQls1Em676jxAZAOojAWUH4OA=",
    }),
  ]);
  if (!response.ok) throw new Error("Could not download the portrait model");
  const modelAssetBuffer = new Uint8Array(await response.arrayBuffer());
  const files = await vision.FilesetResolver.isSimdSupported()
    ? { wasmLoaderPath: loader, wasmBinaryPath: binary }
    : {
        wasmLoaderPath: (await import("@mediapipe/tasks-vision/vision_wasm_nosimd_internal.js?url")).default,
        wasmBinaryPath: (await import("@mediapipe/tasks-vision/vision_wasm_nosimd_internal.wasm?url")).default,
      };
  return vision.ImageSegmenter.createFromOptions(files, {
    baseOptions: { modelAssetBuffer },
    runningMode: "IMAGE",
    outputCategoryMask: true,
    outputConfidenceMasks: false,
  });
}

export async function extractHead(
  img: HTMLImageElement,
  onProgress: (fraction: number) => void = () => {},
): Promise<HTMLImageElement> {
  // Limit transient image and mask memory, especially for large phone photos.
  const scale = Math.min(1, 1024 / Math.max(img.naturalWidth, img.naturalHeight));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(img.naturalWidth * scale));
  canvas.height = Math.max(1, Math.round(img.naturalHeight * scale));
  const context = canvas.getContext("2d")!;
  context.drawImage(img, 0, 0, canvas.width, canvas.height);
  pending ??= loadSegmenter().catch((error) => {
    pending = undefined;
    throw error;
  });
  const segmenter = await pending;
  onProgress(0.8);
  const output = segmenter.segment(canvas);
  try {
    const classes = output.categoryMask?.getAsUint8Array();
    const pixels = context.getImageData(0, 0, canvas.width, canvas.height);
    if (!classes || !maskPortrait(pixels.data, classes)) throw new Error("No face found");
    context.putImageData(pixels, 0, 0);
  } finally {
    output.close();
  }
  const result = new Image();
  result.src = canvas.toDataURL();
  await result.decode();
  onProgress(1);
  return result;
}
