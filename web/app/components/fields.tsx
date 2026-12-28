import { type ReactNode } from "react";

export type FieldProps = { name: string; label: string; error?: string };

export function Field({
  name,
  label,
  error,
  children,
}: FieldProps & { children: ReactNode }) {
  return (
    <div className="relative">
      <label htmlFor={name} className="mb-2 block text-sm text-muted">
        {label}
      </label>
      {children}
      {error && <ErrorText id={`${name}-error`}>{error}</ErrorText>}
    </div>
  );
}

export function controlProps(name: string, error?: string) {
  return {
    id: name,
    className:
      "h-12 w-full appearance-none rounded-lg border border-control bg-background px-3 tabular-nums placeholder:text-passive aria-invalid:border-error",
    "aria-invalid": error !== undefined,
    "aria-describedby": error && `${name}-error`,
  };
}

export function ErrorText({
  id,
  children,
}: {
  id?: string;
  children: ReactNode;
}) {
  return (
    <p id={id} className="mt-2 flex gap-2 text-sm text-error">
      <svg
        aria-hidden
        viewBox="0 0 16 16"
        className="mt-0.5 size-4 shrink-0"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
      >
        <circle cx="8" cy="8" r="7" />
        <path d="M8 4.5v4M8 11.2v.1" />
      </svg>
      {children}
    </p>
  );
}
