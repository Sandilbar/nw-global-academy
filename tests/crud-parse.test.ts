import { describe, expect, it } from "vitest";
import { parseFields } from "@/lib/crud/parse";
import type { FieldDef } from "@/lib/crud/fields";

const fields: FieldDef[] = [
  { name: "title", label: "Judul", type: "text", required: true },
  { name: "body", label: "Isi", type: "richtext" },
  { name: "cover", label: "Cover", type: "image" },
  { name: "status", label: "Status", type: "select", options: [{ value: "draft", label: "Draft" }, { value: "published", label: "Published" }] },
  { name: "featured", label: "Featured", type: "bool" },
];
const fd = (o: Record<string, string>) => { const f = new FormData(); for (const [k, v] of Object.entries(o)) f.set(k, v); return f; };

describe("generic CRUD parser", () => {
  it("requires required fields", () => {
    expect(parseFields(fields, fd({ title: "  " }), {}).errors.title).toBeTruthy();
  });
  it("sanitizes rich text and rejects unsafe image URLs and unknown options", () => {
    const r = parseFields(fields, fd({ title: "A", body: "<p>x</p><script>1</script>", cover: "javascript:alert(1)", status: "hacked" }), {});
    expect(String(r.values.body)).not.toContain("script");
    expect(r.errors.cover).toBeTruthy();
    expect(r.errors.status).toBeTruthy();
  });
  it("parses booleans and valid values", () => {
    const r = parseFields(fields, fd({ title: "A", cover: "/media/abc", status: "published", featured: "on" }), {});
    expect(r.errors).toEqual({});
    expect(r.values.featured).toBe(true);
    expect(r.values.status).toBe("published");
  });
});
