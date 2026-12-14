import "server-only";
import { cache } from "react";
import { db } from "@/db";
import { websiteSettings } from "@/db/schema";

import { SETTINGS_DEFAULTS, type SiteSettings } from "./settings-defaults";
export { SETTINGS_DEFAULTS, whatsappLink, type SiteSettings } from "./settings-defaults";

export const getSettings = cache(async (): Promise<SiteSettings> => {
  const rows = await db.select().from(websiteSettings);
  const out: Record<string, unknown> = { ...SETTINGS_DEFAULTS };
  // coerce to the default's type (drizzle jsonb may JSON.parse numeric-looking strings)
  for (const r of rows) {
    if (!(r.key in SETTINGS_DEFAULTS)) continue;
    const def = SETTINGS_DEFAULTS[r.key as keyof SiteSettings];
    out[r.key] = typeof def === "string" ? String(r.value ?? "") : typeof def === "number" ? Number(r.value) : typeof def === "boolean" ? r.value === true || r.value === "true" : r.value;
  }
  return out as SiteSettings;
});

export async function saveSettings(values: Partial<SiteSettings>) {
  for (const [key, value] of Object.entries(values)) {
    if (!(key in SETTINGS_DEFAULTS) || value === undefined) continue;
    await db
      .insert(websiteSettings)
      .values({ key, value: value as unknown })
      .onConflictDoUpdate({ target: websiteSettings.key, set: { value: value as unknown, updatedAt: new Date() } });
  }
}

