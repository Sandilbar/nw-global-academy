"use server";
import { type ActionState, runAction } from "@/lib/actions";
import { assertStaff } from "@/lib/auth/session";
import { audit } from "@/lib/audit";
import { saveSettings, type SiteSettings } from "@/lib/settings";
import { parseFields } from "@/lib/crud/parse";
import { SETTINGS_FIELDS } from "./fields";

export async function saveSettingsAction(_p: ActionState, fd: FormData): Promise<ActionState> {
  return runAction(async () => {
    const me = await assertStaff("settings.manage");
    const { values, errors } = parseFields(SETTINGS_FIELDS, fd, {});
    if (Object.keys(errors).length) return { ok: false, message: "Periksa kembali isian.", fieldErrors: errors };
    const wa = String(values.whatsappNumber ?? "");
    if (wa && !/^62\d{8,13}$/.test(wa)) return { ok: false, fieldErrors: { whatsappNumber: "Format 62xxxxxxxxxx (tanpa + dan spasi)." }, message: "Nomor WhatsApp tidak valid." };
    if (values.mapsEmbedUrl && !/^https:\/\/(www\.)?google\.com\/maps\/embed/.test(String(values.mapsEmbedUrl))) return { ok: false, fieldErrors: { mapsEmbedUrl: "Gunakan URL embed Google Maps (https://www.google.com/maps/embed?...)." }, message: "URL peta tidak valid." };
    for (const k of Object.keys(values)) if (values[k] === null) values[k] = "";
    if (!values.defaultClassCapacity) values.defaultClassCapacity = 5;
    await saveSettings(values as Partial<SiteSettings>);
    await audit(me, "settings.update", { entityType: "settings" });
    return { ok: true, message: "Pengaturan disimpan." };
  });
}
