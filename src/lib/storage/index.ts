import "server-only";
import fs from "node:fs/promises";
import path from "node:path";

/**
 * File storage abstraction. Files are NEVER placed in /public: every file is served through
 * /media/[id] (public assets) or /api/files/[id] (private, authorised) so access can be checked.
 *
 * STORAGE_DRIVER:
 *  - "local"          → files under STORAGE_DIR (default ./storage). For local dev / VPS.
 *  - "netlify-blobs"  → Netlify Blobs store "nwg-media" (default when running on Netlify).
 */
export interface StorageDriver {
  put(key: string, data: Buffer, contentType: string): Promise<void>;
  get(key: string): Promise<Buffer | null>;
  delete(key: string): Promise<void>;
}

class LocalDriver implements StorageDriver {
  constructor(private root: string) {}
  private p(key: string) {
    const full = path.resolve(this.root, key);
    if (!full.startsWith(path.resolve(this.root) + path.sep)) throw new Error("invalid storage key");
    return full;
  }
  async put(key: string, data: Buffer) {
    const full = this.p(key);
    await fs.mkdir(path.dirname(full), { recursive: true });
    await fs.writeFile(full, data);
  }
  async get(key: string) {
    try {
      return await fs.readFile(this.p(key));
    } catch {
      return null;
    }
  }
  async delete(key: string) {
    await fs.rm(this.p(key), { force: true });
  }
}

class NetlifyBlobsDriver implements StorageDriver {
  private async store() {
    const { getStore } = await import("@netlify/blobs");
    return getStore({ name: "nwg-media", consistency: "strong" });
  }
  async put(key: string, data: Buffer, contentType: string) {
    const ab = data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength) as ArrayBuffer;
    await (await this.store()).set(key, ab, { metadata: { contentType } });
  }
  async get(key: string) {
    const ab = await (await this.store()).get(key, { type: "arrayBuffer" });
    return ab ? Buffer.from(ab) : null;
  }
  async delete(key: string) {
    await (await this.store()).delete(key);
  }
}

let driver: StorageDriver | null = null;
export function storage(): StorageDriver {
  if (driver) return driver;
  const kind = process.env.STORAGE_DRIVER || (process.env.NETLIFY ? "netlify-blobs" : "local");
  driver = kind === "netlify-blobs" ? new NetlifyBlobsDriver() : new LocalDriver(path.resolve(/*turbopackIgnore: true*/ process.env.STORAGE_DIR || "storage"));
  return driver;
}
