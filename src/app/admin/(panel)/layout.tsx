import { and, count, eq, isNull } from "drizzle-orm";
import { db } from "@/db";
import { contactMessages, notifications, roles, userRoles } from "@/db/schema";
import { AdminShell } from "@/components/admin/admin-shell";
import { requireStaff } from "@/lib/auth/session";
import { logoutAction } from "@/lib/auth/actions";

export const dynamic = "force-dynamic";
export const metadata = { title: "Admin", robots: { index: false, follow: false } };

export default async function AdminPanelLayout({ children }: { children: React.ReactNode }) {
  const user = await requireStaff();
  const [roleRows, [notif], inquiries] = await Promise.all([
    db.select({ name: roles.name }).from(userRoles).innerJoin(roles, eq(roles.id, userRoles.roleId)).where(eq(userRoles.userId, user.id)),
    db.select({ n: count() }).from(notifications).where(and(eq(notifications.userId, user.id), isNull(notifications.readAt))),
    user.permissions.has("inquiries.view") ? db.select({ n: count() }).from(contactMessages).where(eq(contactMessages.status, "new")) : Promise.resolve([{ n: 0 }]),
  ]);
  return (
    <AdminShell
      user={{ name: user.name, email: user.email, roleNames: roleRows.map((r) => r.name), permissions: [...user.permissions] }}
      unread={Number(notif?.n ?? 0) + Number(inquiries[0]?.n ?? 0)}
      logoutAction={logoutAction}
    >
      {children}
    </AdminShell>
  );
}
