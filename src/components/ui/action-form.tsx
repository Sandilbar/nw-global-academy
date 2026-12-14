"use client";
import { createContext, startTransition, useActionState, useContext, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { initialActionState, type ActionState } from "@/lib/action-state";

const FormStateContext = createContext<ActionState>(initialActionState);
const FormPendingContext = createContext(false);
export const useFormState = () => useContext(FormStateContext);
/** true while the surrounding ActionForm is submitting */
export const useActionFormPending = () => useContext(FormPendingContext);

/**
 * Form bound to a Server Action `(prev: ActionState, fd: FormData) => Promise<ActionState>`.
 * - toasts state.message (success/error)
 * - exposes field errors to <Field>/<FieldError> via context
 * - optional: resetOnSuccess, redirectTo (client navigation after success), onSuccess callback
 */
export function ActionForm({
  action,
  children,
  className,
  resetOnSuccess,
  redirectTo,
  onSuccess,
  silent,
  ...rest
}: {
  action: (prev: ActionState, fd: FormData) => Promise<ActionState>;
  children: React.ReactNode;
  className?: string;
  resetOnSuccess?: boolean;
  redirectTo?: string;
  onSuccess?: (state: ActionState) => void;
  silent?: boolean;
} & Omit<React.FormHTMLAttributes<HTMLFormElement>, "action" | "onSubmit">) {
  const [state, formAction, pending] = useActionState(action, initialActionState);
  const ref = useRef<HTMLFormElement>(null);
  const router = useRouter();
  useEffect(() => {
    if (state === initialActionState) return;
    if (state.message && !silent) (state.ok ? toast.success : toast.error)(state.message);
    if (state.ok) {
      if (resetOnSuccess) ref.current?.reset();
      onSuccess?.(state);
      if (redirectTo) router.push(redirectTo);
      else router.refresh();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state]);
  return (
    <FormStateContext.Provider value={state}>
      <FormPendingContext.Provider value={pending}>
        <form
          ref={ref}
          className={className}
          noValidate
          {...rest}
          onSubmit={(e) => {
            // submit manually so React does not auto-reset the form (keeps user input on validation errors)
            e.preventDefault();
            if (pending) return;
            const fd = new FormData(e.currentTarget, (e.nativeEvent as SubmitEvent).submitter);
            startTransition(() => formAction(fd));
          }}
        >
          {children}
        </form>
      </FormPendingContext.Provider>
    </FormStateContext.Provider>
  );
}

export function FieldError({ name }: { name: string }) {
  const s = useFormState();
  const msg = s.fieldErrors?.[name];
  return msg ? (
    <p className="mt-1.5 text-sm text-danger-600" role="alert">
      {msg}
    </p>
  ) : null;
}
