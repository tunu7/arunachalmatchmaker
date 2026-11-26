import "server-only";
import path from "node:path";
import { mkdir, readFile, writeFile, unlink } from "node:fs/promises";

/**
 * Private file storage for photos and (later) ID documents.
 * - With BLOB_READ_WRITE_TOKEN: Vercel Blob, private access (never publicly reachable).
 * - Local development without a token: ./.data/uploads on disk.
 * Files are only ever served through /api/photos/[id], which checks who is asking.
 */
const blobEnabled = () => Boolean(process.env.BLOB_READ_WRITE_TOKEN);
const LOCAL_ROOT = path.join(process.cwd(), ".data", "uploads");

export async function putPrivate(pathname: string, bytes: Buffer, contentType: string): Promise<string> {
  if (blobEnabled()) {
    const { put } = await import("@vercel/blob");
    const res = await put(pathname, bytes, { access: "private", contentType, addRandomSuffix: true });
    return res.pathname;
  }
  if (process.env.VERCEL) throw new Error("BLOB_READ_WRITE_TOKEN is not set. Connect a private Blob store.");
  const full = safeLocal(pathname);
  await mkdir(path.dirname(full), { recursive: true });
  await writeFile(full, bytes);
  return pathname;
}

export async function getPrivate(pathname: string): Promise<ReadableStream<Uint8Array> | Buffer | null> {
  if (blobEnabled()) {
    const { get } = await import("@vercel/blob");
    const res = await get(pathname, { access: "private" });
    return res && res.statusCode === 200 ? res.stream : null;
  }
  try {
    return await readFile(safeLocal(pathname));
  } catch {
    return null;
  }
}

export async function getPrivateBytes(pathname: string): Promise<Buffer | null> {
  const data = await getPrivate(pathname);
  if (!data) return null;
  if (Buffer.isBuffer(data)) return data;
  return Buffer.from(await new Response(data).arrayBuffer());
}

export async function deletePrivate(pathname: string) {
  if (blobEnabled()) {
    const { del } = await import("@vercel/blob");
    await del(pathname);
    return;
  }
  await unlink(safeLocal(pathname)).catch(() => {});
}

function safeLocal(pathname: string) {
  const full = path.join(LOCAL_ROOT, pathname);
  if (!full.startsWith(LOCAL_ROOT + path.sep)) throw new Error("Invalid path");
  return full;
}
