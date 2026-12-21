/** Return a transparent foreground for portrait alignment. The current model
 * keeps the whole subject, so the editor still controls the chin cut. */
export async function extractHead(
  img: HTMLImageElement,
  onProgress: (fraction: number) => void = () => {},
): Promise<HTMLImageElement> {
  const { removeBackground } = await import("@imgly/background-removal");
  const blob = await removeBackground(img.src, {
    model: "isnet_fp16",
    output: { format: "image/png" },
    progress: (_key, current, total) => {
      onProgress(total > 0 ? current / total : 0);
    },
  });
  const url = URL.createObjectURL(blob);
  try {
    const result = new Image();
    result.src = url;
    await result.decode();
    return result;
  } finally {
    URL.revokeObjectURL(url);
  }
}
