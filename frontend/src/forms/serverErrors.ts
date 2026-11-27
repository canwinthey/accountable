import type { FieldValues, Path, UseFormSetError } from "react-hook-form";
import { ApiError, errorMessage } from "../api/client";

/**
 * Puts the server's per-field errors next to the fields. Returns a general message when the
 * error is not about one field, so the form can show it at the top.
 */
export function applyServerErrors<T extends FieldValues>(
  error: unknown,
  setError: UseFormSetError<T>,
  fieldMap: Record<string, Path<T>> = {},
): string | null {
  if (error instanceof ApiError && Object.keys(error.fields).length > 0) {
    let placed = 0;
    for (const [field, message] of Object.entries(error.fields)) {
      const target = (fieldMap[field] ?? field) as Path<T>;
      setError(target, { type: "server", message });
      placed += 1;
    }
    if (placed > 0) return null;
  }
  return errorMessage(error);
}
