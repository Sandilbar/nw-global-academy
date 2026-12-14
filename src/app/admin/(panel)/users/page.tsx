import { asc, eq, inArray } from "drizzle-orm";
import { KeyRound, Pencil, Plus } from "lucide-react";
import { db } from "@/db";
import { permissions, rolePermissions, roles, userRoles, users } from "@/db/schema";
import { requireStaff } from "@/lib/auth/session";
import { PERMISSIONS } from "@/lib/auth/permissions";
import { Checkbox, Input, Select, Textarea } from "@/components/ui/field";
import { Badge, Card, PageHeader, StatusBadge, Table, Td, Th } from "@/components/ui/primitives";
import { DialogForm } from "@/components/admin/academic/dialog-form";
import { SecretResultAction } from "@/components/admin/academic/secret-result-action";
import { formatDateTime } from "@/lib/utils";
import { CreateStaffButton } from "./create-staff";
import { resetStaffPasswordAction, saveRoleAction, updateStaffAction } from "./actions";

export const metadata = { title: "User & Role" };

export default async function Users() {
  const me = await requireStaff("users.manage");
  const [staff, roleList, ur, rp] = await Promise.all([
    db.select().from(users).where(eq(users.kind, "staff")).orderBy(asc(users.name)),
    db.select().from(roles).orderBy(asc(roles.isSystem), asc(roles.name)),
    db.select().from(userRoles),
    db.select({ roleId: rolePermissions.roleId, key: permissions.key }).from(rolePermissions).innerJoin(permissions, eq(permissions.id, rolePermissions.permissionId)),
  ]);
  void inArray;
  const staffRoles = roleList.filter((r) => r.key !== "student");
  const roleChecks = (sel: Set<string>) => <fieldset><legend className="mb-2 text-sm font-medium text-navy-900">Role</legend><div className="grid gap-2">{staffRoles.map((r) => <label key={r.id} className="flex items-start gap-2 text-sm"><input type="checkbox" name="roles" value={r.id} defaultChecked={sel.has(r.id)} className="mt-1 accent-royal-600" /><span><span className="font-medium">{r.name}</span>{r.description && <span className="block text-xs text-muted">{r.description}</span>}</span></label>)}</div></fieldset>;
  const groups = Object.entries(PERMISSIONS).reduce<Record<string, [string, string][]>>((g, [k, v]) => ((g[v.group] ??= []).push([k, v.description]), g), {});
  const permChecks = (sel: Set<string>) => <div className="grid gap-4 sm:grid-cols-2">{Object.entries(groups).map(([g, list]) => <fieldset key={g}><legend className="mb-1 text-xs font-semibold tracking-wider text-muted uppercase">{g}</legend>{list.map(([k, d]) => <Checkbox key={k} name="perms" value={k} label={d} defaultChecked={sel.has(k)} />)}</fieldset>)}</div>;
  return (
    <>
      <PageHeader title="User & Role" description="Akun staf (admin, tutor, editor) dan hak aksesnya. Hak akses diperiksa di server." actions={<CreateStaffButton roleChecks={roleChecks(new Set())} />} />
      <Card className="overflow-hidden">
        <Table>
          <thead><tr><Th>Nama</Th><Th>Role</Th><Th>Status</Th><Th>Login terakhir</Th><Th /></tr></thead>
          <tbody>
            {staff.map((u) => {
              const mine = new Set(ur.filter((x) => x.userId === u.id).map((x) => x.roleId));
              return (
                <tr key={u.id}>
                  <Td><span className="font-medium text-navy-900">{u.name}</span>{u.id === me.id && <Badge tone="gold" className="ml-2">Anda</Badge>}<span className="block text-xs text-muted">{u.email}</span></Td>
                  <Td className="text-sm">{roleList.filter((r) => mine.has(r.id)).map((r) => r.name).join(", ")}</Td>
                  <Td><StatusBadge status={u.status} /></Td>
                  <Td className="text-sm">{u.lastLoginAt ? formatDateTime(u.lastLoginAt) : "–"}</Td>
                  <Td className="text-right whitespace-nowrap">
                    <DialogForm action={updateStaffAction.bind(null, u.id)} title={`Edit ${u.name}`} triggerIcon={<Pencil className="size-4" />} triggerAriaLabel="Edit" triggerVariant="ghost">
                      <div className="grid gap-4"><Input name="name" label="Nama" required defaultValue={u.name} /><Input name="email" type="email" label="Email" required defaultValue={u.email ?? ""} /><Input name="phone" label="Telepon" defaultValue={u.phone ?? ""} /><Select name="status" label="Status" defaultValue={u.status} options={[{ value: "active", label: "Aktif" }, { value: "inactive", label: "Nonaktif" }]} />{roleChecks(mine)}</div>
                    </DialogForm>
                    <SecretResultAction action={resetStaffPasswordAction.bind(null, u.id)} label="" icon={<KeyRound className="size-4" />} variant="ghost" title={`Reset password ${u.name}?`} description="Password sementara dibuat dan semua sesi user diakhiri." resultTitle="Password sementara" />
                  </Td>
                </tr>
              );
            })}
          </tbody>
        </Table>
      </Card>
      <div className="mt-8 flex items-center justify-between"><h2 className="font-display text-lg font-bold text-navy-900">Role</h2><DialogForm action={saveRoleAction.bind(null, null)} title="Role kustom baru" triggerLabel="Role baru" triggerIcon={<Plus className="size-4" />} triggerVariant="secondary" size="xl"><div className="grid gap-4"><Input name="name" label="Nama role" required /><Textarea name="description" label="Deskripsi" rows={2} />{permChecks(new Set())}</div></DialogForm></div>
      <div className="mt-4 grid gap-4 md:grid-cols-2">
        {staffRoles.map((r) => {
          const ps = new Set(rp.filter((x) => x.roleId === r.id).map((x) => x.key));
          return (
            <Card key={r.id} className="p-5">
              <div className="flex items-start justify-between gap-2"><div><p className="font-semibold text-navy-900">{r.name} {r.isSystem && <Badge>Sistem</Badge>}</p><p className="text-sm text-muted">{r.description}</p></div>{!r.isSystem && <DialogForm action={saveRoleAction.bind(null, r.id)} title={`Edit ${r.name}`} triggerIcon={<Pencil className="size-4" />} triggerAriaLabel="Edit" triggerVariant="ghost" size="xl"><div className="grid gap-4"><Input name="name" label="Nama role" required defaultValue={r.name} /><Textarea name="description" label="Deskripsi" rows={2} defaultValue={r.description ?? ""} />{permChecks(ps)}</div></DialogForm>}</div>
              <p className="mt-3 flex flex-wrap gap-1">{[...ps].map((p) => <Badge key={p} tone="navy">{p}</Badge>)}</p>
            </Card>
          );
        })}
      </div>
    </>
  );
}
