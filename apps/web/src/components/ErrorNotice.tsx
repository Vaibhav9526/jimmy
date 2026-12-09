import type { ReactNode } from "react";
import type { ErrorDetails } from "../lib/query/user-error";

export function ErrorNotice({ error, children }: { error: ErrorDetails; children?: ReactNode }) {
  return (
    <div role="alert" className="flex flex-wrap items-center gap-3 text-body text-destructive">
      <span>{error.message}</span>
      {children}
    </div>
  );
}
