import { Card } from "@/components/ui/primitives";
import { cn } from "@/lib/utils";

/** A titled card used to group fields in the larger academic forms. */
export function FormSection({ title, description, children, className, grid = "sm:grid-cols-2" }: { title: string; description?: string; children: React.ReactNode; className?: string; grid?: string }) {
  return (
    <Card className={cn("p-5 sm:p-6", className)}>
      <div className="mb-5">
        <h2 className="text-base font-semibold text-navy-900">{title}</h2>
        {description && <p className="mt-0.5 text-sm text-muted">{description}</p>}
      </div>
      <div className={cn("grid gap-4", grid)}>{children}</div>
    </Card>
  );
}

/** Key/value list for detail pages. */
export function InfoList({ items, className }: { items: [React.ReactNode, React.ReactNode][]; className?: string }) {
  return (
    <dl className={cn("grid gap-x-6 gap-y-3 sm:grid-cols-2", className)}>
      {items.map(([k, v], i) => (
        <div key={i} className="min-w-0">
          <dt className="text-xs font-medium text-muted">{k}</dt>
          <dd className="mt-0.5 text-sm break-words text-navy-900">{v === null || v === undefined || v === "" ? "—" : v}</dd>
        </div>
      ))}
    </dl>
  );
}
