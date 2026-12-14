import { eq } from "drizzle-orm";
import { db } from "@/db";
import { mediaAssets } from "@/db/schema";
import { storage } from "@/lib/storage";
import { fileResponse } from "@/lib/serve-file";

/** Public media (website images, public documents). Private assets are NOT served here. */
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) return new Response("Not found", { status: 404 });
  const [a] = await db.select().from(mediaAssets).where(eq(mediaAssets.id, id)).limit(1);
  if (!a || a.visibility !== "public") return new Response("Not found", { status: 404 });
  const data = await storage().get(a.storageKey);
  if (!data) return new Response("Not found", { status: 404 });
  const download = new URL(req.url).searchParams.get("download") === "1";
  return fileResponse(req, data, { mime: a.mimeType, filename: a.originalName, download, cache: "public" });
}
