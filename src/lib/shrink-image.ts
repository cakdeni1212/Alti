/** Perkecil foto di browser agar upload cepat & di bawah batas ukuran (client only) */
export async function shrinkImage(file: File, maxSide = 2400): Promise<File> {
  if (file.size < 1.5 * 1024 * 1024) return file;
  const bmp = await createImageBitmap(file);
  const scale = Math.min(1, maxSide / Math.max(bmp.width, bmp.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bmp.width * scale);
  canvas.height = Math.round(bmp.height * scale);
  canvas.getContext("2d")!.drawImage(bmp, 0, 0, canvas.width, canvas.height);
  const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/jpeg", 0.85));
  if (!blob) return file;
  return new File([blob], file.name.replace(/\.\w+$/, ".jpg"), { type: "image/jpeg" });
}

/** Perkecil logo tanpa menghilangkan transparansi (output PNG) */
export async function shrinkLogo(file: File, maxSide = 600): Promise<File> {
  const bmp = await createImageBitmap(file);
  if (Math.max(bmp.width, bmp.height) <= maxSide && file.size < 800 * 1024) return file;
  const scale = Math.min(1, maxSide / Math.max(bmp.width, bmp.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bmp.width * scale);
  canvas.height = Math.round(bmp.height * scale);
  canvas.getContext("2d")!.drawImage(bmp, 0, 0, canvas.width, canvas.height);
  const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/png"));
  if (!blob) return file;
  return new File([blob], file.name.replace(/\.\w+$/, ".png"), { type: "image/png" });
}
