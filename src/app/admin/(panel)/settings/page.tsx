import { requireStaff } from "@/lib/auth/session";
import { getSettings } from "@/lib/settings";
import { toFormValues } from "@/lib/crud/parse";
import { CrudForm } from "@/components/admin/crud/crud-form";
import { Card, PageHeader } from "@/components/ui/primitives";
import { SETTINGS_FIELDS } from "./fields";
import { saveSettingsAction } from "./actions";

export const metadata = { title: "Pengaturan" };

export default async function Settings() {
  await requireStaff("settings.manage");
  const s = await getSettings();
  return (
    <>
      <PageHeader title="Pengaturan website" description="Identitas, kontak, media sosial, dan SEO default." />
      <Card className="p-6"><CrudForm action={saveSettingsAction} fields={SETTINGS_FIELDS} values={toFormValues(SETTINGS_FIELDS, s as unknown as Record<string, unknown>)} /></Card>
    </>
  );
}
