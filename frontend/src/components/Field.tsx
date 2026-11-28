import { cloneElement, isValidElement, type ReactElement, type ReactNode } from "react";

interface FieldProps {
  label: string;
  htmlFor: string;
  error?: string;
  required?: boolean;
  hint?: string;
  children: ReactNode;
}

/** Label, input slot and error text. Pair with `inputProps` on the input. */
export function Field({ label, htmlFor, error, required, hint, children }: FieldProps) {
  return (
    <div className="field">
      <label htmlFor={htmlFor}>
        {label}
        {required ? (
          <span className="req" aria-hidden="true">
            {" "}
            *
          </span>
        ) : null}
      </label>
      {/* The visible * is hidden from screen readers, so required is announced on the input instead. */}
      {required && isValidElement(children) ? cloneElement(children as ReactElement<Record<string, unknown>>, { "aria-required": true }) : children}
      {hint && !error ? <span className="hint">{hint}</span> : null}
      {error ? (
        <span className="error" id={`${htmlFor}-error`}>
          {error}
        </span>
      ) : null}
    </div>
  );
}

export function inputProps(id: string, error?: string) {
  return {
    id,
    "aria-invalid": error ? true : undefined,
    "aria-describedby": error ? `${id}-error` : undefined,
  } as const;
}
