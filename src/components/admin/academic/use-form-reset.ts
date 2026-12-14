"use client";
import { useEffect, useState, type RefObject } from "react";

/**
 * React 19 automatically calls form.reset() after a form action completes. Controlled <select>s
 * and checkboxes then show their DOM defaults while React state still holds the user's choice.
 * This hook re-renders the component right after the enclosing form was reset so React
 * re-applies the controlled values to the DOM.
 */
export function useRestoreAfterFormReset(ref: RefObject<HTMLElement | null>) {
  const [, setTick] = useState(0);
  useEffect(() => {
    const form = ref.current?.closest("form");
    if (!form) return;
    const onReset = () => setTimeout(() => setTick((t) => t + 1), 0);
    form.addEventListener("reset", onReset);
    return () => form.removeEventListener("reset", onReset);
  }, [ref]);
}
