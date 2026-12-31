/** Crops to a square and compresses in the browser, small enough to store on chain cheaply. */
export async function shrinkLogo(file: File): Promise<string> {
  const picture = await createImageBitmap(file).catch(() => null);
  if (!picture) throw new Error("That image could not be read.");
  const side = Math.min(picture.width, picture.height);
  for (const size of [256, 192, 128, 96]) {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = size;
    const ctx = canvas.getContext("2d")!;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(picture, (picture.width - side) / 2, (picture.height - side) / 2, side, side, 0, 0, size, size);
    for (const quality of [0.85, 0.7, 0.5]) {
      // Browsers without a WebP encoder return PNG here, which the size check still covers.
      const url = canvas.toDataURL("image/webp", quality);
      if (url.length <= 16_000) return url;
    }
  }
  throw new Error("That image is too detailed. Try a simpler one.");
}
