/** Client-safe CRUD field/column definitions (shared by the generic admin form and server registry). */
export type Opt = { value: string; label: string };
export type FieldType = "text" | "textarea" | "richtext" | "number" | "bool" | "select" | "datetime" | "date" | "image" | "lines" | "rows" | "slug" | "url" | "email";
export type FieldDef = {
  name: string;
  label: string;
  type: FieldType;
  required?: boolean;
  hint?: string;
  options?: Opt[];
  /** options loaded server-side by the entity's loadOptions() under this key */
  optionsKey?: string;
  /** for "rows": column keys, suffix ":bool"/":num" for typed values, e.g. ["degree","institution","country"] */
  cols?: string[];
  max?: number;
  /** spans the full form width */
  full?: boolean;
  /** not a table column (handled by afterSave), e.g. article tags */
  virtual?: boolean;
  /** slug source field */
  from?: string;
};
export type ColumnDef = { key: string; label: string; kind?: "text" | "status" | "date" | "datetime" | "bool" | "image" | "option" };
export type CrudFormField = FieldDef & { options?: Opt[] };
