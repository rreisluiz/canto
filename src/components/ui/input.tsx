import * as React from "react";
import { cn } from "@/lib/utils";

/** The look of every field: 52 px high, white, a border you can see. */
export const fieldClass =
  "min-h-[52px] w-full min-w-0 rounded-md border-[1.5px] border-input bg-surface px-3.5 py-2 text-base font-medium text-ink placeholder:text-soft disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-3 focus-visible:outline-offset-1 focus-visible:outline-gold aria-invalid:border-danger";

function Input({ className, type, ...props }: React.ComponentProps<"input">) {
  return (
    <input
      type={type}
      data-slot="input"
      className={cn(
        fieldClass,
        "file:mr-3 file:border-0 file:bg-transparent file:text-sm file:font-bold file:text-primary",
        className,
      )}
      {...props}
    />
  );
}

export { Input };
