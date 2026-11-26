/** Detects a file's real type from its first bytes (never trust the browser's file name or type). */
export function sniffFile(b: Buffer): { type: string; ext: string } | null {
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return { type: "image/jpeg", ext: "jpg" };
  if (b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return { type: "image/png", ext: "png" };
  if (b.subarray(0, 4).toString() === "RIFF" && b.subarray(8, 12).toString() === "WEBP") return { type: "image/webp", ext: "webp" };
  if (b.subarray(0, 5).toString() === "%PDF-") return { type: "application/pdf", ext: "pdf" };
  return null;
}
