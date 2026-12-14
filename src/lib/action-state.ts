/** Shared (client + server) Server Action result shape. */
export type ActionState = {
  ok: boolean;
  message?: string;
  fieldErrors?: Record<string, string>;
  /** optional payload (e.g. a freshly generated token shown once) */
  data?: Record<string, unknown>;
};
export const initialActionState: ActionState = { ok: false };
