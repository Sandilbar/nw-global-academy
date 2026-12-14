"use server";
import { z } from "zod";
import { db } from "@/db";
import { contactMessages } from "@/db/schema";
import { parseForm, runAction, type ActionState, zEmail, zOptional, zRequired } from "@/lib/actions";
import { rateLimit } from "@/lib/rate-limit";
import { clientIp } from "@/lib/request";

const schema = z
  .object({
    name: zRequired(120, "Nama wajib diisi."),
    email: zEmail(),
    phone: zOptional(40),
    programInterest: zOptional(120),
    message: z.string().trim().min(10, "Pesan minimal 10 karakter.").max(3000),
    website: z.string().optional(), // honeypot
  })
  .refine((v) => v.email || v.phone, { path: ["phone"], message: "Isi email atau nomor WhatsApp agar kami bisa membalas." });

export async function sendContactMessage(_p: ActionState, fd: FormData): Promise<ActionState> {
  return runAction(async () => {
    const parsed = parseForm(schema, fd);
    if (parsed.error) return parsed.error;
    if (parsed.data.website) return { ok: true, message: "Terima kasih! Pesan Anda sudah kami terima." };
    const ip = await clientIp();
    const rl = await rateLimit(`contact:${ip}`, 5, 3600);
    if (!rl.ok) return { ok: false, message: "Terlalu banyak pesan terkirim. Silakan coba lagi nanti atau hubungi kami via WhatsApp." };
    const { website: _w, ...v } = parsed.data;
    void _w;
    await db.insert(contactMessages).values({ ...v, ip });
    return { ok: true, message: "Terima kasih! Pesan Anda sudah kami terima. Tim kami akan segera menghubungi Anda." };
  });
}
