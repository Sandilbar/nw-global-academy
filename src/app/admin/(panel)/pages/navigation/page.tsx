import { asc, inArray } from "drizzle-orm";
import { ArrowDown, ArrowUp, Eye, EyeOff, Navigation, Pencil, Plus, Trash2 } from "lucide-react";
import { db } from "@/db";
import { navigationItems } from "@/db/schema";
import { requireStaff } from "@/lib/auth/session";
import { Checkbox, Input, Select } from "@/components/ui/field";
import { ConfirmAction } from "@/components/ui/confirm";
import { Badge, Card, CardHeader, EmptyState, PageHeader, Table, Td, Th } from "@/components/ui/primitives";
import { ActionButton } from "@/components/admin/cms/action-button";
import { FormDialog } from "@/components/admin/cms/form-dialog";
import { NAV_LOCATIONS } from "@/components/admin/cms/options";
import { createNavItem, deleteNavItem, moveNavItem, toggleNavItem, updateNavItem } from "./actions";

export const metadata = { title: "Navigasi Website" };

type NavRow = typeof navigationItems.$inferSelect;

function NavFields({ item, location }: { item?: NavRow; location: string }) {
  return (
    <>
      <Select name="location" label="Lokasi" options={NAV_LOCATIONS} defaultValue={item?.location ?? location} required />
      <Input name="label" label="Label" required maxLength={60} defaultValue={item?.label ?? ""} placeholder="mis. Program" />
      <Input name="href" label="Tautan" required maxLength={500} defaultValue={item?.href ?? ""} placeholder="/programs, /#anchor atau https://…" hint="Halaman internal diawali “/”, anchor “/#id”, tautan luar “https://”." />
      <Checkbox name="enabled" label="Tampilkan di website" defaultChecked={item?.enabled ?? true} />
      <Checkbox name="openInNewTab" label="Buka di tab baru" defaultChecked={item?.openInNewTab ?? false} />
    </>
  );
}

export default async function NavigationPage() {
  await requireStaff("website.manage");
  const items = await db
    .select()
    .from(navigationItems)
    .where(inArray(navigationItems.location, NAV_LOCATIONS.map((l) => l.value)))
    .orderBy(asc(navigationItems.sortOrder), asc(navigationItems.label));

  return (
    <div>
      <PageHeader
        title="Navigasi Website"
        description="Menu utama di header dan tautan “Jelajahi” di footer. Perubahan langsung berlaku di seluruh website."
        breadcrumb={[{ label: "Halaman", href: "/admin/pages" }, { label: "Navigasi" }]}
      />
      <div className="grid gap-6">
        {NAV_LOCATIONS.map((loc) => {
          const list = items.filter((i) => i.location === loc.value);
          return (
            <Card key={loc.value}>
              <CardHeader
                title={loc.label}
                description={`${list.filter((i) => i.enabled).length} dari ${list.length} menu tampil`}
                actions={
                  <FormDialog trigger={<><Plus className="size-4" /> Tambah menu</>} triggerVariant="primary" title={`Tambah menu — ${loc.label}`} action={createNavItem} submitLabel="Tambah">
                    <NavFields location={loc.value} />
                  </FormDialog>
                }
              />
              {list.length === 0 ? (
                <EmptyState icon={<Navigation className="size-5" />} title="Belum ada menu" description="Tambahkan menu pertama untuk lokasi ini." />
              ) : (
                <Table>
                  <thead>
                    <tr>
                      <Th className="w-12">#</Th>
                      <Th>Label</Th>
                      <Th>Tautan</Th>
                      <Th>Status</Th>
                      <Th className="text-right">Aksi</Th>
                    </tr>
                  </thead>
                  <tbody>
                    {list.map((item, i) => (
                      <tr key={item.id} className={item.enabled ? "" : "bg-paper/70"}>
                        <Td className="text-muted">{i + 1}</Td>
                        <Td className="font-medium text-navy-900">{item.label}</Td>
                        <Td>
                          <code className="rounded bg-sky-50 px-1.5 py-0.5 text-xs break-all text-navy-800">{item.href}</code>
                          {item.openInNewTab && <span className="ml-2 text-xs text-muted">(tab baru)</span>}
                        </Td>
                        <Td>{item.enabled ? <Badge tone="success">Tampil</Badge> : <Badge>Disembunyikan</Badge>}</Td>
                        <Td>
                          <div className="flex items-center justify-end gap-1">
                            <ActionButton action={moveNavItem.bind(null, item.id, "up")} iconOnly title="Naikkan" disabled={i === 0} quiet>
                              <ArrowUp className="size-4" />
                            </ActionButton>
                            <ActionButton action={moveNavItem.bind(null, item.id, "down")} iconOnly title="Turunkan" disabled={i === list.length - 1} quiet>
                              <ArrowDown className="size-4" />
                            </ActionButton>
                            <ActionButton action={toggleNavItem.bind(null, item.id)} iconOnly title={item.enabled ? "Sembunyikan" : "Tampilkan"}>
                              {item.enabled ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                            </ActionButton>
                            <FormDialog trigger={<Pencil className="size-4" />} triggerVariant="ghost" triggerTitle="Edit menu" triggerClassName="w-9 px-0" title="Edit menu" action={updateNavItem.bind(null, item.id)}>
                              <NavFields item={item} location={item.location} />
                            </FormDialog>
                            <ConfirmAction
                              action={deleteNavItem.bind(null, item.id)}
                              label={<span className="sr-only">Hapus</span>}
                              icon={<Trash2 className="size-4 text-danger-600" />}
                              className="w-9 px-0"
                              title="Hapus menu?"
                              description={`Menu “${item.label}” akan dihapus dari ${loc.label.toLowerCase()}.`}
                              confirmLabel="Hapus"
                            />
                          </div>
                        </Td>
                      </tr>
                    ))}
                  </tbody>
                </Table>
              )}
            </Card>
          );
        })}
      </div>
    </div>
  );
}
